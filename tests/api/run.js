/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of APIs for other addons, described at:
// https://github.com/piroor/treestyletab/wiki/API-for-other-addons
// Run with "make test" or "make test-api".
//
// A test only addon (helper/) is installed together with TST, to call APIs and to
// receive notifications. Options are same to tests of tabs and trees.
import fs from 'fs';
import path from 'path';
import { wait, launchFirefox } from '../lib/firefox.js';
import { prepareAddon } from '../lib/addon.js';
import { runSuites, runWithTimeout } from '../lib/runner.js';
import { ApiTestContext, HELPER_ID } from './context.js';
import { startSecretServer } from './secret-server.js';

const JOBS = parseInt(process.env.JOBS || 4);

async function runTest({ suite, run, params }, context) {
  try {
    return await runWithTimeout(async () => {
      await context.setUp([suite.configs, run.configs]);
      await context.openWindow(suite.windowParams);
      await suite.setup?.(context);
      await run(context, params);
    });
  }
  finally {
    await context.tearDown().catch(error => console.log(`\nfailed to clean up: ${error.message}`));
  }
}

async function setUpFirefox({ name, addon, workDirectory, prefs }) {
  const device = await launchFirefox({ name, workDirectory, prefs });
  const helper = device.channel(HELPER_ID);
  let environment;
  try {
    // TST is allowed to run in private windows, for tests of them. The helper is
    // also allowed by Firefox, so only permissions given by TST limit it.
    await device.installAddon(addon, { allowPrivateBrowsing: true });
    await device.installAddon(path.join(workDirectory, 'helper'), { allowPrivateBrowsing: true });
    await device.grantPermissions(['tabHide', 'bookmarks']);
    await wait(10000); // wait until the addon is initialized
    environment = await device.command('environment');
  }
  catch(error) {
    await device.quit();
    throw error;
  }
  return { device, helper, environment };
}

const secretUrl = await startSecretServer();

// A test with the property "freshDevice" uses its own Firefox, because it
// breaks the state for other tests.
let lastFreshDevice = 0;
async function createWorker({ number, addon, workDirectory, prefs }) {
  const shared = await setUpFirefox({ name: `api${number}`, addon, workDirectory, prefs });
  return {
    async run(test) {
      const { device, helper, environment } = test.run.freshDevice ?
        await setUpFirefox({ name: `api${number}-${++lastFreshDevice}`, addon, workDirectory, prefs }) :
        shared;
      try {
        return await runTest(test, new ApiTestContext(device, environment, helper, secretUrl));
      }
      finally {
        if (device != shared.device)
          await device.quit();
      }
    },
    close: () => shared.device.quit(),
  };
}

runSuites({
  directory: path.join(import.meta.dirname, 'suites'),
  jobs:      JOBS,
  createWorker,
  prepare(addon) {
    prepareAddon(addon);
    fs.cpSync(path.join(import.meta.dirname, 'helper'), path.join(addon, '../helper'), { recursive: true });
  },
});
