/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Updating states of tabs
import assert from 'assert';
import { Tab, openWindow, closeAllWindows } from '../lib/tabs.js';

const TabsUpdate = await import('../../../webextensions/common/tabs-update.js');

let rejections;
const onRejection = reason => rejections.push(String(reason));

export function setUp() {
  rejections = [];
  process.on('unhandledRejection', onRejection);
}

export function tearDown() {
  process.off('unhandledRejection', onRejection);
  closeAllWindows();
}

// some states are applied after waiting
export async function testTabClosedWhileApplyingStates({ options }) {
  const { tabs } = openWindow('A');
  await new Promise(resolve => setTimeout(resolve, 0)); // wait until it is opened
  TabsUpdate.updateTab(tabs.A, { ...tabs.A, discarded: true }, options);
  Tab.untrack(tabs.A.id);
  await new Promise(resolve => setTimeout(resolve, 50));
  assert.deepStrictEqual(rejections, []);
}
testTabClosedWhileApplyingStates.parameters = {
  'all states applied':    { options: { forceApply: true } },
  'only discarded state':  { options: {} },
};
