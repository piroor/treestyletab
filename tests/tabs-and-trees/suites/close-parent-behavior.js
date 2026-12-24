/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Behaviors on closing or moving parent tabs. Each combination of the situation
// (sidebar state, collapsed state, operation) is an individual test.
import assert from 'assert';

export const configs = k => ({
  warnOnCloseTabs:                              false,
  warnOnCloseTabsByClosebox:                    false,
  moveTabsToBottomWhenDetachedFromClosedParent: false,
  ...Object.fromEntries([
    'closeParentBehavior_outsideSidebar_collapsed',
    'closeParentBehavior_outsideSidebar_expanded',
    'closeParentBehavior_noSidebar_collapsed',
    'closeParentBehavior_noSidebar_expanded',
    'moveParentBehavior_outsideSidebar_collapsed',
    'moveParentBehavior_outsideSidebar_expanded',
    'moveParentBehavior_noSidebar_collapsed',
    'moveParentBehavior_noSidebar_expanded',
  ].map(key => [key, k.kPARENT_TAB_OPERATION_BEHAVIOR_SIMPLY_DETACH_ALL_CHILDREN])),
  sidebarVirtuallyOpenedWindows: [],
  sidebarVirtuallyClosedWindows: [],

  ...Object.fromEntries([
    'autoAttachOnNewTabCommand',
    'autoAttachOnNewTabButtonMiddleClick',
    'autoAttachOnNewTabButtonAccelClick',
    'autoAttachOnDuplicated',
    'autoAttachSameSiteOrphan',
    'autoAttachOnOpenedFromExternal',
    'autoAttachOnAnyOtherTrigger',
  ].map(key => [key, k.kNEWTAB_DO_NOTHING])),
  guessNewOrphanTabAsOpenedByNewTabCommand: false,
  ...Object.fromEntries([
    'inheritContextualIdentityToNewTabMode',
    'inheritContextualIdentityToSameSiteOrphanMode',
    'inheritContextualIdentityToTabsFromExternalMode',
    'inheritContextualIdentityToTabsFromAnyOtherTriggerMode',
  ].map(key => [key, k.kCONTEXTUAL_IDENTITY_DEFAULT])),

  autoCollapseExpandSubtreeOnAttach:                      false,
  autoCollapseExpandSubtreeOnSelect:                      false,
  autoCollapseExpandSubtreeOnSelectExceptActiveTabRemove: false,
});

// A => (B => (C, D)), E => (F, G)
const TWO_TREES = `
  A
    B
      C
      D
  E
    F
    G
`;

const THREE_CHILDREN = `
  A
    B
      C
      D
    E
  F
    G
    H
`;

const PROMOTED_ALL = `
  A
    C
    D
  F
    G
`;

// operations
const closeInSidebar = (t, names) => t.closeInSidebar(...names);
const closeOutside   = (t, names) => t.close(...names);
const moveOutside    = (t, names) => t.moveToTop(...names);

const setCollapsed = (t, collapsed) => collapsed ? t.collapse('*') : t.expand('*');

// expected results
// "targets" is the list of tabs to be closed or moved.
const treeResult = (initialTree, targets, expected, message) => async (t, { operate, collapsed }) => {
  await t.openTabs(initialTree);
  await setCollapsed(t, collapsed);
  await operate(t, targets);
  await t.assertTree(expected, message);
};

const firstChildPromoted = treeResult(`
  A
    B
      C
    D
  E
    F
    G
`, ['B', 'E'], `
  A
    C
    D
  F
    G
`, 'the first child must be promoted');

const allChildrenPromoted = treeResult(TWO_TREES, ['B', 'E'], `
  A
    C
    D
  F
  G
`, 'all children must be promoted');

const promotedIntelligently = treeResult(THREE_CHILDREN, ['B', 'F'], `
  A
    C
    D
    E
  G
    H
`, 'all children must be promoted if there parent, otherwise promote the first child');

const allChildrenDetached = treeResult(THREE_CHILDREN, ['B', 'F'], `
  A
    E
  C
  D
  G
  H
`, 'all children must be detached');

