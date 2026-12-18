/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Operations of tests of features to send tabs to other devices. Two instances
// of Firefox work as two devices, and Firefox Sync is emulated by copying items
// of storage.sync between them.
import { wait } from '../lib/firefox.js';

const NAMES = { A: 'device A', B: 'device B' };

const url = name => `http://sync-test.invalid/${name}`;

async function waitFor(get, condition = value => !!value, timeout = 10000) {
  const startAt = Date.now();
  let value = await get();
  while (!condition(value) && Date.now() - startAt < timeout) {
    await wait(100);
    value = await get();
  }
  return value;
}

// device information stored to the sync storage
const entries = async device => Object.fromEntries(
  Object.entries(await device.get()).filter(([key]) => key.startsWith('device:'))
);

const info = device => device.command('info');

async function removeMessages(device) {
  const keys = Object.keys(await device.messages());
  if (keys.length > 0)
    await device.remove(keys);
}

function createContext({ A, B }) {
  // emulates synchronization of device information
  const syncDevices = async () => {
    const ofA = await entries(A);
    const ofB = await entries(B);
    await A.set(ofB);
    await B.set(ofA);
    for (const device of [A, B]) {
      await waitFor(() => info(device), ({ devices }) => Object.keys(devices).length == 2);
    }
  };

  // emulates arrival of items to B, and waits for the time to receive them
  const deliver = async items => {
    await B.set(items);
    await wait(5000);
  };

  return {
    A,
    B,
    url,
    wait,
    waitFor,
    entries,
    info,
    syncDevices,
    deliver,
    // tabs opened on B
    received: () => B.command('httpTabs'),
    // sends tabs from A, and returns stored items
    send:     async params => {
      await A.command('send', params, 90000);
      return A.messages();
    },
    // Reverts both devices to the initial state, knowing each other.
    async reset() {
      for (const [label, device] of [['A', A], ['B', B]]) {
        await device.command('resetSync', { name: NAMES[label] });
        await removeMessages(device);
        const { device: { id } } = await info(device);
        const others = Object.keys(await entries(device)).filter(key => key != `device:${id}`);
        if (others.length > 0)
          await device.remove(others);
        await waitFor(() => entries(device), items => items[`device:${id}`]?.name == NAMES[label]);
      }
      await syncDevices();
    },
  };
}

export { NAMES, createContext };
