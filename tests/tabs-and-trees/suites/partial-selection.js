/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Operations on some members of a tree. A tab becomes a child of its nearest
// ancestor included in the operated tabs, or a root tab without such one.
import assert from 'assert';
import { setup as openSidebar } from './sidebar.js';

export const windowParams = { width: 800, height: 600 };

const substance = (t, name) => `#tab-${t.id(name)} tab-item-substance`;

const TREES = {
  branched: `
    A
      B
        C
      D
    X
  `,
  chain: `
    A
      B
        C
          D
    X
  `,
};
const NAMES = ['A', 'B', 'C', 'D', 'X', 'Y'];

export async function setup(t) {
  await openSidebar(t);
  await t.configure({
    autoCollapseExpandSubtreeOnAttach: false,
    warnOnCloseTabs:                   false,
  });
}

async function openTree(t, tree, selected) {
  await t.openTabs(TREES[tree]);
  await t.expand('*');
  // the active tab is always selected
  await t.activate(selected[0]);
  for (const name of selected.slice(1)) {
    await t.api('tabs.update', t.id(name), { highlighted: true, active: false });
  }
  await t.sleep(500);
}

// Tabs in a window written like "A C<A D<A@ B": "<" is followed by the parent,
// "@" means a member of a tab group, and copies have "'". "G" is a group tab.
async function describe(t, windowId) {
  const tabs = await t.tabs(windowId);
  const originalIds = new Set(t.ids.values());
  const nameOf = id => {
    const tab = tabs.find(tab => tab.id == id);
    if (!tab)
      return '?';
    if (tab.url.includes('group-tab.html'))
      return 'G';
    const name = tab.url.split('?')[1];
    if (!NAMES.includes(name))
      return null;
    return originalIds.has(id) ? name : `${name}'`;
  };
  return tabs.filter(tab => !!nameOf(tab.id))
    .map(tab => `${nameOf(tab.id)}${tab.parentId ? `<${nameOf(tab.parentId)}` : ''}${tab.groupId == -1 ? '' : '@'}`)
    .join(' ');
}

async function assertDescriptions(t, windowIds, expected) {
  const get = async () => {
    const result = [];
    for (const windowId of windowIds) {
      result.push(await describe(t, windowId));
    }
    return result;
  };
  assert.deepStrictEqual(await t.waitFor(get, result => String(result) == String(expected), 8000), expected);
}

async function drop(t, params) {
  await t.command('sidebarDragAndDrop', { windowId: t.windowId, ...params });
  await t.sleep(500);
  await t.settle();
}

const OPERATIONS = {
  async 'dropped on the root'(t, selected) {
    await drop(t, { from: substance(t, selected[0]), to: substance(t, 'X'), at: 0.9 });
    return [t.windowId];
  },
  async 'dropped on another tab'(t, selected) {
    await drop(t, { from: substance(t, selected[0]), to: substance(t, 'X') });
    return [t.windowId];
  },
  async 'copied by drag and drop'(t, selected) {
    await drop(t, { from: substance(t, selected[0]), to: substance(t, 'X'), at: 0.9, dropEffect: 'copy', init: { ctrlKey: true } });
    return [t.windowId];
  },
  async 'dropped on another window'(t, selected) {
    const source = t.windowId;
    const dragFrom = { windowId: source, selector: substance(t, selected[0]) };
    t.windowId = await t.openWindow({});
    await openSidebar(t);
    await t.openTabs('Y');
    await t.sleep(500);
    await drop(t, { to: substance(t, 'Y'), at: 0.9, dragFrom });
    return [t.windowId, source];
  },
  async 'moved to a new window'(t, selected) {
    const windowId = await t.command('openTabsInWindow', { tabIds: t.idsOf(selected) });
    t.windows.push(windowId);
    await t.settle();
    return [windowId, t.windowId];
  },
  async 'added to a new tab group'(t, selected) {
    await t.command('addTabsToGroup', { tabIds: t.idsOf(selected) });
    await t.settle({ quiet: 500 });
    return [t.windowId];
  },
  async 'grouped with a group tab'(t, selected) {
    await t.command('groupTabs', { tabIds: t.idsOf(selected) });
    await t.settle({ quiet: 500 });
    return [t.windowId];
  },
};

export async function testPartialSelection(t, { operation, tree, selected, expected }) {
  await openTree(t, tree, selected);
  const windowIds = await OPERATIONS[operation](t, selected);
  await assertDescriptions(t, windowIds, expected);
}