async function entireTreeClosed(t, { operate, collapsed }) {
  await t.openTabs(TWO_TREES);
  await setCollapsed(t, collapsed);
  await operate(t, ['B', 'E']);
  await t.waitUntilClosed(t.idsOf(['B', 'C', 'D', 'E', 'F', 'G']));
  await t.assertOpen(['A'], 'upper level tab must be left');
  await t.assertClosed(['B', 'C', 'D', 'E', 'F', 'G'], 'all closed parents and their children must be removed');
}

async function entireTreeMoved(t, { operate, collapsed }) {
  await t.openTabs(TWO_TREES);
  const firstId = (await t.tabs())[0].id;
  await setCollapsed(t, collapsed);
  await operate(t, ['B', 'E']);
  const tabs = await t.tabs();
  const indexOf = id => tabs.find(tab => tab.id == id)?.index;
  const first = indexOf(firstId);
  const moved = t.idsOf(['B', 'C', 'D', 'E', 'F', 'G']).map(indexOf);
  assert(moved.every(index => index < first),
         `all operated tabs must be placed before the first tab: ${moved} < ${first}`);
  assert(indexOf(t.id('A')) > first,
         `all other must be placed after the first tab also: ${indexOf(t.id('A'))} > ${first}`);
}

async function replacedWithGroup(t, { operate, collapsed }) {
  await t.openTabs(TWO_TREES);
  await setCollapsed(t, collapsed);
  await t.newTabs(['G1', 'G2'], () => operate(t, ['B', 'E']));
  await t.assertTree(`
    A
      G1
        C
        D
    G2
      F
      G
  `, 'tree structure must be kept, and group tabs must be opened for closed parent tabs');
}

// Situations of test cases of modes, in the order of expected results.
// [name of the place, collapsed, operation, sidebar is open]
const CLOSE_SITUATIONS = [
  ['insideSidebar',  true,  closeInSidebar, true],
  ['insideSidebar',  false, closeInSidebar, true],
  ['outsideSidebar', true,  closeOutside,   true],
  ['outsideSidebar', false, closeOutside,   true],
  ['noSidebar',      true,  closeOutside,   false],
  ['noSidebar',      false, closeOutside,   false],
];
const MOVE_SITUATIONS = [
  ['outsideSidebar', true,  moveOutside, true],
  ['outsideSidebar', false, moveOutside, true],
  ['noSidebar',      true,  moveOutside, false],
  ['noSidebar',      false, moveOutside, false],
];

const setSidebar = (t, open) => t.configure({
  sidebarVirtuallyOpenedWindows: open ? [t.windowId] : [],
  sidebarVirtuallyClosedWindows: open ? [] : [t.windowId],
});

const behaviorValue = (t, name) => t.k[`kPARENT_TAB_OPERATION_BEHAVIOR_${name}`];
const modeValue = (t, mode) => t.k[`kPARENT_TAB_OPERATION_BEHAVIOR_MODE_${mode}`];

// The group tab replacing a closed parent must not be counted twice as a tab
// positioned by TST, otherwise the next tab opened by someone is not placed.
export async function testGroupTabForClosedParentIsExpectedOnce(t, { tree, expected, expectedAfterOpen }) {
  const behavior = behaviorValue(t, 'REPLACE_WITH_GROUP_TAB');
  await t.configure({
    parentTabOperationBehaviorMode:              modeValue(t, 'CUSTOM'),
    closeParentBehavior_insideSidebar_expanded:  behavior,
    closeParentBehavior_outsideSidebar_expanded: behavior,
    closeParentBehavior_noSidebar_expanded:      behavior,
  });
  await t.openTabs(tree);
  await t.newTabs(['G'], () => t.close('A'));
  assert.deepStrictEqual(await t.command('pendingTabs', { windowId: t.windowId }),
                         { positioned: 0, orphan: 0, duplicating: 0, duplicatingIds: 0, attached: 0, detached: 0 },
                         'no expected tab must be left');
  await t.assertTree(expected, 'the group tab must be placed and attached correctly');
  await t.open('N', { openerTabId: t.id('X'), url: 'about:blank?N', index: 100, active: false });
  await t.settle();
  await t.assertTree(expectedAfterOpen, 'a child of X must be placed just after X');
}
testGroupTabForClosedParentIsExpectedOnce.params = {
  'followed by other trees': {
    tree: `
      A
        B
        C
      X
      Y
    `,
    expected: `
      G
        B
        C
      X
      Y
    `,
    expectedAfterOpen: `
      G
        B
        C
      X
        N
      Y
    `,
  },
  'at the end of the window': {
    tree: `
      X
      A
        B
        C
    `,
    expected: `
      X
      G
        B
        C
    `,
    expectedAfterOpen: `
      X
        N
      G
        B
        C
    `,
  },
};

