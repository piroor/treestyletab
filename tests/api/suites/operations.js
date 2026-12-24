/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// move, focus, duplicate, and other operations of tabs
import assert from 'assert';
import { TREE, nameFirstTab } from '../helpers.js';

// Z (the initial tab), A > (B > C), D, E > F, G
export async function setup(t) {
  await t.openTabs(TREE);
  await nameFirstTab(t);
}

export async function testMove(t, { type, tab, followChildren, reference, expected }) {
  await t.operate(type, {
    tab: t.id(tab),
    followChildren,
    ...(reference ? { referenceTabId: t.id(reference) } : {}),
  });
  await t.assertTree(expected);
}
testMove.params = {
  // E joins the tree which it is moved into
  'move-up with descendants': { type:           'move-up', tab:            'E', followChildren: true, expected:       `
    A
      B
        C
      E
        F
      D
    G
  ` },
  'move-down with descendants': { type:           'move-down', tab:            'E', followChildren: true, expected:       `
    A
      B
        C
      D
    G
    E
      F
  ` },
  'move-before with descendants': { type:           'move-before', tab:            'E', followChildren: true, reference:      'A', expected:       `
    E
      F
    A
      B
        C
      D
    G
  ` },
  'move-after with descendants': { type:           'move-after', tab:            'E', followChildren: true, reference:      'G', expected:       `
    A
      B
        C
      D
    G
    E
      F
  ` },
  'move-up alone':     { type: 'move-up', tab: 'G', followChildren: false, expected: ['Z', 'A', 'A => B', 'A => B => C', 'A => D', 'E', 'E => G', 'E => F'] },
  'move-before alone': { type: 'move-before', tab: 'G', followChildren: false, reference: 'A', expected: ['G', 'A', 'A => B', 'A => B => C', 'A => D', 'E', 'E => F'] },
};

export async function testMoveToStart(t, { params, expected }) {
  const ids = Object.fromEntries(Object.entries(params).map(([key, value]) =>
    [key, Array.isArray(value) ? value.map(name => t.id(name)) : t.id(value)]));
  await t.operate('move-to-start', ids);
  assert.deepStrictEqual(t.names(await t.tabs()).slice(0, expected.length), expected);
}
testMoveToStart.params = {
  tab:    { params: { tab: 'E' }, expected: ['E'] },
  tabId:  { params: { tabId: 'E' }, expected: ['E'] },
  tabs:   { params: { tabs: ['E', 'F'] }, expected: ['E', 'F'] },
  tabIds: { params: { tabIds: ['E', 'F'] }, expected: ['E', 'F'] },
};

export async function testMoveToEnd(t, { params, expected }) {
  const ids = Object.fromEntries(Object.entries(params).map(([key, value]) =>
    [key, Array.isArray(value) ? value.map(name => t.id(name)) : t.id(value)]));
  await t.operate('move-to-end', ids);
  assert.deepStrictEqual(t.names(await t.tabs()).slice(-expected.length), expected);
}
testMoveToEnd.params = testMoveToStart.params;

export async function testFocus(t) {
  await t.activate('B');
  assert.strictEqual(await t.operate('focus', { tab: 'nextSibling' }), true);
  await t.assertActive('D');
  await t.operate('focus', { tab: 'previousSibling' });
  await t.assertActive('B');
  await t.operate('focus', { tab: t.id('G') });
  await t.assertActive('G');
}

export async function testFocusCollapsedTab(t, { silently }) {
  await t.activate('G');
  await t.operate('collapse-tree', { tab: t.id('B') });
  await t.operate('focus', { tab: t.id('B'), silently });
  await t.settle({ quiet: 500 });
  await t.assertActive('B');
  assert.strictEqual((await t.tab('B')).states.split(' ').includes('subtree-collapsed'), silently);
}
testFocusCollapsedTab.configs = { autoCollapseExpandSubtreeOnSelect: true };
testFocusCollapsedTab.params = {
  'silently':     { silently: true },
  'not silently': { silently: false },
};