// Parents in the structure given to other addons, and in the data of drag and
// drop passed to other profiles.
export async function testStructureOfPartialSelection(t, { tree, selected, expected }) {
  await openTree(t, tree, selected);
  assert.deepStrictEqual(await t.command('structureOf', { tabIds: t.idsOf(selected) }), expected);
  const data = await t.command('sidebarDrag', { windowId: t.windowId, selector: substance(t, selected[0]) });
  const dragged = Object.values(data).map(value => {
    try {
      return JSON.parse(value).structure;
    }
    catch{
      return null;
    }
  }).find(structure => !!structure);
  assert.deepStrictEqual(dragged.map(item => item.parent), expected);
}

const SELECTIONS = {
  'A, C':          { tree: 'branched', selected: ['A', 'C'] },
  'A, C, D':       { tree: 'branched', selected: ['A', 'C', 'D'] },
  'B, D':          { tree: 'branched', selected: ['B', 'D'] },
  'A, D':          { tree: 'branched', selected: ['A', 'D'] },
  'all':           { tree: 'branched', selected: ['A', 'B', 'C', 'D'] },
  'A, D of chain': { tree: 'chain', selected: ['A', 'D'] },
};

// "B, D" has no member to be attached to another, as the control.
const cases = (operation, expected) => Object.fromEntries(Object.entries(expected)
  .map(([name, expected]) => [`${name}, ${operation}`, { ...SELECTIONS[name], operation, expected }]));
testPartialSelection.params = {
  ...cases('dropped on the root', {
    'A, C, D': ['B X A C<A D<A'],
    'B, D':    ['A C<A X B D'],
    'A, D':    ['B C<B X A D<A'],
  }),
  ...cases('dropped on another tab', {
    'A, C':    ['B D<B X A<X C<A'],
    'A, C, D': ['B X A<X C<A D<A'],
    'B, D':    ['A C<A X B<X D<X'],
    'all':     ['X A<X B<A C<B D<A'],
  }),
  ...cases('copied by drag and drop', {
    'A, C, D':       ["A B<A C<B D<A X A' C'<A' D'<A'"],
    'B, D':          ["A B<A C<B D<A X B' D'"],
    'A, D of chain': ["A B<A C<B D<C X A' D'<A'"],
  }),
  ...cases('dropped on another window', {
    'A, C, D':       ['Y A C<A D<A', 'B X'],
    'B, D':          ['Y B D', 'A C<A X'],
    'A, D of chain': ['Y A D<A', 'B C<B X'],
  }),
  ...cases('moved to a new window', {
    'A, C, D': ['A C<A D<A', 'B X'],
    'B, D':    ['B D', 'A C<A X'],
  }),
  ...cases('added to a new tab group', {
    'A, C, D': ['A@ C<A@ D<A@ B X'],
    'B, D':    ['B@ D@ A C<A X'],
  }),
  ...cases('grouped with a group tab', {
    'A, C':    ['G A<G C<A B D<B X'],
    'A, C, D': ['G A<G C<A D<A B X'],
    'B, D':    ['A G<A B<G D<G C<A X'],
  }),
};

testStructureOfPartialSelection.params = Object.fromEntries(Object.entries({
  'A, C':          [-1, 0],
  'A, C, D':       [-1, 0, 0],
  'B, D':          [-1, -1],
  'A, D':          [-1, 0],
  'all':           [-1, 0, 1, 0],
  'A, D of chain': [-1, 0],
}).map(([name, expected]) => [name, { ...SELECTIONS[name], expected }]));

// Closed tabs to be restored keep their own parent which is left, instead of
// becoming children of a farther ancestor closed together with them. -2 means
// "keep the parent".
export async function testStructureOfClosedPartOfTree(t) {
  await openTree(t, 'branched', ['A', 'C']);
  assert.deepStrictEqual(await t.command('structureOf', { tabIds: t.idsOf(['A', 'C']), keepParentOfRootTabs: true }),
                         [-2, -2]);
}

// Tabs left by moving some members of a collapsed tree must not stay hidden
// without the collapsed parent, and the active tab is kept.
export async function testMovePartOfCollapsedTree(t, { active }) {
  await t.openTabs(TREES.branched);
  await t.activate(active);
  await t.collapse('A');
  await t.sleep(500);
  await t.command('moveToEnd', { tabIds: t.idsOf(['A', 'B']) });
  await t.sleep(1000);
  await t.settle();
  assert.strictEqual((await t.tabs()).find(tab => tab.active).id, t.id(active));
  const hidden = [];
  for (const name of ['A', 'B', 'C', 'D', 'X']) {
    const tab = await t.tab(name);
    if (/(^| )collapsed( |$)/.test(tab.states))
      hidden.push(name);
  }
  assert.deepStrictEqual(hidden, ['B']); // under the collapsed A
}
testMovePartOfCollapsedTree.params = {
  'with the active tab moved': { active: 'A' },
  'with the active tab left':  { active: 'X' },
};