// Parameters of data driven tests, from lists of expected results.
function cases({ close, move = [] }) {
  const toEntries = (operation, situations, results) => results.map((expected, i) => {
    const [place, collapsed, operate, sidebar] = situations[i];
    return [
      `${operation} ${place} ${collapsed ? 'collapsed' : 'expanded'}`,
      { operate, collapsed, sidebar, expected },
    ];
  });
  return Object.fromEntries([
    ...toEntries('close', CLOSE_SITUATIONS, close),
    ...toEntries('move', MOVE_SITUATIONS, move),
  ]);
}

async function configureMode(t, mode, behaviors) {
  await t.configure({
    parentTabOperationBehaviorMode: modeValue(t, mode),
    ...Object.fromEntries(Object.entries(behaviors)
      .map(([key, value]) => [key, behaviorValue(t, value)])),
  });
}

async function runCase(t, { operate, collapsed, sidebar, expected }) {
  await setSidebar(t, sidebar);
  await expected(t, { operate, collapsed });
}

// all behaviors of closing are "close entire tree" by default
const customEntireTree = (k, others = k.kPARENT_TAB_OPERATION_BEHAVIOR_ENTIRE_TREE) => ({
  parentTabOperationBehaviorMode:               k.kPARENT_TAB_OPERATION_BEHAVIOR_MODE_CUSTOM,
  closeParentBehavior_insideSidebar_expanded:   k.kPARENT_TAB_OPERATION_BEHAVIOR_ENTIRE_TREE,
  closeParentBehavior_outsideSidebar_collapsed: others,
  closeParentBehavior_outsideSidebar_expanded:  others,
  closeParentBehavior_noSidebar_collapsed:      others,
  closeParentBehavior_noSidebar_expanded:       others,
});

export async function testPermanentlyConsistentBehaviors(t, { mode }) {
  await t.configure({ parentTabOperationBehaviorMode: modeValue(t, mode) });
  await setSidebar(t, true);
  await entireTreeClosed(t, { operate: closeInSidebar, collapsed: true });
}
testPermanentlyConsistentBehaviors.params = {
  CONSISTENT: { mode: 'CONSISTENT' },
  PARALLEL:   { mode: 'PARALLEL' },
  CUSTOM:     { mode: 'CUSTOM' },
};

// Suffixes of following tests just mean the first parameter.
// Behaviors are rotated for better coverage.

export async function testConsistentMode_entireTree(t, params) {
  await configureMode(t, 'CONSISTENT', {
    closeParentBehavior_insideSidebar_expanded: 'ENTIRE_TREE',
  });
  await runCase(t, params);
}
testConsistentMode_entireTree.params = cases({
  close: [entireTreeClosed, entireTreeClosed, entireTreeClosed, entireTreeClosed, entireTreeClosed, entireTreeClosed],
  move:  [entireTreeMoved, entireTreeMoved, entireTreeMoved, entireTreeMoved],
});

export async function testConsistentMode_firstChild(t, params) {
  await configureMode(t, 'CONSISTENT', {
    closeParentBehavior_insideSidebar_expanded: 'PROMOTE_FIRST_CHILD',
  });
  await runCase(t, params);
}
testConsistentMode_firstChild.params = cases({
  close: [entireTreeClosed, firstChildPromoted, entireTreeClosed, firstChildPromoted, entireTreeClosed, firstChildPromoted],
  move:  [entireTreeMoved, entireTreeMoved, entireTreeMoved, entireTreeMoved],
});

export async function testConsistentMode_allChildren(t, params) {
  await configureMode(t, 'CONSISTENT', {
    closeParentBehavior_insideSidebar_expanded: 'PROMOTE_ALL_CHILDREN',
  });
  await runCase(t, params);
}
testConsistentMode_allChildren.params = cases({
  close: [entireTreeClosed, allChildrenPromoted, entireTreeClosed, allChildrenPromoted, entireTreeClosed, allChildrenPromoted],
  move:  [entireTreeMoved, entireTreeMoved, entireTreeMoved, entireTreeMoved],
});

