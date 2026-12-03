// Tests of behaviors of tabs and trees. Run with "make test".
//
// Tests in suites/ are distributed to multiple headless Firefox instances with
// temporary profiles. Specific tests can be chosen with the environment variable
// "TESTS", with comma separated names or regular expressions like:
//   make test-tabs-and-trees TESTS='/^testMove.+/,testInheritMutedState'
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { prepareAddon } from '../lib/addon.js';
import { platform, wait, createWorkDirectory, removeWorkDirectory, launchFirefox } from '../lib/firefox.js';
import { TestContext } from './context.js';

// Number of Firefox instances running tests in parallel
const JOBS = parseInt(process.env.JOBS || 4);
const TEST_TIMEOUT = 2 * 60 * 1000;

// Exported functions with names starting with "test" are tests. If a function
// has the property "params", it is run for each item of them. Optionally:
//  * "configs" (of a file or a function): configs applied before the test
//  * "setup" (of a file): a function called before each test
//  * "windowParams" (of a file): parameters of the window opened for each test
function testsIn(suite) {
  return Object.entries(suite)
    .filter(([name, run]) => name.startsWith('test') && typeof run == 'function')
    .flatMap(([name, run]) => {
      const cases = run.params ? Object.entries(run.params) : [[null, undefined]];
      return cases.map(([label, params]) => ({
        name:    label === null ? name : `${name}: ${label}`,
        configs: [suite.configs, run.configs],
        window:  suite.windowParams,
        async run(t) {
          await suite.setup?.(t);
          await run(t, params);
        },
      }));
    });
}

async function loadTests() {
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
  const directory = path.join(import.meta.dirname, 'suites');
  const suites = await Promise.all(fs.readdirSync(directory)
    .sort()
    .map(file => import(pathToFileURL(path.join(directory, file)))));
  return suites
    .flatMap(testsIn)
    .filter(test => matchers.length == 0 || matchers.some(matcher => matcher.test(test.name)));
}

async function runTest(test, context) {
  let timer;
  try {
    await Promise.race([
      (async () => {
        await context.setUp(test.configs);
        await context.openWindow(test.window);
        await test.run(context);
      })(),
      new Promise((_resolve, reject) => timer = setTimeout(() => reject(new Error('timeout')), TEST_TIMEOUT)),
    ]);
    return null;
  }
  catch(error) {
    return error;
  }
  finally {
    clearTimeout(timer);
    await context.tearDown().catch(error => console.log(`\nfailed to clean up: ${error.message}`));
  }
}

async function runWorker({ number, addon, workDirectory, queue, onResult }) {
  const device = await launchFirefox({ name: `test${number}`, workDirectory });
  try {
    await device.installAddon(addon);
    await device.grantPermissions(['tabHide']);
    await wait(10000); // wait until the addon is initialized
    const environment = await device.command('environment');
    while (queue.length > 0) {
      const test = queue.shift();
      const startAt = Date.now();
      const error = await runTest(test, new TestContext(device, environment));
      onResult({ name: test.name, duration: Date.now() - startAt, error });
    }
  }
  finally {
    await device.quit();
  }
}

(async () => {
  console.log(`platform: ${platform}`);
  const begin = Date.now();
  const tests = await loadTests();
  const queue = [...tests];
  const workDirectory = createWorkDirectory();
  const addon = path.join(workDirectory, 'addon');
  const results = [];
  try {
    prepareAddon(addon);
    const onResult = result => {
      results.push(result);
      process.stdout.write(!result.error ? '.' : result.error.code == 'ERR_ASSERTION' ? 'F' : 'E');
    };
    const workers = await Promise.allSettled(Array.from({ length: Math.min(JOBS, tests.length) }, (_value, number) =>
      runWorker({ number, addon, workDirectory, queue, onResult })));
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
})();
