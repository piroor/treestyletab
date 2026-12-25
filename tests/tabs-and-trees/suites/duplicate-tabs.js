/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of positions of copies of multiselected tabs.
import assert from 'assert';

const NAMES = ['P', 'Q', 'S', 'A', 'B', 'C'];

// Tabs are listed in the order of the tab bar: "*" is a pinned tab, "'" is a
// copy, and "<A" is a child of "A".
export async function testDuplicateSelectedTabs(t, { selected, expected, behavior, insertAt, collapsed, deep, delayed }) {
  if (behavior)
    await t.configure({ autoAttachOnDuplicated: t.k[behavior] });
  if (insertAt)
    await t.configure({ insertNewChildAt: t.k[insertAt] });
  await t.openTabs(`
    P pinned
    Q pinned
    S pinned
    A
      B
    ${deep ? '    ' : ''}C
  `, { verify: false, urls: Object.fromEntries(NAMES.map(name => [name, `${t.origin}/?${name}`])) });
  if (collapsed)
    await t.collapse('A');

  await t.api('tabs.update', t.id(selected[0]), { active: true });
  for (const name of selected.slice(1))
    await t.api('tabs.update', t.id(name), { highlighted: true, active: false });
  await t.settle();

  if (delayed)
    await t.command('delayInformationOfNewTabs');
  await t.send({ type: t.k.kCONTEXT_MENU_CLICK, info: { menuItemId: 'context_duplicateTab' } }, { sanitizedTab: t.id(selected[0]) });
  const tabsCount = NAMES.length + selected.length;
  const tabs = await t.waitFor(
    async () => (await t.tabs()).filter(tab => tab.url.includes('?')),
    tabs => tabs.length == tabsCount
  );
  assert.strictEqual(tabs.length, tabsCount, 'all selected tabs must be duplicated');
  await t.settle({ quiet: 1000 });

  const originalIds = new Set(NAMES.map(name => t.id(name)));
  const settled = (await t.tabs()).filter(tab => tab.url.includes('?'));
  const nameOf = tab => `${tab.url.split('?')[1]}${originalIds.has(tab.id) ? '' : "'"}`;
  const nameById = new Map(settled.map(tab => [tab.id, nameOf(tab)]));
  assert.strictEqual(
    settled.map(tab => `${nameOf(tab)}${tab.pinned ? '*' : ''}${nameById.has(tab.parentId) ? `<${nameById.get(tab.parentId)}` : ''}`).join(' '),
    expected
  );
}
testDuplicateSelectedTabs.params = {
  // Copies of pinned tabs are unpinned ones, like of Firefox itself.
  'a pinned tab followed by pinned ones':        { selected: ['P'],           expected: "P* Q* S* P' A B<A C" },
  'pinned tabs followed by a pinned one':        { selected: ['P', 'Q'],      expected: "P* Q* S* P' Q' A B<A C" },
  'the last pinned tab':                         { selected: ['P', 'S'],      expected: "P* Q* S* P' S' A B<A C" },
  'a pinned tab and a parent':                   { selected: ['P', 'A'],      expected: "P* Q* S* A B<A P' A' C" },
  'the last pinned tab and a parent':            { selected: ['S', 'A'],      expected: "P* Q* S* A B<A S' A' C" },
  'a pinned tab and a root':                     { selected: ['P', 'C'],      expected: "P* Q* S* A B<A C P' C'" },
  'a parent':                                    { selected: ['A'],           expected: "P* Q* S* A B<A A' C" },
  'a parent and a root':                         { selected: ['A', 'C'],      expected: "P* Q* S* A B<A C A' C'" },
  // copies keep relations of them, and only roots of them are placed based on the behavior
  'a tree':                                      { selected: ['A', 'B'],      expected: "P* Q* S* A B<A A' B'<A' C" },
  'a pinned tab and a tree':                     { selected: ['P', 'A', 'B'], expected: "P* Q* S* A B<A P' A' B'<A' C" },
  'a tree and a root':                           { selected: ['A', 'B', 'C'], expected: "P* Q* S* A B<A C A' B'<A' C'" },
  'a root and its grandchild':                   { selected: ['A', 'C'],      expected: "P* Q* S* A B<A C<B A' C'<A'", deep: true },
  'a subtree':                                   { selected: ['B', 'C'],      expected: "P* Q* S* A B<A C<B B'<A C'<B'", deep: true },
  'a tree as a child':                           { selected: ['A', 'B'],      expected: "P* Q* S* A B<A A'<A B'<A' C", behavior: 'kNEWTAB_OPEN_AS_CHILD' },
  'a tree as the first child':                   { selected: ['A', 'B'],      expected: "P* Q* S* A A'<A B'<A' B<A C", behavior: 'kNEWTAB_OPEN_AS_CHILD_TOP' },
  'roots as the first children':                 { selected: ['A', 'C'],      expected: "P* Q* S* A A'<A C'<A B<A C", behavior: 'kNEWTAB_OPEN_AS_CHILD_TOP' },
  'a tree as a sibling':                         { selected: ['A', 'B'],      expected: "P* Q* S* A B<A C A' B'<A'", behavior: 'kNEWTAB_OPEN_AS_SIBLING' },
  'a subtree as a sibling at the top':           { selected: ['B', 'C'],      expected: "P* Q* S* A B'<A C'<B' B<A C<B", deep: true, behavior: 'kNEWTAB_OPEN_AS_SIBLING', insertAt: 'kINSERT_TOP' },
  'a tree as a child at the top':                { selected: ['A', 'B'],      expected: "P* Q* S* A A'<A B'<A' B<A C", behavior: 'kNEWTAB_OPEN_AS_CHILD', insertAt: 'kINSERT_TOP' },
  'a tree as orphans':                           { selected: ['A', 'B'],      expected: "P* Q* S* A B<A C A' B'<A'", behavior: 'kNEWTAB_OPEN_AS_ORPHAN' },
  'a child and a root':                          { selected: ['B', 'C'],      expected: "P* Q* S* A B<A C B' C'" },
  'a collapsed parent':                          { selected: ['S', 'A'],      expected: "P* Q* S* A B<A S' A' C", collapsed: true },
  'a parent as children':                        { selected: ['S', 'A'],      expected: "P* Q* S* A B<A S' A' C", behavior: 'kNEWTAB_OPEN_AS_CHILD' },
  'a single parent as a child':                  { selected: ['A'],           expected: "P* Q* S* A B<A A'<A C", behavior: 'kNEWTAB_OPEN_AS_CHILD' },
  'a single parent as a sibling':                { selected: ['A'],           expected: "P* Q* S* A B<A C A'", behavior: 'kNEWTAB_OPEN_AS_SIBLING' },
  'a single parent without tree control':        { selected: ['A'],           expected: "P* Q* S* A B<A A' C", behavior: 'kNEWTAB_DO_NOTHING' },
  'a tree without tree control':                 { selected: ['A', 'B'],      expected: "P* Q* S* A B<A A' B'<A' C", behavior: 'kNEWTAB_DO_NOTHING' },
  // the information given by Firefox still has the opener cleared by TST
  'a tree with delayed information':             { selected: ['A', 'B'],      expected: "P* Q* S* A B<A A' B'<A' C", behavior: 'kNEWTAB_DO_NOTHING', delayed: true },
  'a tree as siblings with delayed information': { selected: ['A', 'B'], expected: "P* Q* S* A B<A C A' B'<A'", behavior: 'kNEWTAB_OPEN_AS_SIBLING', delayed: true },
  'a parent as orphans':                         { selected: ['S', 'A'],      expected: "P* Q* S* A B<A C S' A'", behavior: 'kNEWTAB_OPEN_AS_ORPHAN' },
};

