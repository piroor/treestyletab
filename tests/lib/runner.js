// The common part of test runners.
//
// Exported functions with names starting with "test" in files of a directory are
// tests. If a function has the property "params", it is run for each item of
// them. Tests are distributed to multiple workers running in parallel. Specific
// tests can be chosen with the environment variable "TESTS", with comma
// separated names or regular expressions.
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { prepareAddon } from './addon.js';
import { platform, createWorkDirectory, removeWorkDirectory } from './firefox.js';

const TEST_TIMEOUT = 2 * 60 * 1000;
// Failed tests are run again after all tests. Tests passed by retrying are
// reported as flaky ones.
const RETRIES = parseInt(process.env.RETRIES || 2);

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
        // reason why the test is expected to fail, for known problems
        todo: params?.todo || run.todo,
      }));
    });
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
    .map(file => import(pathToFileURL(path.join(directory, file)))));
  return suites
    .flatMap(testsIn)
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

// "createWorker" returns an object with methods:
//  * run(test): runs a test, and returns the error if it is failed
//  * close()
async function runWorker({ createWorker, queue, onResult, ...options }) {
  const worker = await createWorker(options);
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
async function retry({ results, ...options }) {
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    const failures = new Map(results.filter(result => !!result.error).map(result => [result.name, result]));
    if (failures.size == 0)
      return;
    console.log(`\nretrying ${failures.size} failed test(s) (${attempt}/${RETRIES})`);
    try {
      await runWorker({
        ...options,
        number: `retry${attempt}`,
        queue:  Array.from(failures.values(), result => result.test),
        onResult({ name, error }) {
          const result = failures.get(name);
          console.log(`  ${error ? kindOf(error) : 'passed'}: ${name}`);
          if (!error)
            result.flaky = result.error;
          result.error = error;
        },
      });
    }
    catch(error) {
      console.log('\nFATAL', error);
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

async function runSuites({ directory, jobs, createWorker, prepare = prepareAddon }) {
  console.log(`platform: ${platform}`);
  const begin = Date.now();
  const tests = await loadTests(directory);
  const queue = [...tests];
  const workDirectory = createWorkDirectory();
  const addon = path.join(workDirectory, 'addon');
  const results = [];
  let interrupted = false;
  cleanUpOnSignals(async () => {
    interrupted = true;
    queue.length = 0;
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
      process.stdout.write(expected ? 'T' : !error ? '.' : kindOf(error) == 'Failure' ? 'F' : 'E');
    };
    const workers = await Promise.allSettled(Array.from({ length: Math.min(jobs, tests.length) }, (_value, number) =>
      runWorker({ createWorker, number, addon, workDirectory, queue, onResult })));
    workers.filter(worker => worker.status == 'rejected')
      .forEach(worker => console.log('\nFATAL', worker.reason));
    process.stdout.write('\n');
    if (!interrupted)
      await retry({ results, createWorker, addon, workDirectory });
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
