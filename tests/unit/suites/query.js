/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// TabsStore.query() and TabsStore.queryAll()
import assert from 'assert';
import { Constants, TabsStore, openWindow, closeAllWindows } from '../lib/tabs.js';

let w;

export function setUp() {
  w = openWindow(`
    A pinned title=apple
    B title=banana
      C active
      D hidden
    E discarded subtree-collapsed
      F collapsed
    G creating
  `);
}

export function tearDown() {
  closeAllWindows();
}

const all = query => w.namesOf(TabsStore.queryAll({ windowId: w.windowId, ordered: true, ...query }));
const one = query => w.nameOf(TabsStore.query({ windowId: w.windowId, ordered: true, ...query }));

export function testNoCondition() {
  assert.strictEqual(all({}), 'A B C D E F G');
  assert.strictEqual(one({}), 'A');
  assert.strictEqual(one({ last: true }), 'G');
}

export function testNothingFound() {
  assert.strictEqual(all({ title: 'none' }), '');
  assert.strictEqual(TabsStore.query({ windowId: w.windowId, title: 'none' }), null);
}

// patterns for properties of tabs
export function testPattern({ query, expected }) {
  assert.strictEqual(all(query()), expected);
}
testPattern.parameters = {
  'boolean true':             { query: () => ({ pinned: true }), expected: 'A' },
  'boolean false':            { query: () => ({ discarded: false }), expected: 'A B C D F G' },
  'string':                   { query: () => ({ title: 'apple' }), expected: 'A' },
  'number':                   { query: () => ({ index: 2 }), expected: 'C' },
  'regular expression':       { query: () => ({ title: /an/ }), expected: 'B' },
  'array':                    { query: () => ({ title: ['apple', 'banana'] }), expected: 'A B' },
  'set':                      { query: () => ({ title: new Set(['banana']) }), expected: 'B' },
  'function':                 { query: () => ({ index: index => index > 4 }), expected: 'F G' },
  'id':                       { query: () => ({ id: w.tabs.C.id }), expected: 'C' },
  'combination':              { query: () => ({ pinned: false, discarded: false, active: false }), expected: 'B D F G' },
  'inverted boolean':         { query: () => ({ '!pinned': true }), expected: 'B C D E F G' },
  'inverted string':          { query: () => ({ '!title': 'apple' }), expected: 'B C D E F G' },
  'inverted number':          { query: () => ({ '!id': w.tabs.C.id }), expected: 'A B D E F G' },
  'inverted array':           { query: () => ({ '!id': [w.tabs.A.id, w.tabs.B.id] }), expected: 'C D E F G' },
  'inverted set':             { query: () => ({ '!title': new Set(['apple']) }), expected: 'B C D E F G' },
  'pattern and inverted one': { query: () => ({ index: index => index < 3, '!index': 1 }), expected: 'A C' },
  'not a matching property':  { query: () => ({ windowTitle: 'x' }), expected: 'A B C D E F G' },
};

export function testStates({ query, expected }) {
  assert.strictEqual(all(query()), expected);
}
testStates.parameters = {
  'has':           { query: () => ({ states: [Constants.kTAB_STATE_CREATING, true] }), expected: 'G' },
  'does not have': { query: () => ({ states: [Constants.kTAB_STATE_CREATING, false] }), expected: 'A B C D E F' },
  'multiple':      {
    query:    () => ({ states: [Constants.kTAB_STATE_CREATING, false, Constants.kTAB_STATE_COLLAPSED, false] }),
    expected: 'A B C D E'
  },
};

export function testAttributes() {
  w.tabs.B.$TST.setAttribute('data-test', 'foo');
  w.tabs.C.$TST.setAttribute('data-test', 'bar');
  assert.strictEqual(all({ attributes: ['data-test', 'foo'] }), 'B');
  assert.strictEqual(all({ attributes: ['data-test', /^(foo|bar)$/] }), 'B C');
  assert.strictEqual(all({ attributes: ['data-test', ''] }), 'A D E F G');
}

// special conditions
export function testCondition({ query, expected }) {
  assert.strictEqual(all(query), expected);
}
testCondition.parameters = {
  'normal':       { query: { normal: true }, expected: 'B C E F G' },
  'pinned':       { query: { pinned: true }, expected: 'A' },
  'visible':      { query: { visible: true }, expected: 'A B C E G' },
  'controllable': { query: { controllable: true }, expected: 'A B C E F G' },
  'hidden':       { query: { hidden: true }, expected: 'D' },
  'hasChild':     { query: { hasChild: true }, expected: 'B E' },
  'no child':     { query: { hasChild: false }, expected: 'A C D F G' },
  'hasParent':    { query: { hasParent: true }, expected: 'C D F' },
  'no parent':    { query: { hasParent: false }, expected: 'A B E G' },
};

export function testShowingTab() {
  w.tabs.C.$TST.addState(Constants.kTAB_STATE_SHOWING);
  assert.strictEqual(all({ normal: true }), 'B E F G');
  assert.strictEqual(all({ visible: true }), 'A B E G');
  assert.strictEqual(all({ controllable: true }), 'A B E F G');
}