// Other trees must not be collapsed by duplication of a tree.
export async function testKeepCollapsedStatesOnDuplicatingTree(t, { behavior }) {
  if (behavior)
    await t.configure({ autoAttachOnDuplicated: t.k[behavior] });
  const names = ['A', 'B', 'X', 'Y'];
  await t.openTabs(`
    A
      B
    X
      Y
  `, { urls: Object.fromEntries(names.map(name => [name, `${t.origin}/?${name}`])) });
  await t.api('tabs.update', t.id('A'), { active: true });
  await t.expand('X'); // it can be collapsed by activation of A
  await t.expand('A');
  await t.api('tabs.update', t.id('B'), { highlighted: true, active: false });
  await t.settle();

  const originalIds = new Set(t.idsOf(names));
  const collapsedStates = async () => Object.fromEntries((await t.tabs())
    .filter(tab => /\?[AX]$/.test(tab.url))
    .map(tab => [
      `${tab.url.split('?')[1]}${originalIds.has(tab.id) ? '' : "'"}`,
      tab.states.split(' ').includes('subtree-collapsed'),
    ]));
  assert.deepStrictEqual(await collapsedStates(), { A: false, X: false });

  await t.send({ type: t.k.kCONTEXT_MENU_CLICK, info: { menuItemId: 'context_duplicateTab' } }, { sanitizedTab: t.id('A') });
  await t.waitFor(async () => (await t.tabs()).filter(tab => tab.url.includes('?')).length, count => count == 6);
  await t.settle({ quiet: 1000 });

  assert.deepStrictEqual(await collapsedStates(), { A: false, "A'": false, X: false });
}
testKeepCollapsedStatesOnDuplicatingTree.params = {
  'next sibling': {},
  'sibling':      { behavior: 'kNEWTAB_OPEN_AS_SIBLING' },
  'orphan':       { behavior: 'kNEWTAB_OPEN_AS_ORPHAN' },
};

// A tab moved to another window is tracked again there, but it must not be
// placed next to its original tab like a newly duplicated one.
export async function testMoveDuplicatedTabToAnotherWindow(t, { original }) {
  // wait until Firefox copies the information to detect duplicated tabs
  await t.configure({ delayForDuplicatedTabDetection: 500 });
  const source = t.windowId;
  const destination = await t.openWindow({});
  t.windowId = destination;
  await t.openTabs(`
    A
    B
      C
  `);
  t.windowId = source;
  await t.openTabs(`
    X
      Y
    Z
  `);
  const existingIds = new Set((await t.tabs()).map(tab => tab.id));
  await t.api('tabs.duplicate', t.id(original));
  await t.settle({ quiet: 1000 });
  t.ids.set('copy', (await t.tabs()).find(tab => !existingIds.has(tab.id)).id);

  const index = (await t.tabs(destination)).findIndex(tab => tab.id == t.id('B'));
  await t.api('tabs.move', t.id('copy'), { windowId: destination, index });
  await t.settle({ quiet: 1000 });

  const nameById = new Map([...t.ids].map(([name, id]) => [id, name]));
  const describe = async windowId => (await t.tabs(windowId))
    .filter(tab => nameById.has(tab.id))
    .map(tab => `${nameById.get(tab.id)}${nameById.has(tab.parentId) ? `<${nameById.get(tab.parentId)}` : ''}`)
    .join(' ');
  assert.deepStrictEqual(
    { destination: await describe(destination), source: await describe(source) },
    { destination: 'A copy B C<B', source: 'X Y<X Z' }
  );
}
testMoveDuplicatedTabToAnotherWindow.params = {
  'a copy of a root':  { original: 'Z' },
  'a copy of a child': { original: 'Y' },
};
