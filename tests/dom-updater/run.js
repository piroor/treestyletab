/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Benchmark of DOMUpdater and morphdom, on a headless Firefox with a temporary
// profile. Run with "make test-dom-updater".
//
// Results of updating are also verified. The number of tries can be changed
// with the environment variable "TRIES".
import fs from 'fs';
import path from 'path';
import { prepareAddon } from '../lib/addon.js';
import { platform, wait, createWorkDirectory, removeWorkDirectory, launchFirefox } from '../lib/firefox.js';

const TRIES = parseInt(process.env.TRIES || 5000);
const TIMEOUT = 10 * 60 * 1000;

async function main() {
  const workDirectory = createWorkDirectory();
  let device = null;
  try {
    const addon = path.join(workDirectory, 'addon');
    prepareAddon(addon);
    fs.copyFileSync(path.join(import.meta.dirname, 'benchmark.js'), path.join(addon, 'background/test-dom-updater.js'));

    console.log(`platform: ${platform}`);
    device = await launchFirefox({ name: 'benchmark', workDirectory });
    await device.installAddon(addon);
    await wait(10000); // wait until the addon is initialized

    console.log(`running ${TRIES} tries...`);
    const totals = await device.command('callModule', {
      module: './test-dom-updater.js',
      name:   'run',
      args:   [{ tries: TRIES }],
    }, TIMEOUT);
    for (const [name, total] of Object.entries(totals)) {
      console.log(`${name}: ${total}ms`);
    }
  }
  finally {
    await device?.quit();
    await removeWorkDirectory(workDirectory);
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