export async function testConsistentMode_intelligently(t, params) {
  await configureMode(t, 'CONSISTENT', {
    closeParentBehavior_insideSidebar_expanded: 'PROMOTE_INTELLIGENTLY',
  });
  await runCase(t, params);
}
testConsistentMode_intelligently.params = cases({
  close: [entireTreeClosed, promotedIntelligently, entireTreeClosed, promotedIntelligently, entireTreeClosed, promotedIntelligently],
  move:  [entireTreeMoved, entireTreeMoved, entireTreeMoved, entireTreeMoved],
});

export async function testConsistentMode_detach(t, params) {
  await configureMode(t, 'CONSISTENT', {
    closeParentBehavior_insideSidebar_expanded: 'DETACH_ALL_CHILDREN',
  });
  await runCase(t, params);
}
testConsistentMode_detach.params = cases({
  close: [entireTreeClosed, allChildrenDetached, entireTreeClosed, allChildrenDetached, entireTreeClosed, allChildrenDetached],
  move:  [entireTreeMoved, entireTreeMoved, entireTreeMoved, entireTreeMoved],
});

export async function testConsistentMode_group(t, params) {
  await configureMode(t, 'CONSISTENT', {
    closeParentBehavior_insideSidebar_expanded: 'REPLACE_WITH_GROUP_TAB',
  });
  await runCase(t, params);
}
testConsistentMode_group.params = cases({
  close: [entireTreeClosed, replacedWithGroup, entireTreeClosed, replacedWithGroup, entireTreeClosed, replacedWithGroup],
  move:  [entireTreeMoved, entireTreeMoved, entireTreeMoved, entireTreeMoved],
});

export async function testParallelMode_entireTree(t, params) {
  await configureMode(t, 'PARALLEL', {
    closeParentBehavior_insideSidebar_expanded:  'ENTIRE_TREE',
    closeParentBehavior_outsideSidebar_expanded: 'PROMOTE_FIRST_CHILD',
    moveParentBehavior_outsideSidebar_expanded:  'PROMOTE_ALL_CHILDREN',
  });
  await runCase(t, params);
}
testParallelMode_entireTree.params = cases({
  close: [entireTreeClosed, entireTreeClosed, firstChildPromoted, firstChildPromoted, firstChildPromoted, firstChildPromoted],
  move:  [allChildrenPromoted, allChildrenPromoted, allChildrenPromoted, allChildrenPromoted],
});

export async function testParallelMode_firstChild(t, params) {
  await configureMode(t, 'PARALLEL', {
    closeParentBehavior_insideSidebar_expanded:  'PROMOTE_FIRST_CHILD',
    closeParentBehavior_outsideSidebar_expanded: 'PROMOTE_ALL_CHILDREN',
    moveParentBehavior_outsideSidebar_expanded:  'REPLACE_WITH_GROUP_TAB',
  });
  await runCase(t, params);
}
testParallelMode_firstChild.params = cases({
  close: [entireTreeClosed, firstChildPromoted, allChildrenPromoted, allChildrenPromoted, allChildrenPromoted, allChildrenPromoted],
  move:  [replacedWithGroup, replacedWithGroup, replacedWithGroup, replacedWithGroup],
});

export async function testParallelMode_allChildren(t, params) {
  await configureMode(t, 'PARALLEL', {
    closeParentBehavior_insideSidebar_expanded:  'PROMOTE_ALL_CHILDREN',
    closeParentBehavior_outsideSidebar_expanded: 'DETACH_ALL_CHILDREN',
    moveParentBehavior_outsideSidebar_expanded:  'ENTIRE_TREE',
  });
  await runCase(t, params);
}
testParallelMode_allChildren.params = cases({
  close: [entireTreeClosed, allChildrenPromoted, allChildrenDetached, allChildrenDetached, allChildrenDetached, allChildrenDetached],
  move:  [entireTreeMoved, entireTreeMoved, entireTreeMoved, entireTreeMoved],
});

