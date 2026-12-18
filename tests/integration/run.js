/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Integration tests with real mouse and keyboard operations. Run with
// "make test-integration". The mouse is occupied while running.
//
// Options are same to tests of tabs and trees, except "JOBS". With the
// environment variable "SCREENSHOTS_DIR", an image of the whole screen is saved
// there for each failure, to investigate it on CI.
import fs from 'fs';
import path from 'path';
import { platform, wait, toFirefoxPath, runPowerShell, launchFirefox } from '../lib/firefox.js';
import { runSuites, runWithTimeout } from '../lib/runner.js';
import { startInput } from './input.js';
import { IntegrationTestContext } from './context.js';

if (platform != 'windows' && !platform.startsWith('wsl')) {
  console.log(`integration tests are not supported on this platform: ${platform}`);
  process.exit(1);
}

console.log('The mouse and the keyboard are used by tests. Don\'t touch them until tests finish.');
console.log('Move the mouse to abort them.');

let lastDevice = 0;

function saveScreenshot(name) {
  const directory = process.env.SCREENSHOTS_DIR;
  if (!directory)
    return;
  fs.mkdirSync(directory, { recursive: true });
  const file = toFirefoxPath(path.resolve(directory, `${name}.png`)).replace(/'/g, "''");
  runPowerShell(`Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $bounds = [Windows.Forms.SystemInformation]::VirtualScreen
    $bitmap = New-Object Drawing.Bitmap($bounds.Width, $bounds.Height)
    [Drawing.Graphics]::FromImage($bitmap).CopyFromScreen($bounds.Location, [Drawing.Point]::Empty, $bounds.Size)
    $bitmap.Save('${file}')`);
}

// A new Firefox is used for each test.
function createWorker({ addon, workDirectory }) {
  const input = startInput();
  return {
    async run({ suite, run, params }) {
      if (input.aborted)
        return new Error(`aborted: ${input.aborted}`);
      const name = `integration${++lastDevice}`;
      const device = await launchFirefox({
        name,
        workDirectory,
        headless: false,
        // the notification bar moves positions of targets
        prefs:    { 'browser.crashReports.unsubmittedCheck.enabled': false },
      });
      try {
        await device.installAddon(addon);
        await wait(10000); // wait until the addon is initialized
        if (run.withHelper)
          await device.installAddon(path.join(import.meta.dirname, 'helper'));
        if (run.withApiHelper)
          await device.installAddon(path.join(import.meta.dirname, '../api/helper'));
        const context = new IntegrationTestContext(device, await device.command('environment'), input, `profile-${name}`);
        const error = await runWithTimeout(async () => {
          await context.setUp([{
            autoCollapseExpandSubtreeOnAttach: false,
            autoCollapseExpandSubtreeOnSelect: false,
          }, suite.configs, run.configs]);
          await context.setUpWindow();
          await context.showSidebar();
          await run(context, params);
        });
        if (error)
          saveScreenshot(name);
        return error;
      }
      finally {
        await input.send('reset').catch(() => {});
        await device.quit();
      }
    },
    close: () => input.close(),
  };
}

runSuites({
  directory: path.join(import.meta.dirname, 'suites'),
  jobs:      1,
  createWorker,
});
