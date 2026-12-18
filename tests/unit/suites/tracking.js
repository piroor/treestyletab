/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Waiting for tabs to be tracked
import assert from 'assert';
import { Tab, openWindow, closeAllWindows, rawTab } from '../lib/tabs.js';
import { nativeTabIds } from '../lib/environment.js';

export function tearDown() {
  nativeTabIds.clear();
  closeAllWindows();
}

const nextTask = () => new Promise(resolve => setTimeout(resolve, 0));

// resolves with the result, or "pending" if not resolved soon
const settled = promise => Promise.race([
  promise,
  new Promise(resolve => setTimeout(resolve, 50, 'pending')),
]);

export async function testTrackedTab() {
  const w = openWindow(`
    A
    B
  `);
  assert.strictEqual(await settled(Tab.waitUntilTracked(w.tabs.A.id)), w.tabs.A);
  const results = await settled(Tab.waitUntilTracked([w.tabs.B.id, w.tabs.A.id]));
  assert.strictEqual(w.namesOf(results), 'B A');
}

export async function testTabTrackedLater() {
  const w = openWindow('A');
  const raw = rawTab({ windowId: w.windowId, index: 1 });
  nativeTabIds.add(raw.id);
  const promised = Tab.waitUntilTracked(raw.id);
  assert.strictEqual(await settled(promised), 'pending');
  const tab = Tab.track(raw);
  assert.strictEqual(await settled(promised), tab);
}

export async function testMissingTab() {
  assert.strictEqual(await settled(Tab.waitUntilTracked(999999)), null);
  assert.strictEqual(await settled(Tab.waitUntilTracked(null)), null);
}

// Tabs without the unique ID yet are "incompletely tracked", but they are not
// waited because they are already tracked.
export async function testWaitUntilTrackedAll() {
  const w = openWindow('A');
  await nextTask();
  assert.strictEqual(Tab.needToWaitTracked(w.windowId), false);

  const tab = Tab.track(rawTab({ windowId: w.windowId, index: 1 }));
  assert.strictEqual(Tab.needToWaitTracked(w.windowId), true);
  assert.strictEqual(Tab.needToWaitTracked(), true);

  let resolved = false;
  const promised = Tab.waitUntilTrackedAll(w.windowId).then(results => {
    resolved = true;
    return results;
  });
  assert.strictEqual(resolved, false, 'it must be resolved asynchronously');
  assert.notStrictEqual(await settled(promised), 'pending');

  await tab.$TST.promisedUniqueId;
  await nextTask();
  assert.strictEqual(Tab.needToWaitTracked(w.windowId), false);
}

export async function testWaitUntilTrackedAllWithException() {
  const w = openWindow('A');
  const tab = Tab.track(rawTab({ windowId: w.windowId, index: 1 }));
  assert.notStrictEqual(await settled(Tab.waitUntilTrackedAll(w.windowId, { exceptionTabId: tab.id })), 'pending');
  assert.notStrictEqual(await settled(Tab.waitUntilTrackedAll()), 'pending');
}
