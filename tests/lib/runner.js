/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// The common part of test runners.
//
// Exported functions with names starting with "test" in files of a directory are
// tests. If a function has the property "params", it is run for each item of
// them. Tests are distributed to multiple workers running in parallel. Specific
// tests can be chosen with the environment variable "TESTS", with comma
// separated names or regular expressions.
//
// A test (or an item of "params") with the property "rtl" is run on Firefox
// instances for right-to-left languages.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { prepareAddon } from './addon.js';
import { platform, createWorkDirectory, removeWorkDirectory } from './firefox.js';

const TEST_TIMEOUT = 2 * 60 * 1000;
// Failed tests are run again after all tests. Tests passed by retrying are
// reported as flaky ones.
const RETRIES = parseInt(process.env.RETRIES || 2);
// The direction of the UI of TST depends on "navigator.language".
const RTL_PREFS = { 'intl.accept_languages': 'ar, en-US, en' };

function testsIn(suite) {
  return Object.entries(suite)
    .filter(([name, run]) => name.startsWith('test') && typeof run == 'function')
    .flatMap(([name, run]) => {
      const cases = run.params ? Object.entries(run.params) : [[null, undefined]];
      return cases.map(([label, params]) => ({
        name: label === null ? name : `${name}: ${label}`,
        suite,
        run,
        params,
        rtl:  !!(params?.rtl || run.rtl),
        // reason why the test is expected to fail, for known problems
        todo: params?.todo || run.todo,
      }));
    });
}

const hashOf = text => crypto.createHash('sha1').update(text).digest('hex');

// Modules imported like "import ... from './helpers.js'"
const RELATIVE_IMPORT = /^(?:import\s+(?:[\w*{}\s,]+?\s+from\s+)?|export\s+(?:\*|\{[^}]*\})\s*from\s+)'(\.[^']+)'/gm;

// Contents of a file and ones imported by it, directly or indirectly. Tests are
// run again also when helpers shared by files of tests are changed.
function sourcesOf(file, visited = new Set()) {
  if (visited.has(file))
    return '';
  visited.add(file);
  const source = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  return source + Array.from(source.matchAll(RELATIVE_IMPORT),
                             ([, imported]) => sourcesOf(path.resolve(path.dirname(file), imported), visited)).join('');
}

async function loadTests(directory) {
  const matchers = (process.env.TESTS || '')
    .split(',')
    .map(part => part.trim())
    .filter(part => !!part)
    .map(part => {
      const matched = part.match(/^\/(.+)\/(i)?$/);
      return matched ?
        new RegExp(matched[1], matched[2] || '') :
        new RegExp(`^${part}(:|$)`, 'i');
    });
  const suites = await Promise.all(fs.readdirSync(directory)
    .sort()
    .map(async name => {
      const file = path.join(directory, name);
      const hash = hashOf(sourcesOf(path.resolve(file)));
      return testsIn(await import(pathToFileURL(file))).map(test => ({ ...test, hash }));
    }));
  return suites
    .flat()
    .filter(test => matchers.length == 0 || matchers.some(matcher => matcher.test(test.name)));
}

async function runWithTimeout(task) {
  let timer;
  try {
    await Promise.race([
      task(),
      new Promise((_resolve, reject) => timer = setTimeout(() => reject(new Error('timeout')), TEST_TIMEOUT)),
    ]);
    return null;
  }
  catch(error) {
    return error;
  }
  finally {
    clearTimeout(timer);
  }
}

// Tests of each direction need their own Firefox instances.
const groupByDirection = tests => [false, true]
  .map(rtl => tests.filter(test => test.rtl == rtl))
  .filter(group => group.length > 0);

// "createWorker" returns an object with methods:
//  * run(test): runs a test, and returns the error if it is failed
//  * close()
async function runWorker({ createWorker, queue, onResult, number, ...options }) {
  const { rtl } = queue[0];
  const worker = await createWorker({
    ...options,
    // used for names of profiles, which must be unique
    number: rtl ? `${number}-rtl` : number,
    prefs:  rtl ? RTL_PREFS : {},
  });
  try {
    while (queue.length > 0) {
      const test = queue.shift();
      const startAt = Date.now();
      const error = await worker.run(test).catch(error => error);
      onResult({ name: test.name, duration: Date.now() - startAt, error, todo: test.todo });
    }
  }
  finally {
    await worker.close();
  }
}

