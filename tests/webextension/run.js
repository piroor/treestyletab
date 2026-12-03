// Runs tests in cases/ (ported from webextensions/tests/) on a headless Firefox
// with a temporary profile. Run with "make test".
//
// Specific tests can be chosen with the environment variable "TESTS", in the
// same format as the URL parameter of runner.html, like:
//   make test-webextension TESTS='/^testMove.+/'
'use strict';

const fs = require('fs');
const path = require('path');
const { prepareAddon } = require('../lib/addon');
const { platform, wait, createWorkDirectory, removeWorkDirectory, launchFirefox } = require('../lib/firefox');

// Number of Firefox instances running tests in parallel
const JOBS = parseInt(process.env.JOBS || 4);

// Aborts if there is no progress in this period.
const TIMEOUT = 3 * 60 * 1000;

const indent = text => String(text).trim().split('\n').map(line => `      ${line}`).join('\n');

function printFailure({ type, name, message, expected, actual, stack }) {
  console.log(`\n  ${type == 'failure' ? 'Failure' : 'Error'}: ${name}`);
  if (message)
    console.log(indent(message));
  if (expected !== null)
    console.log(`    Expected:\n${indent(expected)}`);
  if (actual !== null)
    console.log(`    Actual:\n${indent(actual)}`);
  if (stack)
    console.log(`    Stack:\n${indent(stack)}`);
}

// Runs a part of tests on a Firefox instance.
async function runShard({ shard, addon, workDirectory, onResult }) {
  let device;
  let running = null;
  try {
    device = await launchFirefox({ name: `test${shard}`, workDirectory });
    await device.installAddon(addon);
    await device.grantPermissions(['tabHide']);
    await wait(10000); // wait until the addon is initialized
    const params = new URLSearchParams({ tests: process.env.TESTS || '', shard: `${shard}/${JOBS}` });
    await device.command('openPage', { url: `/test-cases/runner.html?${params}` });

    let lastProgress = Date.now();
    while (true) {
      if (Date.now() - lastProgress > TIMEOUT)
        throw new Error(`timeout${running ? ` while running ${running}` : ''}`);
      await wait(500);
      const reports = Object.entries(await device.get())
        .filter(([key]) => key.startsWith('testreport:'))
        .sort(([a], [b]) => a.localeCompare(b));
      if (reports.length == 0)
        continue;
      lastProgress = Date.now();
      await device.remove(reports.map(([key]) => key));
      for (const [, report] of reports) {
        if (report.type == 'done')
          return;
        if (report.type == 'start')
          running = report.name;
        else
          onResult(report);
      }
    }
  }
  finally {
    if (device)
      await device.quit();
  }
}

(async () => {
  console.log(`platform: ${platform}`);
  const begin = Date.now();
  const workDirectory = createWorkDirectory();
  const addon = path.join(workDirectory, 'addon');
  const results = [];
  let completed = false;
  try {
    prepareAddon(addon);
    fs.cpSync(path.join(__dirname, 'cases'), path.join(addon, 'test-cases'), { recursive: true });
    const onResult = report => {
      results.push(report);
      process.stdout.write({ success: '.', failure: 'F', error: 'E' }[report.type]);
    };
    const shards = await Promise.allSettled(Array.from({ length: JOBS }, (_value, shard) =>
      runShard({ shard, addon, workDirectory, onResult })));
    const errors = shards.filter(result => result.status == 'rejected');
    errors.forEach(result => console.log('\nFATAL', result.reason));
    completed = errors.length == 0;
  }
  catch(error) {
    console.log('\nFATAL', error);
  }
  finally {
    await removeWorkDirectory(workDirectory);
    process.stdout.write('\n');
    const failures = results.filter(report => report.type != 'success');
    failures.forEach(printFailure);
    if (process.env.TIMING)
      results.forEach(({ name, duration }) => console.log(`TIME ${(duration / 1000).toFixed(1)} ${name}`));
    console.log(`\n${results.length - failures.length}/${results.length} passed (${Math.round((Date.now() - begin) / 1000)} sec)`);
    process.exit(completed && results.length > 0 && failures.length == 0 ? 0 : 1);
  }
})();
