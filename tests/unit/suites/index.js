/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tab.getIndex() and Tab.calculateNewTabIndex()
import assert from 'assert';
import { TabsStore, Tab, openWindow, closeAllWindows } from '../lib/tabs.js';

let w;

export function setUp() {
  w = openWindow(`
    A
    B
      C
      D
    E
    F
  `);
}

export function tearDown() {
  closeAllWindows();
}

// the straightforward implementation, which gets all tabs
const expectedIndex = (tab, ignoreTabs) => Tab.getOtherTabs(tab.windowId, ignoreTabs).indexOf(tab);

const names = (...list) => list.map(name => w.tabs[name]);

export function testIndex() {
  assert.deepStrictEqual(
    Object.values(w.tabs).map(tab => Tab.getIndex(tab)),
    [0, 1, 2, 3, 4, 5]
  );
}

export function testIgnoreTabs({ ignore }) {
  const ignoreTabs = names(...ignore);
  for (const tab of Object.values(w.tabs)) {
    assert.strictEqual(Tab.getIndex(tab, { ignoreTabs }), expectedIndex(tab, ignoreTabs), tab.title);
  }
}
testIgnoreTabs.parameters = {
  'none':     { ignore: [] },
  'first':    { ignore: ['A'] },
  'middle':   { ignore: ['C', 'D'] },
  'last':     { ignore: ['F'] },
  'multiple': { ignore: ['A', 'D', 'F'] },
};

export function testIgnoredTabItself() {
  assert.strictEqual(Tab.getIndex(w.tabs.C, { ignoreTabs: [w.tabs.C] }), -1);
}

export function testRemovingTab() {
  TabsStore.addRemovingTab(w.tabs.B);
  assert.strictEqual(Tab.getIndex(w.tabs.B), -1);
  for (const tab of Object.values(w.tabs)) {
    assert.strictEqual(Tab.getIndex(tab), expectedIndex(tab), tab.title);
  }
  assert.strictEqual(Tab.getIndex(w.tabs.C), 1);
}

export function testMultipleWindows() {
  const other = openWindow(`
    X
    Y
  `);
  assert.strictEqual(Tab.getIndex(other.tabs.Y), 1);
  assert.strictEqual(Tab.getIndex(w.tabs.E), 4);
}

export function testCalculateNewTabIndex() {
  const { A, C, F } = w.tabs;
  assert.strictEqual(Tab.calculateNewTabIndex({ insertAfter: C }), 3);
  assert.strictEqual(Tab.calculateNewTabIndex({ insertBefore: C }), 2);
  assert.strictEqual(Tab.calculateNewTabIndex({ insertAfter: F, ignoreTabs: [A] }), 5);
  assert.strictEqual(Tab.calculateNewTabIndex({ insertBefore: F, ignoreTabs: [A] }), 4);
  assert.strictEqual(Tab.calculateNewTabIndex({ insertAfter: C, insertBefore: F }), 3, 'insertAfter has priority');
  assert.strictEqual(Tab.calculateNewTabIndex({}), -1);
}