export async function testDuplicate(t, { as, expected }) {
  await t.activate('A');
  await t.newTabs(['X'], () => t.request('duplicate', { tab: t.id('E'), ...(as ? { as } : {}) }));
  await t.assertTree(expected);
}
const DUPLICATED_AS_SIBLING = `
  E
    F
  X
  G
`;
testDuplicate.params = {
  // a sibling of a root tab is placed at the end of the tab bar
  'sibling': { as:       'sibling', expected: `
    E
      F
    G
    X
  ` },
  'nextSibling': { as: 'nextSibling', expected: DUPLICATED_AS_SIBLING },
  'first-child': { as:       'first-child', expected: `
    E
      X
      F
    G
  ` },
  'last-child': { as:       'last-child', expected: `
    E
      F
      X
    G
  ` },
  'orphan': { as:       'orphan', expected: `
    E
      F
    G
    X
  ` },
};

export async function testDuplicateChildAsSibling(t) {
  await t.newTabs(['X'], () => t.request('duplicate', { tab: t.id('F'), as: 'sibling' }));
  await t.assertTree(`
    E
      F
      X
    G
  `);
}

export async function testDuplicateAsChild(t) {
  await t.newTabs(['X'], () => t.request('duplicate', { tab: t.id('E'), as: 'child' }));
  assert.strictEqual((await t.tab('X')).parentId, t.id('E'));
}

export async function testOpenInNewWindow(t) {
  const windowId = await t.operate('open-in-new-window', { tab: t.id('G') });
  t.windows.push(windowId);
  assert.notStrictEqual(windowId, t.windowId);
  // the blank tab of the new window may be left, so it is ignored
  const tabs = await t.waitFor(() => t.tabs(windowId), tabs => tabs.some(tab => tab.id == t.id('G')));
  assert(t.names(tabs).includes('G'));
  assert(!(await t.tabs()).some(tab => tab.id == t.id('G')));
}

export async function testReopenInContainer(t) {
  const containerId = 'firefox-container-1';
  let result;
  await t.newTabs(['X'], async () => {
    result = await t.request('reopen-in-container', { tabs: [t.id('G')], containerId });
  });
  assert.deepStrictEqual(result.map(item => item.id), [t.id('X')]);
  assert.strictEqual((await t.tab('X')).cookieStoreId, containerId);
}

export async function testGroupTabs(t, { params, query }) {
  const item = await t.operate('group-tabs', { tabs: ['E', 'G'].map(name => t.id(name)), ...params });
  t.ids.set('X', item.id);
  assert.strictEqual((await t.tab('E')).parentId, item.id);
  assert.strictEqual((await t.tab('G')).parentId, item.id);
  const url = new URL((await t.api('tabs.get', item.id)).url);
  assert.strictEqual(url.pathname.endsWith('/group-tab.html'), true, url.href);
  assert.deepStrictEqual(
    Object.fromEntries(['title', 'temporary', 'temporaryAggressive'].map(key => [key, url.searchParams.get(key)])),
    query
  );
}
testGroupTabs.params = {
  'title': {
    params: { title: 'New Group', temporary: false, temporaryAggressive: false },
    query:  { title: 'New Group', temporary: null, temporaryAggressive: null },
  },
  'temporary': {
    params: { title: 'G', temporary: true },
    query:  { title: 'G', temporary: 'true', temporaryAggressive: null },
  },
  'temporaryAggressive': {
    params: { title: 'G', temporaryAggressive: true },
    query:  { title: 'G', temporary: null, temporaryAggressive: 'true' },
  },
};

export async function testRemoveTabKeepingChildren(t, { method, sibling, expected }) {
  await t.openWindow();
  t.windowId = t.windows[t.windows.length - 1];
  const tree = `
    P
      Q
        R
          S
        T
  `;
  await t.openTabs(sibling ? `${tree.trimEnd()}\n      U\n` : tree);
  assert.strictEqual(await t.operate('remove-tab-keeping-children', { tab: t.id('Q'), method }), true);
  await t.assertClosed(['Q']);
  await t.assertTree(expected);
}
testRemoveTabKeepingChildren.params = {
  'promote-all': { method:   'promote-all', expected: `
    P
      R
        S
      T
  ` },
  'promote-first': { method:   'promote-first', sibling:  true, expected: `
    P
      R
        S
        T
  ` },
  // "promote-all" is used for a tab with a parent, regardless of its siblings
  'promote-intelligently with a sibling': { method:   'promote-intelligently', sibling:  true, expected: `
    P
      R
        S
      T
      U
  ` },
  'promote-intelligently without sibling': { method:   'promote-intelligently', expected: `
    P
      R
        S
      T
  ` },
  'detach-all': { method: 'detach-all', expected: ['P', 'R', 'R => S', 'T'] },
};

