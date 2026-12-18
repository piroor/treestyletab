/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of the tab to be activated when the active tab is closed or hidden.
const inTree = (t, configs = {}) => t.configure({
  successorTabControlLevel: t.k.kSUCCESSOR_TAB_CONTROL_IN_TREE,
  ...configs,
});

export async function testSuccessorForLastChildWithPreviousSibling(t) {
  await inTree(t, { simulateSelectOwnerOnClose: false });
  await t.openTabs(`
    A
      B
      C active
    D
  `);
  await t.assertActive('C', 'the last child tab must be active');

  await t.close('C');
  await t.waitSuccessors();
  await t.assertActive('B', 'new last child tab must be the successor.');
}

export async function testSuccessorForLastChildWithoutPreviousSibling(t) {
  await inTree(t, { simulateSelectOwnerOnClose: false });
  await t.openTabs(`
    A
      B
        C
      D index=3
    E index=5
  `);
  // deactivate the effect of the "browser.tabs.selectOwnerOnClose"
  await t.activate('D', 'A', 'D');
  await t.waitSuccessors();
  await t.assertActive('D', 'the last descendant tab must be active');

  await t.close('D');
  await t.waitSuccessors();
  await t.assertActive('C', 'new last descendant tab must be the successor.');
}

export async function testMissingSuccessor(t) {
  await inTree(t, {
    parentTabOperationBehaviorMode:              t.k.kPARENT_TAB_OPERATION_BEHAVIOR_MODE_CUSTOM,
    closeParentBehavior:                         t.k.kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_FIRST_CHILD,
    closeParentBehavior_outsideSidebar_expanded: t.k.kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_FIRST_CHILD,
    closeParentBehavior_noSidebar_expanded:      t.k.kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_FIRST_CHILD,
    simulateSelectOwnerOnClose:                  true,
  });
  await t.open('A', { active: true });
  const child = { openerTabId: t.id('A'), active: true };
  await t.openAll([['B', child], ['C', child], ['D', child], ['E', { active: true }]]);
  await t.activate('A');
  await t.waitSuccessors();

  await t.assertTree(`
    A
      B
      C
      D
    E
  `, 'tabs must be initialized with specified structure');
  await t.assertActive('A', 'the parent tab must be active');

  await t.close('A');
  await t.waitSuccessors();
  await t.assertActive('B', 'first child tab must be the successor.');

  await t.activate('C');
  await t.waitSuccessors();
  await t.close('C');
  await t.waitSuccessors();
  await t.assertActive('D', 'next tab must be the successor, instead of the parent.');
}

export async function testSimulateSelectOwnerOnClose(t) {
  await inTree(t, { simulateSelectOwnerOnClose: true });
  await t.openTabs('A active', { verify: false });
  await t.openTabs(`
    B opener=A index=2
    C opener=A index=3 active
  `, { verify: false });
  await t.waitSuccessors();
  await t.assertTree(['A', 'A => B', 'A => C'], 'tabs must be initialized with specified structure');

  await t.close('C');
  await t.assertActive('B', 'the opener tab must not be the successor if there are mutliple lastRelatedTabs.');

  await t.openTabs(`
    D index=3 active
      E index=4
  `, { verify: false });
  // clear "last relate tab" information to avoid multiple lastRelatedTabs
  await t.activate('E', 'D');
  await t.openTabs('F opener=D index=5 active', { verify: false });
  await t.waitSuccessors();
  await t.assertTree(['D', 'D => E', 'D => F'], 'tabs must be initialized with specified structure');

  await t.close('F');
  await t.assertActive('D', 'the opener tab must be the successor.');
}

export async function testSimulateSelectOwnerOnCloseCleared(t) {
  await inTree(t, { simulateSelectOwnerOnClose: true });
  await t.openTabs(`
    A active
      B
      C
  `);
  await t.assertActive('A', 'the opener tab must be active');

  await t.activate('C', 'B', 'C');
  await t.waitSuccessors();
  await t.close('C');
  await t.assertActive('B', 'the opener tab must not be the successor.');
}

export async function testAvoidDiscardedTabToBeActivatedAsSuccessor(t) {
  await inTree(t, { avoidDiscardedTabToBeActivatedIfPossible: true });
  const tree = `
    A
      B
        C
      D
      E
      F
    G
  `;
  await t.openTabs(tree, { verify: false });
  await t.activate('A', 'B', 'C', 'D', 'E', 'F');
  await t.discard('B', 'E');
  await t.waitSuccessors();
  await t.assertTree(tree, 'tabs must be initialized with specified structure');
  await t.assertActive('F', 'the last child tab must be active');

  await t.close('F');
  await t.assertActive('D', 'nearest loaded tab in the tree must become the successor.');

  await t.waitSuccessors();
  await t.activate('C');
  await t.assertActive('C', 'the last child tab must be active');

  await t.waitSuccessors();
  await t.close('C');
  await t.assertActive('D', 'nearest loaded tab in the tree must become the successor.');

  await t.waitSuccessors();
  await t.close('D');
  await t.assertActive('A', 'nearest loaded tab in the tree must become the successor.');
}

export async function testPreferLoadedSiblingAsSuccessor(t) {
  await inTree(t, {
    avoidDiscardedTabToBeActivatedIfPossible: true,
    simulateSelectOwnerOnClose:               false,
  });
  const tree = `
    A
      B
      C
        D
      E
  `;
  await t.openTabs(tree, { verify: false });
  await t.activate('A', 'C', 'D', 'E', 'B');
  await t.discard('C');
  await t.waitSuccessors();
  await t.assertTree(tree, 'tabs must be initialized with specified structure');

  await t.close('B');
  await t.assertActive('E', 'a loaded sibling must be preferred to a loaded descendant of another sibling.');
}

export async function testAvoidDiscardedTabToBeActivatedOnCollapsed(t) {
  await t.configure({ avoidDiscardedTabToBeActivatedIfPossible: true });
  const tree = `
    A
      B
        C
    D
  `;
  await t.openTabs(tree, { verify: false });
  await t.activate('B', 'C');
  await t.discard('B');
  await t.waitSuccessors();
  await t.assertTree(tree, 'tabs must be initialized with specified structure');
  await t.assertActive('C', 'the last child tab must be active');

  await t.collapse('B');
  await t.assertActive('A', 'nearest loaded tab must become the successor.');

  await t.expand('B');
  await t.waitSuccessors();
  await t.activate('C');
  await t.discard('A', 'B');
  await t.assertActive('C', 'the last child tab must be active');

  await t.waitSuccessors();
  await t.collapse('B');
  await t.assertActive('D', 'nearest loaded tab must become the successor.');
}

export async function testSuccessorOfPinnedTabShouldBePinnedTab(t) {
  await inTree(t);
  await t.openTabs(`
    A pinned
    B pinned
    C
  `, { verify: false });
  await t.activate('A', 'C', 'B');
  await t.waitSuccessors();
  await t.close('B');
  await t.assertActive('A', 'pinned tab should be a successor of removed pinned tab.');
}
