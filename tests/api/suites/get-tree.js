/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// get-tree and get-light-tree
import assert from 'assert';
import { TREE, nameFirstTab } from '../helpers.js';

// Z (the initial tab), A > (B > C), D, E > F, G
export async function setup(t) {
  await t.openTabs(TREE);
  await nameFirstTab(t);
}

const TYPES = {
  'get-tree':       { type: 'get-tree' },
  'get-light-tree': { type: 'get-light-tree' },
};

const shape = (t, item) => ({ [t.nameOf(item.id)]: item.children.map(child => shape(t, child)) });
const A = { A: [{ B: [{ C: [] }] }, { D: [] }] };

export async function testDataFormat(t, { type }) {
  await t.operate('collapse-tree', { tab: t.id('B') });
  const item = await t.request(type, { tab: t.id('A') });
  const child = item.children[0];
  const grandChild = child.children[0];
  assert.strictEqual(item.id, t.id('A'));
  assert.strictEqual(item.windowId, t.windowId);
  assert.strictEqual(item.type, 'tab');
  assert.deepStrictEqual([item.indent, child.indent, grandChild.indent], [0, 1, 2]);
  assert.deepStrictEqual(t.names(grandChild.ancestorTabIds), ['B', 'A']);
  assert.strictEqual(item.bundledTabId, -1);
  assert(child.states.includes('subtree-collapsed'));
  assert(grandChild.states.includes('collapsed'));
  const LIGHT = ['ancestorTabIds', 'bundledTabId', 'children', 'id', 'indent', 'states', 'type', 'windowId'];
  if (type == 'get-light-tree')
    assert.deepStrictEqual(Object.keys(item).sort(), LIGHT);
  else
    assert.deepStrictEqual(['pinned', 'attention', 'index', 'active'].filter(key => !(key in item)), []);
  assert.deepStrictEqual(['title', 'url', 'favIconUrl', 'cookieStoreId'].filter(key => key in item), []);
}
testDataFormat.params = TYPES;

export async function testSingleTab(t, { type }) {
  assert.deepStrictEqual(shape(t, await t.request(type, { tab: t.id('A') })), A);
}
testSingleTab.params = TYPES;

export async function testMultipleTabs(t, { key }) {
  const items = await t.request('get-light-tree', { [key]: [t.id('A'), t.id('G')] });
  assert.deepStrictEqual(items.map(item => shape(t, item)), [A, { G: [] }]);
}
testMultipleTabs.params = {
  tabs:   { key: 'tabs' },
  tabIds: { key: 'tabIds' },
};

export async function testWindow(t, { type, key }) {
  const items = await t.request(type, { [key]: t.windowId });
  assert.deepStrictEqual(t.names(items), ['Z', 'A', 'E', 'G']);
  assert.deepStrictEqual(shape(t, items[1]), A);
}
testWindow.params = {
  'get-tree window':         { type: 'get-tree', key: 'window' },
  'get-light-tree window':   { type: 'get-light-tree', key: 'window' },
  'get-light-tree windowId': { type: 'get-light-tree', key: 'windowId' },
};

export async function testWildcard(t, { key, window }) {
  const items = await t.request('get-light-tree', { [key]: '*', ...(window ? { window: t.windowId } : {}) });
  assert.deepStrictEqual(t.names(items), ['Z', 'A', 'B', 'C', 'D', 'E', 'F', 'G']);
  assert.deepStrictEqual(shape(t, items[1]), A);
}
testWildcard.params = {
  'tab':            { key: 'tab', window: true },
  'tabId':          { key: 'tabId', window: true },
  'tabs':           { key: 'tabs', window: true },
  'tabIds':         { key: 'tabIds', window: true },
  'without window': { key: 'tabs', window: false },
};

export async function testRendered(t) {
  await t.openSidebar();
  await t.operate('collapse-tree', { tab: t.id('B') });
  const items = await t.waitFor(
    () => t.request('get-light-tree', { window: t.windowId, tabs: '*', rendered: true }),
    items => items.length == 7
  );
  assert.deepStrictEqual(t.names(items), ['Z', 'A', 'B', 'D', 'E', 'F', 'G']);
}
