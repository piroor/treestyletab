/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Class methods of Tab collecting tabs
import assert from 'assert';
import { Constants, Tab, openWindow, closeAllWindows } from '../lib/tabs.js';

let w;

export function setUp() {
  w = openWindow(`
    A pinned
    B pinned
    C
      D hidden
      E active
    F subtree-collapsed
      G collapsed
    H
  `);
}

export function tearDown() {
  closeAllWindows();
}

export function testTabs([method, expected]) {
  assert.strictEqual(w.namesOf(Tab[method](w.windowId)), expected);
}
testTabs.parameters = Object.fromEntries(Object.entries({
  getAllTabs:              'A B C D E F G H',
  getTabs:                 'A B C E F G H',
  getNormalTabs:           'C E F G H',
  getVisibleTabs:          'A B C E F H',
  getHiddenTabs:           'D',
  getPinnedTabs:           'A B',
  getUnpinnedTabs:         'C D E F G H',
  getRootTabs:             'A B C F H',
  getSubtreeCollapsedTabs: 'C',
}).map(([method, expected]) => [method, [method, expected]]));

export function testSingleTab([method, expected]) {
  assert.strictEqual(w.nameOf(Tab[method](w.windowId)), expected);
}
testSingleTab.parameters = Object.fromEntries(Object.entries({
  getActiveTab:        'E',
  getFirstTab:         'A',
  getLastTab:          'H',
  getFirstVisibleTab:  'A',
  getLastVisibleTab:   'H',
  getLastOpenedTab:    'H',
  getLastPinnedTab:    'B',
  getFirstUnpinnedTab: 'C',
  getLastUnpinnedTab:  'H',
  getFirstNormalTab:   'C',
  getLastRootTab:      'H',
}).map(([method, expected]) => [method, [method, expected]]));

export function testOptions() {
  assert.strictEqual(w.namesOf(Tab.getNormalTabs(w.windowId, { reversed: true })), 'H G F E C');
  const iterator = Tab.getTabs(w.windowId, { iterator: true });
  assert.ok(!Array.isArray(iterator));
  assert.strictEqual(w.namesOf(iterator), 'A B C E F G H');
  assert.strictEqual(w.namesOf(Tab.getAllTabs(w.windowId, { '!id': w.tabs.A.id })), 'B C D E F G H');
}

export function testAllWindows() {
  const another = openWindow(`
    X
    Y
  `);
  const names = Array.from(Tab.getAllTabs(), tab => w.nameOf(tab) || another.nameOf(tab));
  assert.strictEqual(names.join(' '), 'A B C D E F G H X Y');
}

export function testGetTabAt() {
  const names = Array.from({ length: 8 }, (_value, index) => w.nameOf(Tab.getTabAt(w.windowId, index)));
  assert.strictEqual(names.join(' '), 'A B C D E F G H');
}

export function testGetTabsBetween() {
  assert.strictEqual(w.namesOf(Tab.getTabsBetween(w.tabs.B, w.tabs.F)), 'C E');
  assert.strictEqual(w.namesOf(Tab.getTabsBetween(w.tabs.F, w.tabs.B)), 'C E');
  assert.strictEqual(w.namesOf(Tab.getTabsBetween(w.tabs.B, w.tabs.B)), '');
}

export function testGetOtherTabs() {
  // including hidden tabs
  assert.strictEqual(w.namesOf(Tab.getOtherTabs(w.windowId, [w.tabs.A, w.tabs.C])), 'B D E F G H');
}

export function testCollectRootTabs() {
  const tabs = [w.tabs.C, w.tabs.E, w.tabs.G, w.tabs.H];
  assert.strictEqual(w.namesOf(Tab.collectRootTabs(tabs)), 'C G H');
}

export function testTreeRelations() {
  assert.strictEqual(w.namesOf(w.tabs.C.$TST.children), 'D E');
  assert.strictEqual(w.namesOf(w.tabs.C.$TST.descendants), 'D E');
  assert.strictEqual(w.namesOf(w.tabs.E.$TST.ancestors), 'C');
  assert.strictEqual(w.nameOf(w.tabs.E.$TST.rootTab), 'C');
  assert.strictEqual(w.nameOf(w.tabs.G.$TST.nearestVisibleAncestorOrSelf), 'F');
}

export function testIndexesUpdatedByState() {
  w.tabs.C.$TST.addState(Constants.kTAB_STATE_PINNED);
  w.tabs.C.pinned = true;
  assert.strictEqual(w.namesOf(Tab.getPinnedTabs(w.windowId)), 'A B C');
  assert.strictEqual(w.namesOf(Tab.getNormalTabs(w.windowId)), 'E F G H');
}

export function testRemovedTab() {
  w.tabs.C.$TST.addState(Constants.kTAB_STATE_REMOVING);
  assert.strictEqual(w.namesOf(Tab.getAllTabs(w.windowId)), 'A B D E F G H');
  assert.strictEqual(w.nameOf(Tab.getFirstNormalTab(w.windowId)), 'E');
  assert.strictEqual(w.nameOf(Tab.getFirstUnpinnedTab(w.windowId)), 'D');
  w.tabs.H.$TST.addState(Constants.kTAB_STATE_REMOVING);
  assert.strictEqual(w.nameOf(Tab.getLastUnpinnedTab(w.windowId)), 'G');
}