export async function testParallelMode_detach(t, params) {
  await configureMode(t, 'PARALLEL', {
    closeParentBehavior_insideSidebar_expanded:  'DETACH_ALL_CHILDREN',
    closeParentBehavior_outsideSidebar_expanded: 'PROMOTE_FIRST_CHILD',
  });
  await runCase(t, params);
}
testParallelMode_detach.params = cases({
  close: [entireTreeClosed, allChildrenDetached, firstChildPromoted, firstChildPromoted, firstChildPromoted, firstChildPromoted],
});

export async function testParallelMode_group(t, params) {
  await configureMode(t, 'PARALLEL', {
    closeParentBehavior_insideSidebar_expanded:  'REPLACE_WITH_GROUP_TAB',
    closeParentBehavior_outsideSidebar_expanded: 'ENTIRE_TREE',
  });
  await runCase(t, params);
}
testParallelMode_group.params = cases({
  close: [entireTreeClosed, replacedWithGroup, entireTreeClosed, entireTreeClosed, entireTreeClosed, entireTreeClosed],
});

export async function testCustomMode_entireTree(t, params) {
  await configureMode(t, 'CUSTOM', {
    closeParentBehavior_insideSidebar_expanded:   'ENTIRE_TREE',
    closeParentBehavior_outsideSidebar_collapsed: 'PROMOTE_FIRST_CHILD',
    closeParentBehavior_outsideSidebar_expanded:  'PROMOTE_ALL_CHILDREN',
    closeParentBehavior_noSidebar_collapsed:      'DETACH_ALL_CHILDREN',
    closeParentBehavior_noSidebar_expanded:       'REPLACE_WITH_GROUP_TAB',
    moveParentBehavior_outsideSidebar_collapsed:  'ENTIRE_TREE',
    moveParentBehavior_outsideSidebar_expanded:   'PROMOTE_FIRST_CHILD',
    moveParentBehavior_noSidebar_collapsed:       'PROMOTE_ALL_CHILDREN',
    moveParentBehavior_noSidebar_expanded:        'DETACH_ALL_CHILDREN',
  });
  await runCase(t, params);
}
testCustomMode_entireTree.params = cases({
  close: [entireTreeClosed, entireTreeClosed, firstChildPromoted, allChildrenPromoted, allChildrenDetached, replacedWithGroup],
  move:  [entireTreeMoved, firstChildPromoted, allChildrenPromoted, allChildrenDetached],
});

export async function testCustomMode_firstChild(t, params) {
  await configureMode(t, 'CUSTOM', {
    closeParentBehavior_insideSidebar_expanded:   'PROMOTE_FIRST_CHILD',
    closeParentBehavior_outsideSidebar_collapsed: 'PROMOTE_ALL_CHILDREN',
    closeParentBehavior_outsideSidebar_expanded:  'DETACH_ALL_CHILDREN',
    closeParentBehavior_noSidebar_collapsed:      'REPLACE_WITH_GROUP_TAB',
    closeParentBehavior_noSidebar_expanded:       'ENTIRE_TREE',
    moveParentBehavior_outsideSidebar_collapsed:  'PROMOTE_FIRST_CHILD',
    moveParentBehavior_outsideSidebar_expanded:   'PROMOTE_ALL_CHILDREN',
    moveParentBehavior_noSidebar_collapsed:       'DETACH_ALL_CHILDREN',
    moveParentBehavior_noSidebar_expanded:        'REPLACE_WITH_GROUP_TAB',
  });
  await runCase(t, params);
}
testCustomMode_firstChild.params = cases({
  close: [entireTreeClosed, firstChildPromoted, allChildrenPromoted, allChildrenDetached, replacedWithGroup, entireTreeClosed],
  move:  [firstChildPromoted, allChildrenPromoted, allChildrenDetached, replacedWithGroup],
});

