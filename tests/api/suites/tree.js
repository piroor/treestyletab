/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// APIs to modify tree structure
import assert from 'assert';
import { TREE } from '../helpers.js';

export async function setup(t) {
  await t.openTabs(TREE);
}

export async function testCreate(t) {
  const item = await t.operate('create', { params: { windowId: t.windowId, url: 'about:blank?new', active: false } });
  assert.strictEqual(item.windowId, t.windowId);
  t.ids.set('H', item.id);
  assert.strictEqual((await t.tab('H')).parentId, null);
}

export async function testCreateAsChild(t) {
  const item = await t.operate('create', { params: {
    windowId:    t.windowId,
    url:         'about:blank?new',
    openerTabId: t.id('E'),
    active:      false,
  } });
  t.ids.set('H', item.id);
  assert.strictEqual((await t.tab('H')).parentId, t.id('E'));
}

export async function testOpenChildWithOpenerTabId(t) {
  await t.open('H', { openerTabId: t.id('E'), url: 'about:blank?H', active: false });
  await t.settle();
  assert.strictEqual((await t.tab('H')).parentId, t.id('E'));
}

export async function testIndent(t, { type, followChildren, expected }) {
  assert.strictEqual(await t.operate(type, { tab: t.id('E'), followChildren }), true);
  await t.assertTree(expected);
}
const INDENTED_ALONE = `
  A
    B
      C
    D
    E
  F
  G
`;
const INDENTED_WITH_CHILDREN = `
  A
    B
      C
    D
    E
      F
  G
`;
testIndent.params = {
  'indent':                  { type: 'indent', followChildren: false, expected: INDENTED_ALONE },
  'demote':                  { type: 'demote', followChildren: false, expected: INDENTED_ALONE },
  'indent with descendants': { type: 'indent', followChildren: true, expected: INDENTED_WITH_CHILDREN },
};

export async function testOutdent(t, { type, followChildren, expected }) {
  assert.strictEqual(await t.operate(type, { tab: t.id('B'), followChildren }), true);
  await t.assertTree(expected);
}
testOutdent.params = {
  'outdent with descendants': { type:           'outdent', followChildren: true, expected:       `
    A
      D
    B
      C
    E
      F
    G
  ` },
  'promote with descendants': { type:           'promote', followChildren: true, expected:       `
    A
      D
    B
      C
    E
      F
    G
  ` },
  'outdent alone': {
    type:           'outdent',
    followChildren: false,
    expected:       ['A', 'A => C', 'A => D', 'B', 'E', 'E => F', 'G'] },
};

export async function testAttach(t) {
  assert.strictEqual(await t.operate('attach', { parent: t.id('G'), child: t.id('B') }), true);
  await t.assertTree(`
    A
      D
    E
      F
    G
      B
        C
  `);
}

export async function testAttachWithPosition(t, { position, reference, expected }) {
  await t.operate('attach', { parent: t.id('A'), child: t.id('G'), [position]: t.id(reference) });
  await t.assertTree(expected);
}
const ATTACHED_BETWEEN = `
  A
    B
      C
    G
    D
  E
    F
`;
testAttachWithPosition.params = {
  insertBefore: { position: 'insertBefore', reference: 'D', expected: ATTACHED_BETWEEN },
  insertAfter:  { position: 'insertAfter', reference: 'C', expected: ATTACHED_BETWEEN },
};

export async function testAttachWithAliases(t) {
  await t.activate('G');
  assert.strictEqual(await t.operate('attach', { parent: t.id('E'), child: 'current' }), true);
  assert.strictEqual((await t.tab('G')).parentId, t.id('E'));
}

export async function testAttachWithPositionAliases(t, { position, active }) {
  await t.activate(active);
  await t.operate('attach', { parent: t.id('A'), child: t.id('G'), [position]: 'current' });
  await t.assertTree(ATTACHED_BETWEEN);
}
testAttachWithPositionAliases.params = {
  insertBefore: { position: 'insertBefore', active: 'D' },
  insertAfter:  { position: 'insertAfter', active: 'C' },
};

export async function testDetach(t) {
  assert.strictEqual(await t.operate('detach', { tab: t.id('B') }), true);
  assert.strictEqual((await t.tab('B')).parentId, null);
  assert.strictEqual((await t.tab('C')).parentId, t.id('B'));
}

export async function testDetachWithAlias(t) {
  await t.activate('B');
  assert.strictEqual(await t.operate('detach', { tab: 'current' }), true);
  assert.strictEqual((await t.tab('B')).parentId, null);
}

const isSubtreeCollapsed = async (t, name) => (await t.tab(name)).states.split(' ').includes('subtree-collapsed');
const collapsedStates = async t => [await isSubtreeCollapsed(t, 'A'), await isSubtreeCollapsed(t, 'B')];