export function testExpandingTab() {
  w.tabs.F.$TST.addState(Constants.kTAB_STATE_EXPANDING);
  assert.strictEqual(all({ visible: true }), 'A B C E F G');
}

export function testLiving() {
  w.tabs.C.$TST.addState(Constants.kTAB_STATE_REMOVING);
  assert.strictEqual(all({ living: true }), 'A B D E F G');
  // some conditions imply "living"
  assert.strictEqual(all({ controllable: true }), 'A B E F G');
}

export function testDescendantOf() {
  assert.strictEqual(all({ descendantOf: w.tabs.B.id }), 'C D');
  assert.strictEqual(all({ descendantOf: w.tabs.C.id }), '');
}

export function testChildOf() {
  assert.strictEqual(all({ childOf: w.tabs.B.id }), 'C D');
  assert.strictEqual(all({ childOf: w.tabs.E.id }), 'F');
  // not descendants, and tabs without parent are not children of any tab
  assert.strictEqual(all({ childOf: w.tabs.C.id }), '');
}

export function testGroupId() {
  w.tabs.B.groupId = 10;
  w.tabs.C.groupId = 20;
  assert.strictEqual(all({ groupId: 10 }), 'B');
}

export function testRange({ query, expected }) {
  assert.strictEqual(all(query()), expected);
}
testRange.parameters = {
  'fromId':          { query: () => ({ fromId: w.tabs.C.id }), expected: 'C D E F G' },
  'toId':            { query: () => ({ toId: w.tabs.C.id }), expected: 'A B C' },
  'fromId and toId': { query: () => ({ fromId: w.tabs.B.id, toId: w.tabs.E.id }), expected: 'B C D E' },
  'fromIndex':       { query: () => ({ fromIndex: 4 }), expected: 'E F G' },
  'toIndex':         { query: () => ({ toIndex: 2 }), expected: 'A B C' },
  'unknown fromId':  { query: () => ({ fromId: 999999 }), expected: '' },
  'unknown toId':    { query: () => ({ toId: 999999 }), expected: '' },
  'reversed':        { query: () => ({ reversed: true }), expected: 'G F E D C B A' },
  'reversed from':   { query: () => ({ reversed: true, fromId: w.tabs.C.id }), expected: 'C B A' },
  'last':            { query: () => ({ last: true }), expected: 'G' },
  'last from':       { query: () => ({ last: true, fromId: w.tabs.C.id }), expected: 'C' },
  'first':           { query: () => ({ first: true, pinned: false }), expected: 'B' },
};

export function testLogicalIndex() {
  const visible = TabsStore.visibleTabsInWindow.get(w.windowId);
  assert.strictEqual(one({ tabs: visible, fromIndex: 0, logicalIndex: 3 }), 'E');
  assert.strictEqual(all({ tabs: visible, fromIndex: 0, logicalIndex: index => index > 2 }), 'E G');
  // counted from the first tab without a starting position
  assert.strictEqual(one({ tabs: visible, logicalIndex: 3 }), 'E');
  assert.strictEqual(all({ tabs: visible, logicalIndex: 0 }), 'A');
  assert.strictEqual(all({ logicalIndex: index => index > 4 }), 'F G');
}

export function testSourceTabs() {
  const tabs = new Map([w.tabs.E, w.tabs.B].map(tab => [tab.id, tab]));
  // the order of the window is used for ordered queries
  assert.strictEqual(all({ tabs }), 'B E');
  // the order of the source is used for others
  assert.strictEqual(w.namesOf(TabsStore.queryAll({ tabs })), 'E B');
}

export function testSkipMatching() {
  assert.strictEqual(all({ title: 'none', skipMatching: true }), 'A B C D E F G');
}

export function testIterator() {
  const found = TabsStore.queryAll({ windowId: w.windowId, ordered: true, iterator: true, pinned: false });
  assert.ok(!Array.isArray(found));
  assert.strictEqual(w.namesOf(found), 'B C D E F G');
}

export function testMultipleWindows() {
  const another = openWindow(`
    X pinned
    Y
  `);
  const names = tabs => Array.from(tabs, tab => w.nameOf(tab) || another.nameOf(tab)).join(' ');
  assert.strictEqual(names(TabsStore.queryAll({ ordered: true, pinned: true })), 'A X');
  assert.strictEqual(names(TabsStore.queryAll({ windowId: another.windowId, ordered: true })), 'X Y');
  assert.strictEqual(another.nameOf(TabsStore.query({ windowId: another.windowId, pinned: false })), 'Y');
}

// The given object can be reused, because it is not modified in the way
// affecting results.
export function testReuseQuery() {
  const query = { windowId: w.windowId, ordered: true, '!pinned': true, discarded: false };
  assert.strictEqual(w.namesOf(TabsStore.queryAll(query)), 'B C D F G');
  assert.strictEqual(w.namesOf(TabsStore.queryAll(query)), 'B C D F G');
  // modified conditions must be applied
  query.discarded = true;
  assert.strictEqual(w.namesOf(TabsStore.queryAll(query)), 'E');
  delete query.discarded;
  assert.strictEqual(w.namesOf(TabsStore.queryAll(query)), 'B C D E F G');
}
