/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of migration and initialization on startup. They use new profiles.
import assert from 'assert';

// data stored by the old implementation
const LEGACY_KEYS = ['syncDevices', 'syncDevicesLocalCache', 'syncLastMessageTimestamp', 'chunkedSyncData0', 'chunkedSyncData7', 'chunkedSyncDataLocal0'];

export async function testMigrationRemovesOldSyncData({ A, info }) {
  const keys = Object.keys(await A.get());
  assert.deepStrictEqual(LEGACY_KEYS.filter(key => keys.includes(key)), []);
  assert.strictEqual((await info(A)).flag, true);
}
testMigrationRemovesOldSyncData.freshDevices = ({ A }) => A.set(Object.fromEntries(LEGACY_KEYS.map(key => [key, 'x'])));

export async function testMigrationRemovesOldLocalData({ A }) {
  assert.deepStrictEqual(await A.command('migrateLocal'), []);
}
testMigrationRemovesOldLocalData.freshDevices = true;

export async function testStartup({ A, wait }, { enabled, delay }) {
  await A.command('restart', { enabled, delay });
  await wait(10000);
  const state = await A.command('startupState');
  assert(state.loadedAfter !== null, 'configs.$loaded is not resolved');
  assert.strictEqual(state.syncAtCheck, enabled);
}
testStartup.freshDevices = true;
testStartup.params = {
  'sync storage is not read while disabled':                    { enabled: false, delay: 0 },
  'configs are loaded even if loading is slow, while disabled': { enabled: false, delay: 500 },
  'configs are loaded even if loading is slow, while enabled':  { enabled: true, delay: 500 },
};