export async function testCollapseAndExpandTree(t) {
  assert.strictEqual(await t.operate('collapse-tree', { tab: t.id('A') }), true);
  assert.deepStrictEqual(await collapsedStates(t), [true, false]);
  assert.strictEqual(await t.operate('collapse-tree', { tab: t.id('A') }), true, 'already collapsed');
  assert.strictEqual(await t.operate('collapse-tree', { tab: t.id('G') }), true, 'no child');
  assert.strictEqual(await t.operate('expand-tree', { tab: t.id('A') }), true);
  assert.deepStrictEqual(await collapsedStates(t), [false, false]);
  assert.strictEqual(await t.operate('expand-tree', { tab: t.id('A') }), true, 'already expanded');
  assert.strictEqual(await t.operate('expand-tree', { tab: t.id('G') }), true, 'no child');
}

export async function testCollapseAndExpandTreeRecursively(t) {
  await t.operate('collapse-tree', { tab: t.id('A'), recursively: true });
  assert.deepStrictEqual(await collapsedStates(t), [true, true]);
  await t.operate('expand-tree', { tab: t.id('A'), recursively: true });
  assert.deepStrictEqual(await collapsedStates(t), [false, false]);
}

export async function testToggleTreeCollapsed(t) {
  assert.strictEqual(await t.operate('toggle-tree-collapsed', { tab: t.id('A') }), true);
  assert.strictEqual(await isSubtreeCollapsed(t, 'A'), true);
  await t.operate('toggle-tree-collapsed', { tab: t.id('A') });
  assert.strictEqual(await isSubtreeCollapsed(t, 'A'), false);
  assert.strictEqual(await t.operate('toggle-tree-collapsed', { tab: t.id('G') }), true);
}

export async function testGetTreeStructure(t) {
  const structure = await t.request('get-tree-structure', { tabs: '*', window: t.windowId });
  // the first item is the initial tab of the window
  assert.deepStrictEqual(structure.map(item => item.parent), [-1, -1, 0, 1, 0, -1, 0, -1]);
  assert.deepStrictEqual(structure.map(item => typeof item.collapsed), structure.map(() => 'boolean'));
  assert.deepStrictEqual(structure.map(item => typeof item.id), structure.map(() => 'string'));
}

export async function testGetTreeStructureOfSomeTabs(t) {
  const structure = await t.request('get-tree-structure', { tabs: ['E', 'F', 'G'].map(name => t.id(name)) });
  assert.deepStrictEqual(structure.map(item => item.parent), [-1, 0, -1]);
}

export async function testSetTreeStructure(t, { structure }) {
  const tabs = ['E', 'F', 'G'].map(name => t.id(name));
  assert.strictEqual(await t.operate('set-tree-structure', { tabs, structure }), true);
  await t.assertTree(`
    E
      F
      G
  `);
}
testSetTreeStructure.params = {
  'array of integers': { structure: [-1, 0, 0] },
  'array of objects':  { structure: [{ parent: -1 }, { parent: 0 }, { parent: 0 }] },
};

export async function testSetTreeStructureToAnotherWindow(t) {
  const structure = await t.request('get-tree-structure', { tabs: '*', window: t.windowId });
  const windowId = await t.openWindow();
  for (let i = 1; i < structure.length; i++) {
    await t.api('tabs.create', { windowId, url: `about:blank?${i}`, active: false });
  }
  await t.settle();
  await t.operate('set-tree-structure', { tabs: '*', window: windowId, structure });
  const copied = await t.request('get-tree-structure', { tabs: '*', window: windowId });
  assert.deepStrictEqual(copied.map(item => item.parent), structure.map(item => item.parent));
}

// Children of a pinned tab are grouped under a group tab, and it is "bundled"
// with the pinned tab: activating the pinned tab also expands the group.
export async function testTryExpandTreeFromBundledParent(t, { cancel }) {
  const type = 'try-expand-tree-from-focused-bundled-parent';
  await t.configure({
    autoGroupNewTabsFromPinned:        true,
    autoCollapseExpandSubtreeOnSelect: true,
  });
  await t.openTabs(`
    P pinned
  `);
  await t.openAll([
    ['Q', { openerTabId: t.id('P'), active: false }],
    ['R', { openerTabId: t.id('P'), active: false }],
  ], { parallel: true });
  const findGroup = async () => {
    const tabs = await t.tabs();
    return tabs.find(tab => tab.id == t.id('Q'))?.parentId;
  };
  const groupId = await t.waitFor(findGroup, id => !!id, 5000);
  assert(groupId, 'the children must be grouped');
  t.ids.set('G', groupId);
  await t.settle({ quiet: 1000 });
  await t.collapse('G');
  await t.register({ listeningTypes: [type] });
  await t.reply({ [type]: cancel });
  await t.clearNotifications();

  await t.activate('P');
  const message = await t.waitNotification(type);
  assert.strictEqual(message.tab.id, groupId);
  await t.settle({ quiet: 1000 });
  const collapsed = async () => (await t.request('get-tree', { tab: groupId })).states.includes('subtree-collapsed');
  assert.strictEqual(await collapsed(), cancel);
}
testTryExpandTreeFromBundledParent.params = {
  'allowed':  { cancel: false },
  'canceled': { cancel: true },
};