export async function testRemoveTabsKeepingChildren(t) {
  await t.operate('remove-tab-keeping-children', { tabs: [t.id('B'), t.id('E')] });
  await t.assertClosed(['B', 'E']);
  await t.assertTree(`
    A
      C
      D
    F
    G
  `);
}

const hasState = async (t, name, state) => (await t.tab(name)).states.split(' ').includes(state);

export async function testAddAndRemoveTabState(t, { state }) {
  const states = [state].flat();
  const tabs = [t.id('E'), t.id('G')];
  await t.operate('add-tab-state', { tabs, state });
  for (const name of ['E', 'G']) {
    for (const state of states) {
      assert.strictEqual(await hasState(t, name, state), true, `${state} of ${name}`);
    }
  }
  const item = await t.request('get-tree', { tab: t.id('E') });
  assert.strictEqual(item.states.includes(states[0]), false, 'custom states must not be exposed');
  await t.operate('remove-tab-state', { tabs, state });
  for (const state of states) {
    assert.strictEqual(await hasState(t, 'E', state), false);
  }
}
testAddAndRemoveTabState.params = {
  'a state':         { state: 'test-state' },
  'array of states': { state: ['test-state', 'test-another-state'] },
};

export async function testAddAndRemoveTabStateWithStatesAlias(t, { states }) {
  const expectedStates = [states].flat();
  const tabs = [t.id('E'), t.id('G')];
  await t.operate('add-tab-state', { tabs, states });
  for (const name of ['E', 'G']) {
    for (const state of expectedStates) {
      assert.strictEqual(await hasState(t, name, state), true, `${state} of ${name} must be added`);
    }
  }
  await t.operate('remove-tab-state', { tabs, states });
  for (const name of ['E', 'G']) {
    for (const state of expectedStates) {
      assert.strictEqual(await hasState(t, name, state), false, `${state} of ${name} must be removed`);
    }
  }
}
testAddAndRemoveTabStateWithStatesAlias.params = {
  'a state':         { states: 'test-state' },
  'array of states': { states: ['test-state', 'test-another-state'] },
};

export async function testChangeTabStateFilteredByStates(t) {
  const tabs = [t.id('E'), t.id('G')];
  await t.operate('add-tab-state', { tabs: [t.id('E')], state: 'test-filter' });

  await t.operate('add-tab-state', { tabs, state: 'test-state', states: ['test-filter'] });
  assert.deepStrictEqual([await hasState(t, 'E', 'test-state'), await hasState(t, 'G', 'test-state')], [true, false],
                         'only tabs with the state given as "states" must be changed');

  await t.operate('add-tab-state', { tabs: [t.id('G')], state: 'test-state' });
  await t.operate('remove-tab-state', { tabs, state: 'test-state', states: ['test-filter'] });
  assert.deepStrictEqual([await hasState(t, 'E', 'test-state'), await hasState(t, 'G', 'test-state')], [false, true],
                         'only tabs with the state given as "states" must be changed');
}

export async function testStickTab(t) {
  assert.strictEqual(await t.operate('stick-tab', { tab: t.id('E') }), true);
  assert.strictEqual(await hasState(t, 'E', 'sticky'), true);
  assert.strictEqual(await t.operate('unstick-tab', { tab: t.id('E') }), true);
  assert.strictEqual(await hasState(t, 'E', 'sticky'), false);
}


export async function testToggleStickyState(t) {
  await t.operate('stick-tab', { tab: t.id('G') });
  const tabs = [t.id('E'), t.id('G')];
  assert.strictEqual(await t.operate('toggle-sticky-state', { tabs }), true);
  assert.deepStrictEqual([await hasState(t, 'E', 'sticky'), await hasState(t, 'G', 'sticky')], [true, true],
                         'the state of the first tab decides the new state');
  await t.operate('toggle-sticky-state', { tabs });
  assert.deepStrictEqual([await hasState(t, 'E', 'sticky'), await hasState(t, 'G', 'sticky')], [false, false]);
}


