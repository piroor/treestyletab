/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Reading and writing of permanent states of tabs
import assert from 'assert';
import { Constants, openWindow, closeAllWindows } from '../lib/tabs.js';

const KEY = Constants.kPERSISTENT_STATES;

let reads, writes, original;

export function setUp() {
  reads = [];
  writes = [];
  original = {
    get: globalThis.browser.sessions.getTabValue,
    set: globalThis.browser.sessions.setTabValue,
  };
  globalThis.browser.sessions.getTabValue = async (tabId, key) => {
    if (key == KEY)
      reads.push(tabId);
    return original.get(tabId, key);
  };
  globalThis.browser.sessions.setTabValue = async (tabId, key, value) => {
    if (key == KEY)
      writes.push([tabId, value]);
    return original.set(tabId, key, value);
  };
}

export function tearDown() {
  globalThis.browser.sessions.getTabValue = original.get;
  globalThis.browser.sessions.setTabValue = original.set;
  closeAllWindows();
}

async function openTab(states) {
  const w = openWindow('A');
  const tab = w.tabs.A;
  await original.set(tab.id, KEY, states);
  reads.length = writes.length = 0;
  return tab;
}

export async function testAddPermanentState() {
  const tab = await openTab(['a']);
  await tab.$TST.addState('b', { permanently: true });
  assert.deepStrictEqual(writes, [[tab.id, ['a', 'b']]]);
  assert.deepStrictEqual(await tab.$TST.getPermanentStates(), ['a', 'b']);
}

export async function testRemovePermanentState() {
  const tab = await openTab(['a', 'b']);
  await tab.$TST.removeState('a', { permanently: true });
  assert.deepStrictEqual(writes, [[tab.id, ['b']]]);
}

export async function testKnownStatesSkipUselessReading() {
  const tab = await openTab(['a']);
  const states = await tab.$TST.getPermanentStates();
  reads.length = 0;
  await tab.$TST.toggleState('a', true, { permanently: true, permanentStates: states });
  await tab.$TST.toggleState('b', false, { permanently: true, permanentStates: states });
  assert.deepStrictEqual(reads, [], 'already known states must not be read again');
  assert.deepStrictEqual(writes, []);
  assert.strictEqual(tab.$TST.states.has('a'), true);
  assert.strictEqual(tab.$TST.states.has('b'), false);
}

export async function testKnownStatesStillWriteChanges() {
  const tab = await openTab(['a']);
  const states = await tab.$TST.getPermanentStates();
  await tab.$TST.toggleState('b', true, { permanently: true, permanentStates: states });
  await tab.$TST.toggleState('a', false, { permanently: true, permanentStates: states });
  assert.deepStrictEqual(writes, [[tab.id, ['a', 'b']], [tab.id, ['b']]]);
}

export async function testReadSanitized() {
  const tab = await openTab(['a', null, 'a', 1]);
  assert.deepStrictEqual(await tab.$TST.getPermanentStates(), ['a', '1']);
}

export async function testMissingValue() {
  const tab = await openTab(undefined);
  assert.deepStrictEqual(await tab.$TST.getPermanentStates(), []);
}
