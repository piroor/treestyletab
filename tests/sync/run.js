/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of features to send tabs to other devices. Run with "make test".
//
// Tests in suites/ are distributed to multiple pairs of headless Firefox
// instances with temporary profiles. Each test starts with devices knowing each
// other. A test with the property "freshDevices" uses new profiles instead: if
// it is a function, it is called before the addon is installed.
//
// Specific tests can be chosen with the environment variable "TESTS" like:
//   make test-sync TESTS='/message/i'
import path from 'path';
import { wait, launchFirefox } from '../lib/firefox.js';
import { prepareAddon, inject } from '../lib/addon.js';
import { runSuites, runWithTimeout } from '../lib/runner.js';
import { createContext } from './context.js';

// Number of pairs of Firefox instances running tests in parallel
const JOBS = parseInt(process.env.JOBS || 2);

function prepareSyncTestAddon(destination) {
  prepareAddon(destination);
  const configs = path.join(destination, 'extlib/Configs.js');
  // to emulate slow loading, and to know whether the sync storage is read
  inject(configs, 'lockedKeys.push(...this._lockedDefaultKeys);', `const { testDelay } = await browser.storage.local.get('testDelay');
      if (testDelay)
        await new Promise(resolve => setTimeout(resolve, testDelay));
      $&`);
  inject(configs, 'this.$listeningChanges = true;', '$&\n      window.testSyncAtCheck = this.sync;');
}

let lastPairId = 0;
async function launchPair({ addon, workDirectory, beforeInstall }) {
  const id = ++lastPairId;
  const devices = {};
  const quit = () => Promise.all(Object.values(devices).map(device => device.quit()));
  try {
    for (const label of ['A', 'B']) {
      devices[label] = await launchFirefox({ name: `${label}${id}`, workDirectory });
    }
    await beforeInstall?.(devices);
    for (const device of Object.values(devices)) {
      await device.installAddon(addon);
    }
    await wait(10000); // wait until the addon is initialized
  }
  catch(error) {
    await quit();
    throw error;
  }
  return { context: createContext(devices), quit };
}

async function createWorker(options) {
  let shared = null;
  return {
    async run(test) {
      const fresh = test.run.freshDevices;
      const pair = fresh ?
        await launchPair({ ...options, beforeInstall: typeof fresh == 'function' ? fresh : null }) :
        (shared ||= await launchPair(options));
      try {
        return await runWithTimeout(async () => {
          if (!fresh)
            await pair.context.reset();
          await test.run(pair.context, test.params);
        });
      }
      finally {
        if (fresh)
          await pair.quit();
      }
    },
    async close() {
      await shared?.quit();
    },
  };
}

runSuites({
  directory: path.join(import.meta.dirname, 'suites'),
  jobs:      JOBS,
  prepare:   prepareSyncTestAddon,
  createWorker,
});