export async function testAutoStickyStates(t) {
  // E must be scrolled out to be stuck
  for (let i = 0; i < 40; i++) {
    await t.api('tabs.create', { windowId: t.windowId, url: `about:blank?${i}`, active: false });
  }
  await t.openSidebar();
  const isStuck = () => t.dom(`.sticky-tabs-container ${t.tabSelector('E')}`).then(found => !!found);
  await t.request('register-auto-sticky-states', { state: 'test-state' });
  await t.operate('add-tab-state', { tabs: [t.id('E')], state: 'test-state' });
  await t.operate('scroll', { window: t.windowId, position: 100000 });
  assert.strictEqual(await t.waitFor(isStuck, stuck => stuck), true, 'must be stuck');

  await t.request('unregister-auto-sticky-states', { state: 'test-state' });
  assert.strictEqual(await t.waitFor(isStuck, stuck => !stuck), false, 'must be unstuck');
}

export async function testTooltipText(t, { force }) {
  await t.openSidebar();
  const tooltip = async () => {
    await t.dom(`${t.tabSelector('E')} tab-item-substance`, { events: [{ type: 'mouseover' }] });
    await t.sleep(200);
    return (await t.dom(t.tabSelector('E'))).title;
  };
  assert.strictEqual(await t.operate('set-tooltip-text', { tab: t.id('E'), text: 'custom tooltip', force }), true);
  assert.strictEqual(await t.waitFor(tooltip, title => title == 'custom tooltip'), 'custom tooltip');
  assert.strictEqual(await t.operate('clear-tooltip-text', { tab: t.id('E') }), true);
  assert.notStrictEqual(await t.waitFor(tooltip, title => title != 'custom tooltip'), 'custom tooltip');
}
testTooltipText.configs = { tabPreviewTooltip: false };
testTooltipText.params = {
  'force':     { force: true },
  'not force': { force: false },
};

export async function testGrantToRemoveTabs(t) {
  assert.strictEqual(await t.operate('grant-to-remove-tabs', { tabs: [t.id('E'), t.id('F')] }), true);
  const granted = await t.command('getConfig', { key: 'grantedRemovingTabIds' });
  assert.deepStrictEqual(t.names(granted), ['E', 'F']);
}

// Some members of a tree given without others: each of them is a child of its
// nearest given ancestor.
export async function testGetStructureOfPartialTree(t) {
  const structure = await t.request('get-tree-structure', { tabs: ['A', 'C', 'D'].map(name => t.id(name)) });
  assert.deepStrictEqual(structure.map(item => item.parent), [-1, 0, 0]);
}

// Tabs are placed in the given order, so a relation which would put a child
// before its parent is dropped. The others are kept.
export async function testMoveMembersOfTreeInReversedOrder(t, { type, tabs, expected }) {
  await t.operate(type, { tabs: tabs.map(name => t.id(name)) });
  const result = (await t.tabs()).map(tab => tab.parentId ? `${t.nameOf(tab.id)}<${t.nameOf(tab.parentId)}` : t.nameOf(tab.id));
  assert.deepStrictEqual(type == 'move-to-start' ? result.slice(0, expected.length) : result.slice(-expected.length), expected);
}
testMoveMembersOfTreeInReversedOrder.params = Object.fromEntries(['move-to-start', 'move-to-end'].flatMap(type => [
  [`${type}: a child and its parent`, { type, tabs: ['D', 'A'], expected: ['D', 'A'] }],
  [`${type}: a grandchild and its grandparent`, { type, tabs: ['C', 'A'], expected: ['C', 'A'] }],
  [`${type}: a whole tree in reversed order`, { type, tabs: ['D', 'C', 'B', 'A'], expected: ['D', 'C', 'B', 'A'] }],
  [`${type}: a whole tree with a child before its parent`, { type, tabs: ['A', 'D', 'C', 'B'], expected: ['A', 'D<A', 'C', 'B'] }],
  [`${type}: a child separated from its parent by another tab`, { type, tabs: ['A', 'B', 'D', 'C'], expected: ['A', 'B<A', 'D<A', 'C'] }],
]));

// A failure to open a tab is returned as an error, and the next tab of the
// addon is placed as usual.
export async function testCreateFailure(t) {
  await t.openTabs(`
    A
    B
  `);
  await assert.rejects(t.operate('create', { params: { url: 'data:text/html,illegal', windowId: t.windowId } }));
  await assert.rejects(t.operate('create', { params: { cookieStoreId: 'firefox-container-9999', windowId: t.windowId } }));
  assert.deepStrictEqual(await t.command('openCounters', { windowId: t.windowId }), [0, 0, 0, 0, 0]);
  await t.open('N', { openerTabId: t.id('A'), url: 'about:blank?N', active: false });
  await t.settle();
  await t.assertTree(`
    A
      N
    B
  `);
}
