/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of the list of devices.
import assert from 'assert';

const DAY = 24 * 60 * 60 * 1000;

export async function testDeviceIdsAreInitializedAndUnique({ A, B, info }) {
  const a = (await info(A)).device;
  const b = (await info(B)).device;
  assert(a.id && b.id && a.id != b.id);
}

export async function testEachDeviceStoresItsOwnKeyOnly({ A, B, info, entries }) {
  for (const device of [A, B]) {
    const { device: { id } } = await info(device);
    assert.deepStrictEqual(Object.keys(await entries(device)), [`device:${id}`]);
    assert(!('syncDevices' in await device.get()));
  }
}
testEachDeviceStoresItsOwnKeyOnly.freshDevices = true;

export async function testBothDevicesKnowEachOther({ A, B, info }) {
  const ids = [(await info(A)).device.id, (await info(B)).device.id].sort();
  for (const device of [A, B]) {
    assert.deepStrictEqual(Object.keys((await info(device)).devices).sort(), ids);
  }
  assert.strictEqual((await A.command('others')).length, 1);
}

export async function testRenamingIsReflected({ A, B, info, entries, waitFor }) {
  const key = `device:${(await info(A)).device.id}`;
  await A.command('rename', { name: 'renamed device' });
  const stored = await waitFor(() => entries(A), items => items[key]?.name == 'renamed device');
  assert.strictEqual(stored[key].name, 'renamed device', 'reflected to the own key');
  await B.set({ [key]: stored[key] });
  const others = await waitFor(() => B.command('others'), names => names[0] == 'renamed device');
  assert.deepStrictEqual(others, ['renamed device'], 'reflected to the other device');
}

// Information of B on A, as if it is updated some days ago.
async function updateInfoOfB({ A, B, info, entries, wait }, days) {
  const id = (await info(B)).device.id;
  const key = `device:${id}`;
  await A.set({ [key]: { ...(await entries(B))[key], timestamp: Date.now() - days * DAY } });
  await wait(2000);
  return { id, key };
}

export async function testExpirationOfDevice(t, { days, expired }) {
  const { id, key } = await updateInfoOfB(t, days);
  assert.strictEqual(!(await t.info(t.A)).devices[id], expired);
  assert.strictEqual(!(key in await t.entries(t.A)), expired, 'key of an expired device must be removed');
}
testExpirationOfDevice.params = {
  'updated 2 days ago':  { days: 2, expired: false },
  'updated 15 days ago': { days: 15, expired: true },
};

export async function testRemovingDevice({ A, B, url, info, entries, send, waitFor }) {
  const id = (await info(B)).device.id;
  const sent = await send({ urls: [url('orphan')], to: id });
  assert.strictEqual(Object.keys(sent).length, 1);
  await A.command('removeDevice', { id });
  const devices = await waitFor(async () => (await info(A)).devices, devices => !devices[id]);
  assert(!devices[id]);
  assert.deepStrictEqual(await A.messages(), {}, 'messages to it must be removed');
  assert(!(`device:${id}` in await entries(A)), 'its key must be removed');
}

export async function testRunningDeviceRestoresItsRemovedInformation({ B, info, entries, waitFor }) {
  const key = `device:${(await info(B)).device.id}`;
  await B.remove(key);
  assert(key in await waitFor(() => entries(B), items => key in items));
}

export async function testDeviceInfoWithoutIdIsRepaired({ A, B, info, entries, waitFor }) {
  const oldId = (await info(A)).device.id;
  const bKey = `device:${(await info(B)).device.id}`;
  await A.command('dropId');
  const ownKeys = async () => Object.keys(await entries(A)).filter(key => key != bKey);
  const keys = await waitFor(ownKeys, keys => keys.length == 1 && keys[0] != `device:${oldId}`);
  const { device } = await info(A);
  assert(device.id && device.id != oldId);
  assert.strictEqual(device.name, 'no id device');
  assert.deepStrictEqual(keys, [`device:${device.id}`], 'the old key must be removed');
}

export async function testDeviceListIsStable({ A, entries, wait }) {
  await wait(2000);
  const before = JSON.stringify(await entries(A));
  await wait(5000);
  assert.strictEqual(JSON.stringify(await entries(A)), before, 'there must be no endless writing');
}
