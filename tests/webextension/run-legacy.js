// Runs the original tests in webextensions/tests/ on a headless Firefox with a temporary
// profile. Run with "make test".
//
// Specific tests can be chosen with the environment variable "TESTS", in the
// same format as the URL parameter of runner.html, like:
//   make test-webextension-legacy TESTS='/^testMove.+/'
'use strict';

const fs = require('fs');
const path = require('path');
const { prepareAddon, inject } = require('../lib/addon');
const { platform, wait, createWorkDirectory, removeWorkDirectory, launchFirefox } = require('../lib/firefox');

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

(async () => {
  console.log(`platform: ${platform}`);
  const workDirectory = createWorkDirectory();
  const addon = path.join(workDirectory, 'addon');
  const failures = [];
  let total = 0;
  let done = false;
  let running = null;
  let device;
  try {
    prepareAddon(addon);
    fs.copyFileSync(path.join(__dirname, 'reporter.js'), path.join(addon, 'tests/reporter.js'));
    inject(path.join(addon, 'tests/runner.html'),
      '<script type="module" src="./runner.js"></script>',
      '<script type="module" src="./reporter.js"></script>\n    $&');

    fs.copyFileSync(path.join(__dirname, 'follow-link.js'), path.join(addon, 'options/follow-link.js'));
    inject(path.join(addon, 'options/options.html'),
      '<script type="module" src="./init.js"></script>',
      '$&\n    <script type="module" src="./follow-link.js"></script>');

    device = await launchFirefox({ name: 'test', workDirectory });
    await device.installAddon(addon);
    await device.grantPermissions(['tabHide']);
    await wait(10000); // wait until the addon is initialized
    await device.command('runTests', { parameters: process.env.TESTS || '' });

    let lastProgress = Date.now();
    while (!done) {
      if (Date.now() - lastProgress > TIMEOUT)
        throw new Error(`timeout${running ? ` while running ${running}` : ''}`);
      await wait(1000);
      const reports = Object.entries(await device.get())
        .filter(([key]) => key.startsWith('testreport:'))
        .sort(([a], [b]) => a.localeCompare(b));
      if (reports.length == 0)
        continue;
      lastProgress = Date.now();
      await device.remove(reports.map(([key]) => key));
      for (const [, report] of reports) {
        switch (report.type) {
          case 'start':
            running = report.name;
            break;
          case 'success':
            total++;
            process.stdout.write('.');
            break;
          case 'failure':
          case 'error':
            total++;
            failures.push(report);
            process.stdout.write(report.type == 'failure' ? 'F' : 'E');
            break;
          case 'done':
            done = true;
            break;
        }
      }
    }
  }
  catch(error) {
    console.log('\nFATAL', error);
  }
  finally {
    if (device)
      await device.quit();
    await removeWorkDirectory(workDirectory);
    process.stdout.write('\n');
    failures.forEach(printFailure);
    console.log(`\n${total - failures.length}/${total} passed`);
    process.exit(done && total > 0 && failures.length == 0 ? 0 : 1);
  }
})();
