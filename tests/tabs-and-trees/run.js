/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of behaviors of tabs and trees. Run with "make test".
//
// Tests in suites/ are distributed to multiple headless Firefox instances with
// temporary profiles. Specific tests can be chosen with the environment variable
// "TESTS", with comma separated names or regular expressions like:
//   make test-tabs-and-trees TESTS='/^testMove.+/,testInheritMutedState'
import path from 'path';
import { prepareAddon, trackTimers, delayInitialization } from '../lib/addon.js';
import { wait, launchFirefox } from '../lib/firefox.js';
import { runSuites, runWithTimeout } from '../lib/runner.js';
import { TestContext } from './context.js';

// Number of Firefox instances running tests in parallel
const JOBS = parseInt(process.env.JOBS || 4);

// The natural position of the sidebar in right-to-left languages is the right
// side, but sidebar pages of tests are at the left side of their windows.
const RTL_CONFIGS = k => ({
  sidebarPosition:                          k.kTABBAR_POSITION_REGULAR,
  sidebarPositionInvertedNotificationShown: true,
});

// Tests are functions described in "lib/runner.js". Optionally:
//  * "configs" (of a file or a function): configs applied before the test
//  * "setup" (of a file): a function called before each test
//  * "windowParams" (of a file): parameters of the window opened for each test
async function runTest({ suite, run, params, rtl }, context) {
  try {
    return await runWithTimeout(async () => {
      await context.setUp([rtl ? RTL_CONFIGS : null, suite.configs, run.configs]);
      await context.openWindow(suite.windowParams);
      await suite.setup?.(context);
      await run(context, params);
    });
  }
  finally {
    await context.tearDown().catch(error => console.log(`
failed to clean up: ${error.message}`));
  }
}

async function createWorker({ number, addon, workDirectory, prefs }) {
  const device = await launchFirefox({ name: `test${number}`, workDirectory, prefs });
  let environment;
  try {
    await device.installAddon(addon);
    await device.grantPermissions(['tabHide']);
    await wait(10000); // wait until the addon is initialized
    environment = await device.command('environment');
  }
  catch(error) {
    await device.quit();
    throw error;
  }
  return {
    run:   test => runTest(test, new TestContext(device, environment)),
    close: () => device.quit(),
  };
}

runSuites({
  directory: path.join(import.meta.dirname, 'suites'),
  jobs:      JOBS,
  createWorker,
  prepare:   addon => {
    prepareAddon(addon);
    trackTimers(addon);
    delayInitialization(addon);
  },
});
