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
export async function testDuplicateSelectedTabs(t, { selected, expected, behavior, collapsed }) {
  if (behavior)
    await t.configure({ autoAttachOnDuplicated: t.k[behavior] });
  await t.openTabs(`
    P pinned
    Q pinned
    S pinned
    A
      B
    C
  `, { verify: false, urls: Object.fromEntries(NAMES.map(name => [name, `${t.origin}/?${name}`])) });
  if (collapsed)
    await t.collapse('A');

  await t.api('tabs.update', t.id(selected[0]), { active: true });
  for (const name of selected.slice(1))
    await t.api('tabs.update', t.id(name), { highlighted: true, active: false });
  await t.settle();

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
  'a pinned tab followed by pinned ones': { selected: ['P'],           expected: "P* Q* S* P' A B<A C" },
  'pinned tabs followed by a pinned one': { selected: ['P', 'Q'],      expected: "P* Q* S* P' Q' A B<A C" },
  'the last pinned tab':                  { selected: ['P', 'S'],      expected: "P* Q* S* P' S' A B<A C" },
  'a pinned tab and a parent':            { selected: ['P', 'A'],      expected: "P* Q* S* A B<A P' A' C" },
  'the last pinned tab and a parent':     { selected: ['S', 'A'],      expected: "P* Q* S* A B<A S' A' C" },
  'a pinned tab and a root':              { selected: ['P', 'C'],      expected: "P* Q* S* A B<A C P' C'" },
  'a parent':                             { selected: ['A'],           expected: "P* Q* S* A B<A A' C" },
  'a parent and a root':                  { selected: ['A', 'C'],      expected: "P* Q* S* A B<A C A' C'" },
  // copies are siblings of the last selected tab, a child
  'a tree':                               { selected: ['A', 'B'],      expected: "P* Q* S* A B<A A'<A B'<A C" },
  'a child and a root':                   { selected: ['B', 'C'],      expected: "P* Q* S* A B<A C B' C'" },
  'a collapsed parent':                   { selected: ['S', 'A'],      expected: "P* Q* S* A B<A S' A' C", collapsed: true },
  'a parent as children':                 { selected: ['S', 'A'],      expected: "P* Q* S* A B<A S' A' C", behavior: 'kNEWTAB_OPEN_AS_CHILD' },
  'a single parent as a child':           { selected: ['A'],           expected: "P* Q* S* A B<A A'<A C", behavior: 'kNEWTAB_OPEN_AS_CHILD' },
  'a single parent as a sibling':         { selected: ['A'],           expected: "P* Q* S* A B<A C A'", behavior: 'kNEWTAB_OPEN_AS_SIBLING' },
  'a single parent without tree control': { selected: ['A'],           expected: "P* Q* S* A B<A A' C", behavior: 'kNEWTAB_DO_NOTHING' },
  'a parent as orphans':                  { selected: ['S', 'A'],      expected: "P* Q* S* A B<A C S' A'", behavior: 'kNEWTAB_OPEN_AS_ORPHAN' },
};
