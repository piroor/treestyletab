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
      onResult({ name: test.name, duration: Date.now() - startAt, error });
    }
  }
  finally {
    await worker.close();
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
  try {
    prepare(addon);
    const onResult = result => {
      results.push(result);
      process.stdout.write(!result.error ? '.' : result.error.code == 'ERR_ASSERTION' ? 'F' : 'E');
    };
    const workers = await Promise.allSettled(Array.from({ length: Math.min(jobs, tests.length) }, (_value, number) =>
      runWorker({ createWorker, number, addon, workDirectory, queue, onResult })));
    workers.filter(worker => worker.status == 'rejected')
      .forEach(worker => console.log('\nFATAL', worker.reason));
  }
  catch(error) {
    console.log('\nFATAL', error);
  }
  finally {
    await removeWorkDirectory(workDirectory);
    process.stdout.write('\n');
    const failures = results.filter(result => !!result.error);
    for (const { name, error } of failures) {
      console.log(`\n  ${error.code == 'ERR_ASSERTION' ? 'Failure' : 'Error'}: ${name}`);
      console.log((error.stack || String(error)).replace(/^/gm, '    '));
    }
    if (process.env.TIMING)
      results.forEach(({ name, duration }) => console.log(`TIME ${(duration / 1000).toFixed(1)} ${name}`));
    console.log(`\n${results.length - failures.length}/${tests.length} passed (${Math.round((Date.now() - begin) / 1000)} sec)`);
    process.exit(tests.length > 0 && results.length == tests.length && failures.length == 0 ? 0 : 1);
  }
}

export { runSuites, runWithTimeout };