const kindOf = error => error.code == 'ERR_ASSERTION' ? 'Failure' : 'Error';

function reportError(name, error) {
  console.log(`\n  ${kindOf(error)}: ${name}`);
  console.log((error.stack || String(error)).replace(/^/gm, '    '));
}

// Runs failed tests again one by one, to reduce the load. Results of them are
// updated.
async function retry({ results, recordSuccess, ...options }) {
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    const failures = new Map(results.filter(result => !!result.error).map(result => [result.name, result]));
    if (failures.size == 0)
      return;
    console.log(`\nretrying ${failures.size} failed test(s) (${attempt}/${RETRIES})`);
    for (const queue of groupByDirection(Array.from(failures.values(), result => result.test))) {
      try {
        await runWorker({
          ...options,
          number: `retry${attempt}`,
          queue,
          onResult({ name, error }) {
            const result = failures.get(name);
            console.log(`  ${error ? kindOf(error) : 'passed'}: ${name}`);
            if (!error) {
              result.flaky = result.error;
              recordSuccess(name);
            }
            result.error = error;
          },
        });
      }
      catch(error) {
        console.log('\nFATAL', error);
      }
    }
  }
}

// Reports tests passed only by retrying, with errors of them.
function reportFlakyTests(results) {
  if (results.length == 0)
    return;
  console.log(`\n${results.length} flaky test(s), passed by retrying:`);
  for (const { name, flaky } of results) {
    reportError(name, flaky);
  }
  if (!process.env.GITHUB_ACTIONS)
    return;
  for (const { name } of results) {
    console.log(`::warning title=Flaky test::${name}`);
  }
  if (process.env.GITHUB_STEP_SUMMARY)
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
                      `### Flaky tests\n\n${results.map(({ name }) => `* \`${name}\`\n`).join('')}\n`);
}

// Reports tests failed by known problems (with the property "todo").
function reportKnownProblems(results) {
  const known = results.filter(result => !!result.known);
  if (known.length > 0) {
    console.log(`\n${known.length} test(s) failed by known problem(s):`);
    for (const { name, known: { todo, error } } of known) {
      console.log(`  ${name}\n    ${todo}`);
      if (process.env.KNOWN_ERRORS)
        reportError(name, error);
    }
  }
  for (const { name } of results.filter(result => result.fixed)) {
    console.log(`\npassed unexpectedly, "todo" can be removed: ${name}`);
  }
}

// Firefox instances must not be left even if the runner is interrupted.
function cleanUpOnSignals(task) {
  let cleaning = false;
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(signal, async () => {
      if (cleaning)
        return;
      cleaning = true;
      console.log(`\ninterrupted by ${signal}, cleaning up...`);
      await task();
      process.exit(1);
    });
  }
}

// Succeeded tests are divided into "interval" groups by their names, and one of
// them is chosen by "turn". The group of a test is not changed by addition or
// removal of other tests.
function isInTurn(name, { interval, turn }) {
  if (!interval)
    return false;
  return parseInt(hashOf(name).slice(0, 8), 16) % interval == turn % interval;
}

// With the environment variable TEST_RESULTS_DIR, succeeded tests are recorded
// in a file per suite there, and recorded tests are not run again unless the
// files defining them, or ones imported by those files, are changed.
// With TEST_INTERVAL and TEST_TURN (a serial number of the run) also, recorded
// ones are run again once per TEST_INTERVAL turns.
// A test is removed from the record before it is run, so failed or interrupted
// ones are run next time. Remove the directory to run all tests.
async function loadPendingTests(directory) {
  const tests = await loadTests(directory);
  const resultsDirectory = process.env.TEST_RESULTS_DIR;
  if (!resultsDirectory)
    return { tests, skipped: 0, recordSuccess() {} };

  const file = path.join(resultsDirectory, `${path.basename(path.dirname(path.resolve(directory)))}.json`);
  let succeeded; // test name => hash of the file at the success
  try {
    succeeded = new Map(Object.entries(JSON.parse(fs.readFileSync(file, 'utf8'))));
  }
  catch(error) {
    if (error.code != 'ENOENT')
      console.log(`all tests are run, because of a broken record: ${error.message}`);
    succeeded = new Map();
  }
  const rotation = {
    interval: Number(process.env.TEST_INTERVAL || 0),
    turn:     Number(process.env.TEST_TURN || 0),
  };
  const pending = tests.filter(test => succeeded.get(test.name) != test.hash || isInTurn(test.name, rotation));
  pending.forEach(test => succeeded.delete(test.name));
  const save = () => {
    fs.mkdirSync(resultsDirectory, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(Object.fromEntries(succeeded), null, 2));
  };
  return {
    tests:   pending,
    skipped: tests.length - pending.length,
    // This must be called before the first test, to save the record even if
    // no test succeeds.
    recordSuccess(name) {
      if (name)
        succeeded.set(name, tests.find(test => test.name == name).hash);
      save();
    },
  };
}

async function runSuites({ directory, jobs, createWorker, prepare = prepareAddon }) {
  console.log(`platform: ${platform}`);
  const begin = Date.now();
  const { tests, skipped, recordSuccess } = await loadPendingTests(directory);
  if (skipped > 0) {
    console.log(`${skipped} test(s) succeeded last time are skipped`);
    if (tests.length == 0)
      process.exit(0);
  }
  recordSuccess();
  const queues = groupByDirection(tests);
  const workDirectory = createWorkDirectory();
  const addon = path.join(workDirectory, 'addon');
  const results = [];
  let interrupted = false;
  cleanUpOnSignals(async () => {
    interrupted = true;
    queues.forEach(queue => queue.length = 0);
    await removeWorkDirectory(workDirectory);
  });
  try {
    prepare(addon);
    const onResult = ({ todo, error, ...result }) => {
      // failures of known problems are not errors
      const expected = !!todo && !!error;
      results.push({
        ...result,
        error: expected ? null : error,
        known: expected ? { todo, error } : null,
        fixed: !!todo && !error,
        test:  tests.find(test => test.name == result.name),
      });
      if (expected || !error)
        recordSuccess(result.name);
      process.stdout.write(expected ? 'T' : !error ? '.' : kindOf(error) == 'Failure' ? 'F' : 'E');
    };
    // Workers are divided between directions. One which finished all tests of a
    // direction is restarted for the other one, to keep the number of parallel
    // Firefox instances.
    const workers = await Promise.allSettled(Array.from({ length: Math.min(jobs, tests.length) }, async (_value, number) => {
      for (let i = 0; i < queues.length; i++) {
        const queue = queues[(number + i) % queues.length];
        if (queue.length > 0)
          await runWorker({ createWorker, number, addon, workDirectory, queue, onResult });
      }
    }));
    workers.filter(worker => worker.status == 'rejected')
      .forEach(worker => console.log('\nFATAL', worker.reason));
    process.stdout.write('\n');
    if (!interrupted)
      await retry({ results, createWorker, addon, workDirectory, recordSuccess });
  }
  catch(error) {
    console.log('\nFATAL', error);
  }
  finally {
    if (!interrupted) { // otherwise the signal handler exits after cleaning up
      await removeWorkDirectory(workDirectory);
      const failures = results.filter(result => !!result.error);
      const flaky = results.filter(result => !!result.flaky && !result.error);
      reportKnownProblems(results);
      reportFlakyTests(flaky);
      for (const { name, error } of failures) {
        reportError(name, error);
      }
      if (process.env.TIMING)
        results.forEach(({ name, duration }) => console.log(`TIME ${(duration / 1000).toFixed(1)} ${name}`));
      const note = flaky.length > 0 ? `, ${flaky.length} flaky` : '';
      console.log(`\n${results.length - failures.length}/${tests.length} passed${note} (${Math.round((Date.now() - begin) / 1000)} sec)`);
      process.exit(tests.length > 0 && results.length == tests.length && failures.length == 0 ? 0 : 1);
    }
  }
}

export { runSuites, runWithTimeout };