export async function testCustomMode_allChildren(t, params) {
  await configureMode(t, 'CUSTOM', {
    closeParentBehavior_insideSidebar_expanded:   'PROMOTE_ALL_CHILDREN',
    closeParentBehavior_outsideSidebar_collapsed: 'DETACH_ALL_CHILDREN',
    closeParentBehavior_outsideSidebar_expanded:  'REPLACE_WITH_GROUP_TAB',
    closeParentBehavior_noSidebar_collapsed:      'ENTIRE_TREE',
    closeParentBehavior_noSidebar_expanded:       'PROMOTE_FIRST_CHILD',
    moveParentBehavior_outsideSidebar_collapsed:  'PROMOTE_ALL_CHILDREN',
    moveParentBehavior_outsideSidebar_expanded:   'DETACH_ALL_CHILDREN',
    moveParentBehavior_noSidebar_collapsed:       'REPLACE_WITH_GROUP_TAB',
    moveParentBehavior_noSidebar_expanded:        'ENTIRE_TREE',
  });
  await runCase(t, params);
}
testCustomMode_allChildren.params = cases({
  close: [entireTreeClosed, allChildrenPromoted, allChildrenDetached, replacedWithGroup, entireTreeClosed, firstChildPromoted],
  move:  [allChildrenPromoted, allChildrenDetached, replacedWithGroup, entireTreeMoved],
});

export async function testCustomMode_detach(t, params) {
  await configureMode(t, 'CUSTOM', {
    closeParentBehavior_insideSidebar_expanded:   'DETACH_ALL_CHILDREN',
    closeParentBehavior_outsideSidebar_collapsed: 'REPLACE_WITH_GROUP_TAB',
    closeParentBehavior_outsideSidebar_expanded:  'ENTIRE_TREE',
    closeParentBehavior_noSidebar_collapsed:      'PROMOTE_FIRST_CHILD',
    closeParentBehavior_noSidebar_expanded:       'PROMOTE_ALL_CHILDREN',
    moveParentBehavior_outsideSidebar_collapsed:  'DETACH_ALL_CHILDREN',
    moveParentBehavior_outsideSidebar_expanded:   'REPLACE_WITH_GROUP_TAB',
    moveParentBehavior_noSidebar_collapsed:       'ENTIRE_TREE',
    moveParentBehavior_noSidebar_expanded:        'PROMOTE_FIRST_CHILD',
  });
  await runCase(t, params);
}
testCustomMode_detach.params = cases({
  close: [entireTreeClosed, allChildrenDetached, replacedWithGroup, entireTreeClosed, firstChildPromoted, allChildrenPromoted],
  move:  [allChildrenDetached, replacedWithGroup, entireTreeMoved, firstChildPromoted],
});

export async function testCustomMode_group(t, params) {
  await configureMode(t, 'CUSTOM', {
    closeParentBehavior_insideSidebar_expanded:   'REPLACE_WITH_GROUP_TAB',
    closeParentBehavior_outsideSidebar_collapsed: 'ENTIRE_TREE',
    closeParentBehavior_outsideSidebar_expanded:  'PROMOTE_FIRST_CHILD',
    closeParentBehavior_noSidebar_collapsed:      'PROMOTE_ALL_CHILDREN',
    closeParentBehavior_noSidebar_expanded:       'DETACH_ALL_CHILDREN',
    moveParentBehavior_outsideSidebar_collapsed:  'REPLACE_WITH_GROUP_TAB',
    moveParentBehavior_outsideSidebar_expanded:   'ENTIRE_TREE',
    moveParentBehavior_noSidebar_collapsed:       'PROMOTE_FIRST_CHILD',
    moveParentBehavior_noSidebar_expanded:        'PROMOTE_ALL_CHILDREN',
  });
  await runCase(t, params);
}
testCustomMode_group.params = cases({
  close: [entireTreeClosed, replacedWithGroup, entireTreeClosed, firstChildPromoted, allChildrenPromoted, allChildrenDetached],
  move:  [replacedWithGroup, entireTreeMoved, firstChildPromoted, allChildrenPromoted],
});

export async function testPromoteOnlyFirstChildWhenClosedParentIsLastChild(t) {
  await t.configure({
    parentTabOperationBehaviorMode:                modeValue(t, 'CONSISTENT'),
    closeParentBehavior_insideSidebar_expanded:    behaviorValue(t, 'PROMOTE_FIRST_CHILD'),
    promoteAllChildrenWhenClosedParentIsLastChild: false,
    sidebarVirtuallyOpenedWindows:                 [t.windowId],
  });
  await t.openTabs(TWO_TREES);
  await t.expand('*');
  await t.close('B', 'E');
  await t.assertTree(`
    A
      C
        D
    F
      G
  `, 'only first child must be promoted');
}

