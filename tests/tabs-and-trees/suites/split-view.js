/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Behaviors of split views. The left tab of a split view (the "main" tab)
// represents it in the tree, and the right one (the "sub" tab) is not a member of
// the tree.
import assert from 'assert';

export const configs = k => ({
  autoAttachOnAnyOtherTrigger:                            k.kNEWTAB_DO_NOTHING,
  autoCollapseExpandSubtreeOnAttach:                      false,
  autoCollapseExpandSubtreeOnSelect:                      false,
  autoCollapseExpandSubtreeOnSelectExceptActiveTabRemove: false,
});

const TREE = `
  A
    B
    C
  D
`;

export async function testSplitSiblings(t) {
  await t.openTabs(TREE);
  await t.split('B', 'C');
  await t.assertSplits(['B C']);
  await t.assertTree(`
    A
      B
    C
    D
  `, 'the sub tab must be detached from the tree');
}

export async function testSplitParentAndChild(t) {
  await t.openTabs(`
    A
      B
        C
    D
  `);
  await t.split('B', 'C');
  await t.assertSplits(['B C']);
  await t.assertTree(`
    A
      B
    C
    D
  `, 'the sub tab must be detached from the main tab');
}

export async function testSplitDistantTabs(t) {
  await t.openTabs(`
    A
      B
      C
    D
      E
  `);
  await t.split('B', 'E');
  await t.assertSplits(['B E']);
  await t.assertTree(['A', 'A => B', 'E', 'A => C', 'D'], 'the sub tab must be moved next to the main tab');
}

export async function testAttachToSubTab(t) {
  await t.openTabs(`
    A
    B
    C
  `);
  await t.split('A', 'B');
  await t.send({ type: 'treestyletab:api:attach', parent: t.id('B'), child: t.id('C') });
  await t.settle();
  await t.assertTree(['A', 'B', 'A => C'], 'the child must be attached to the main tab');
}

export async function testCloseMainTab(t) {
  await t.openTabs(`
    A
      B
      C
        D
  `, { verify: false });
  await t.split('B', 'C');
  await t.send({ type: 'treestyletab:api:attach', parent: t.id('B'), child: t.id('D') });
  await t.settle();
  await t.assertTree(['A', 'A => B', 'C', 'A => B => D']);
  await t.close('B');
  await t.assertTree(`
    A
      C
        D
  `, 'the remaining tab must take the place of the closed main tab');
}

export async function testCloseSubTab(t) {
  await t.openTabs(`
    A
      B
      C
        D
  `, { verify: false });
  await t.split('B', 'C');
  await t.send({ type: 'treestyletab:api:attach', parent: t.id('B'), child: t.id('D') });
  await t.settle();
  await t.close('C');
  await t.assertTree(`
    A
      B
        D
  `);
}

export async function testReverse(t) {
  await t.openTabs(`
    A
      B
      C
    D
  `);
  await t.split('B', 'C');
  await t.send({ type: 'treestyletab:api:attach', parent: t.id('B'), child: t.id('D') });
  await t.settle();
  await t.assertTree(['A', 'A => B', 'C', 'A => B => D']);
  await t.reverseSplit('B');
  await t.assertSplits(['C B']);
  await t.assertTree(['A', 'A => C', 'B', 'A => C => D'], 'the new main tab must take the place of the old one');
}

export async function testUnsplit(t) {
  await t.openTabs(TREE);
  await t.split('B', 'C');
  await t.unsplit('B');
  await t.assertSplits([]);
  await t.assertTree(`
    A
      B
    C
    D
  `);
}

export async function testNativeGroup(t) {
  await t.openTabs(`
    A
    B
    C
  `);
  await t.split('A', 'B');
  await t.api('tabs.group', { tabIds: [t.id('A'), t.id('B'), t.id('C')], createProperties: { windowId: t.windowId } });
  await t.settle();
  await t.assertSplits(['A B'], 'the split view must be kept in the group');
}

// Operations of TST to group tabs. Only one tab of the split view is specified.
const clickMenu = async (t, menuItemId, name) => {
  await t.send({ type: t.k.kCONTEXT_MENU_CLICK, info: { menuItemId } }, { sanitizedTab: t.id(name) });
  await t.sleep(1000);
  await t.settle();
};

async function assertGrouped(t, names) {
  const groups = (await t.tabs()).filter(tab => names.includes(t.nameOf(tab.id))).map(tab => tab.groupId);
  assert(groups.every(id => id != -1 && id == groups[0]), `${names} must be in a group: ${groups}`);
}

export async function testNewGroupFromSplitView(t, name) {
  await t.openTabs(`
    A
    B
    C
  `);
  await t.split('A', 'B');
  await clickMenu(t, 'context_addToGroup_newGroup', name);
  await t.assertSplits(['A B'], 'the split view must be kept');
  await assertGrouped(t, ['A', 'B']);
}
testNewGroupFromSplitView.params = { 'main tab': 'A', 'sub tab': 'B' };

export async function testAddSplitViewToGroup(t, name) {
  await t.openTabs(`
    A
    B
    C
  `);
  await t.split('A', 'B');
  const group = await t.api('tabs.group', { tabIds: [t.id('C')], createProperties: { windowId: t.windowId } });
  await t.settle();
  await clickMenu(t, `context_addToGroup:group:${group}`, name);
  await t.assertSplits(['A B'], 'the split view must be kept');
  await assertGrouped(t, ['A', 'B', 'C']);
}
testAddSplitViewToGroup.params = { 'main tab': 'A', 'sub tab': 'B' };

export async function testCloseMainTabWithoutChildren(t) {
  await t.openTabs(`
    A
      B
      C
  `, { verify: false });
  await t.split('B', 'C');
  await t.assertTree(['A', 'A => B', 'C']);
  await t.close('B');
  await t.assertTree(`
    A
      C
  `, 'the remaining tab must take the place of the closed main tab');
}

export async function testReverseByMenu(t) {
  await t.openTabs(`
    A
      B
      C
  `, { verify: false });
  await t.split('B', 'C');
  await t.assertTree(['A', 'A => B', 'C']);
  await clickMenu(t, 'context_swapSplitView', 'B');
  await t.assertSplits(['C B']);
  await t.assertTree(['A', 'A => C', 'B'], 'the new main tab must take the place of the old one');
}