export async function testPromoteAllChildrenWhenClosedParentIsLastChild(t) {
  await t.configure({
    parentTabOperationBehaviorMode:                modeValue(t, 'CONSISTENT'),
    closeParentBehavior_insideSidebar_expanded:    behaviorValue(t, 'PROMOTE_FIRST_CHILD'),
    promoteAllChildrenWhenClosedParentIsLastChild: true,
    sidebarVirtuallyOpenedWindows:                 [t.windowId],
  });
  await t.openTabs(TWO_TREES);
  await t.expand('*');
  await t.close('B', 'E');
  await t.assertTree(PROMOTED_ALL, 'all children must be promoted only when it is the last child');
}

// https://github.com/piroor/treestyletab/issues/2819
export async function testKeepChildrenForTemporaryAggressiveGroupWithCloseParentWithAllChildrenBehavior(t) {
  await t.configure({ sidebarVirtuallyOpenedWindows: [t.windowId] });
  await t.openTabs(`
    A
      B
      C
  `, { urls: { A: `${t.k.kSHORTHAND_URIS.group}?temporaryAggressive=true` } });
  await t.expand('*');
  const before = await t.tabs();
  await t.close('C');
  const after = await t.tabs();
  assert.strictEqual(after.length, before.length - 2, 'only the group parent tab should be cleaned up');
  assert.strictEqual(after[after.length - 1].id, t.id('B'), 'other children of the group parent tab must be kept');
}
testKeepChildrenForTemporaryAggressiveGroupWithCloseParentWithAllChildrenBehavior.configs =
  k => customEntireTree(k, k.kPARENT_TAB_OPERATION_BEHAVIOR_REPLACE_WITH_GROUP_TAB);

// https://github.com/piroor/treestyletab/issues/3933
async function removeKeepingChildren(t, { collapsed = false, method } = {}) {
  await t.openTabs(TWO_TREES);
  await setCollapsed(t, collapsed);
  const ids = t.idsOf(['B', 'E']);
  await t.send({ type: 'treestyletab:api:remove-tab-keeping-children', tabs: ids, method }, { wait: false });
  await t.waitUntilClosed(ids);
  await t.settle();
}

export async function testRemoveTabKeepingChildrenWithCollapsedSubtree(t) {
  await removeKeepingChildren(t, { collapsed: true, });
  await t.assertTree(PROMOTED_ALL, 'children must be kept');
}
testRemoveTabKeepingChildrenWithCollapsedSubtree.configs = customEntireTree;

export async function testRemoveTabKeepingChildrenWithExpandedSubtree(t) {
  await removeKeepingChildren(t, {});
  await t.assertTree(PROMOTED_ALL, 'children must be kept');
}
testRemoveTabKeepingChildrenWithExpandedSubtree.configs = customEntireTree;

export async function testRemoveTabKeepingChildrenWithExpandedSubtreeAnd_promoteFirst(t) {
  await removeKeepingChildren(t, { method: 'promote-first' });
  await t.assertTree(`
    A
      C
        D
    F
      G
  `, 'children must be kept');
}
testRemoveTabKeepingChildrenWithExpandedSubtreeAnd_promoteFirst.configs = [customEntireTree, { promoteAllChildrenWhenClosedParentIsLastChild: false }];

// The method is "promote-first" same as the original test, though its name says
// "promoteAll": all children are promoted because the closed one is the last child.
export async function testRemoveTabKeepingChildrenWithExpandedSubtreeAnd_promoteAll(t) {
  await removeKeepingChildren(t, { method: 'promote-first' });
  await t.assertTree(PROMOTED_ALL, 'children must be kept');
}
testRemoveTabKeepingChildrenWithExpandedSubtreeAnd_promoteAll.configs = customEntireTree;

export async function testRemoveTabKeepingChildrenWithExpandedSubtreeAnd_detachAll(t) {
  await removeKeepingChildren(t, { method: 'detach-all' });
  await t.assertTree(`
    A
    C
    D
    F
    G
  `, 'children must be kept');
}
testRemoveTabKeepingChildrenWithExpandedSubtreeAnd_detachAll.configs = customEntireTree;
