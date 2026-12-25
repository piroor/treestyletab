/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Choice of the behavior on closing or moving a parent tab. All combinations are
// tested here: tests with Firefox (tabs-and-trees/suites/close-parent-behavior.js)
// check only results of behaviors, and that the choice receives correct inputs.
import assert from 'assert';
import { Constants, Tab, openWindow, closeAllWindows } from '../lib/tabs.js';

const SidebarConnection = await import('../../../webextensions/common/sidebar-connection.js');
const { getParentTabOperationBehavior } = await import('../../../webextensions/common/tree-behavior.js');
const { configs } = await import('../../../webextensions/common/common.js');

const behaviorOf = name => Constants[`kPARENT_TAB_OPERATION_BEHAVIOR_${name}`];

const SLOT_KEYS = [
  'closeParentBehavior_insideSidebar_expanded',
  'closeParentBehavior_outsideSidebar_collapsed',
  'closeParentBehavior_outsideSidebar_expanded',
  'closeParentBehavior_noSidebar_collapsed',
  'closeParentBehavior_noSidebar_expanded',
  'moveParentBehavior_outsideSidebar_collapsed',
  'moveParentBehavior_outsideSidebar_expanded',
  'moveParentBehavior_noSidebar_collapsed',
  'moveParentBehavior_noSidebar_expanded',
];
const CONFIG_KEYS = [
  ...SLOT_KEYS,
  'parentTabOperationBehaviorMode',
  'closeParentBehavior_replaceWithGroup_thresholdToPrevent',
  'promoteAllChildrenWhenClosedParentIsLastChild',
  'sidebarVirtuallyOpenedWindows',
  'sidebarVirtuallyClosedWindows',
];

export async function tearDown() {
  for (const key of CONFIG_KEYS) {
    configs.$reset(key);
  }
  closeAllWindows();
}

// Names of slots are set to themselves as their values, to know which one is
// read. None of them is a behavior converted by following steps.
function useSlotNames(mode) {
  for (const key of SLOT_KEYS) {
    configs[key] = key;
  }
  configs.parentTabOperationBehaviorMode = mode;
}

// The visibility of the sidebar is known only after the initialization in the
// background page.
function setSidebar(windowId, open) {
  SidebarConnection.init();
  configs.sidebarVirtuallyOpenedWindows = open ? [windowId] : [];
  configs.sidebarVirtuallyClosedWindows = open ? [] : [windowId];
}

// A parent with a child, collapsed or not.
function openParent({ collapsed = false } = {}) {
  const { windowId, tabs } = openWindow(`
    A${collapsed ? ' subtree-collapsed' : ''}
      B
  `);
  return { windowId, tab: tabs.A };
}

// Places of the operated tab, as pairs of "byInternalOperation" (operated in the
// sidebar) and the visibility of the sidebar.
const PLACES = {
  'inside':                  [true, true],
  'inside, without sidebar': [true, false],
  'outside':                 [false, true],
  'without sidebar':         [false, false],
};

// The sidebar page doesn't initialize the connection, and the sidebar is treated
// as visible there. This must run before other tests initialize it: tests of a
// file run in the order of their names.
export function testBehaviorBeforeInitialization() {
  assert(!SidebarConnection.isInitialized(), 'this test must run at first');
  useSlotNames(Constants.kPARENT_TAB_OPERATION_BEHAVIOR_MODE_CUSTOM);
  const { windowId, tab } = openParent();
  configs.sidebarVirtuallyClosedWindows = [windowId];
  assert.strictEqual(getParentTabOperationBehavior(tab, { context: Constants.kPARENT_TAB_OPERATION_CONTEXT_CLOSE }),
                     'closeParentBehavior_outsideSidebar_expanded');
}

export function testBehaviorForSituation({ mode, context, expected }) {
  for (const [i, [place, [byInternalOperation, sidebar]]] of Object.entries(PLACES).entries()) {
    useSlotNames(Constants[`kPARENT_TAB_OPERATION_BEHAVIOR_MODE_${mode}`] ?? mode);
    const actual = [true, false].map(collapsed => {
      const { windowId, tab } = openParent({ collapsed });
      setSidebar(windowId, sidebar);
      const behavior = getParentTabOperationBehavior(tab, {
        context: Constants[`kPARENT_TAB_OPERATION_CONTEXT_${context}`],
        byInternalOperation,
      });
      closeAllWindows();
      return behavior;
    });
    assert.deepStrictEqual(actual, expected[i].map(name => behaviorOf(name) ?? name), `collapsed and expanded, ${place}`);
  }
}
{
  const ENTIRE = 'ENTIRE_TREE';
  const inside = 'closeParentBehavior_insideSidebar_expanded';
  const movedOutside = 'moveParentBehavior_outsideSidebar_expanded';
  const closedOutside = 'closeParentBehavior_outsideSidebar_expanded';
  // results for collapsed and expanded trees, in the order of PLACES
  const parallel = {
    CLOSE: [[ENTIRE, inside], [ENTIRE, inside], [closedOutside, closedOutside], [closedOutside, closedOutside]],
    MOVE:  [[ENTIRE, ENTIRE], [ENTIRE, ENTIRE], [movedOutside, movedOutside], [movedOutside, movedOutside]],
  };
  const expected = {
    PARALLEL:   parallel,
    // unknown values are treated as the parallel mode
    99:         parallel,
    CONSISTENT: {
      CLOSE: [[ENTIRE, inside], [ENTIRE, inside], [ENTIRE, inside], [ENTIRE, inside]],
      MOVE:  [[ENTIRE, ENTIRE], [ENTIRE, ENTIRE], [ENTIRE, ENTIRE], [ENTIRE, ENTIRE]],
    },
    CUSTOM: {
      CLOSE: [
        [ENTIRE, inside],
        [ENTIRE, inside],
        ['closeParentBehavior_outsideSidebar_collapsed', closedOutside],
        ['closeParentBehavior_noSidebar_collapsed', 'closeParentBehavior_noSidebar_expanded'],
      ],
      MOVE: [
        [ENTIRE, ENTIRE],
        [ENTIRE, ENTIRE],
        ['moveParentBehavior_outsideSidebar_collapsed', movedOutside],
        ['moveParentBehavior_noSidebar_collapsed', 'moveParentBehavior_noSidebar_expanded'],
      ],
    },
  };
  testBehaviorForSituation.parameters = Object.fromEntries(Object.entries(expected).flatMap(([mode, contexts]) =>
    Object.entries(contexts).map(([context, expected]) => [`${mode} ${context}`, { mode, context, expected }])));
}

// Behaviors requested by the caller to keep descendants.
export function testBehaviorToKeepDescendants({ options, expected }) {
  useSlotNames(Constants.kPARENT_TAB_OPERATION_BEHAVIOR_MODE_PARALLEL);
  configs.closeParentBehavior_outsideSidebar_expanded = behaviorOf('ENTIRE_TREE');
  const { windowId, tab } = openParent();
  setSidebar(windowId, true);
  const { keepDescendantsBehavior } = options;
  assert.strictEqual(getParentTabOperationBehavior(tab, {
    context:                 Constants.kPARENT_TAB_OPERATION_CONTEXT_CLOSE,
    ...options,
    keepDescendantsBehavior: behaviorOf(keepDescendantsBehavior) ?? keepDescendantsBehavior,
  }), behaviorOf(expected));
}
testBehaviorToKeepDescendants.parameters = {
  'given behavior':                   { options: { keepDescendants: true, keepDescendantsBehavior: 'DETACH_ALL_CHILDREN' }, expected: 'DETACH_ALL_CHILDREN' },
  'given behavior without request':   { options: { keepDescendantsBehavior: 'DETACH_ALL_CHILDREN' }, expected: 'ENTIRE_TREE' },
  // promoted to the root level: only the first child
  'no behavior given':                { options: { keepDescendants: true }, expected: 'PROMOTE_FIRST_CHILD' },
  'unknown behavior':                 { options: { keepDescendants: true, keepDescendantsBehavior: 'unknown' }, expected: 'PROMOTE_FIRST_CHILD' },
  'entire tree given as the request': { options: { keepDescendants: true, keepDescendantsBehavior: 'ENTIRE_TREE' }, expected: 'PROMOTE_FIRST_CHILD' },
};

// The behavior read from configs can be converted by the situation of the tab.
export function testBehaviorConvertedByTree({ tree, behavior, configs: values = {}, options = {}, expected }) {
  configs.parentTabOperationBehaviorMode = Constants.kPARENT_TAB_OPERATION_BEHAVIOR_MODE_CONSISTENT;
  configs.closeParentBehavior_insideSidebar_expanded = behaviorOf(behavior);
  Object.assign(configs, values);
  const { windowId, tabs } = openWindow(tree);
  setSidebar(windowId, true);
  const { parent } = options;
  assert.strictEqual(getParentTabOperationBehavior(tabs.T, {
    context: Constants.kPARENT_TAB_OPERATION_CONTEXT_CLOSE,
    ...(parent ? { parent: Tab.get(tabs[parent].id) } : {}),
  }), behaviorOf(expected));
}
{
  const ROOT = 'T\n  C';
  const ONLY_CHILD = 'P\n  T\n    C';
  const NOT_ONLY_CHILD = 'P\n  T\n    C\n  S';
  const groupTab = count => `T url=${Constants.kGROUP_TAB_URI}?replacedParentCount=${count}\n  C`;
  const threshold = value => ({ closeParentBehavior_replaceWithGroup_thresholdToPrevent: value });
  testBehaviorConvertedByTree.parameters = {
    'intelligently, a root':                { tree: ROOT, behavior: 'PROMOTE_INTELLIGENTLY', expected: 'PROMOTE_FIRST_CHILD' },
    'intelligently, a child':               { tree: NOT_ONLY_CHILD, behavior: 'PROMOTE_INTELLIGENTLY', expected: 'PROMOTE_ALL_CHILDREN' },
    'intelligently, with the given parent': { tree: `${ROOT}\nP\n  S\n  U`, behavior: 'PROMOTE_INTELLIGENTLY', options: { parent: 'P' }, expected: 'PROMOTE_ALL_CHILDREN' },
    'first child, a root':                  { tree: ROOT, behavior: 'PROMOTE_FIRST_CHILD', expected: 'PROMOTE_FIRST_CHILD' },
    'first child, the only child':          { tree: ONLY_CHILD, behavior: 'PROMOTE_FIRST_CHILD', expected: 'PROMOTE_ALL_CHILDREN' },
    'other behavior, the only child':       { tree: ONLY_CHILD, behavior: 'DETACH_ALL_CHILDREN', expected: 'DETACH_ALL_CHILDREN' },
    'first child, not the only child':      { tree: NOT_ONLY_CHILD, behavior: 'PROMOTE_FIRST_CHILD', expected: 'PROMOTE_FIRST_CHILD' },
    'first child, without the option':      { tree: ONLY_CHILD, behavior: 'PROMOTE_FIRST_CHILD', configs: { promoteAllChildrenWhenClosedParentIsLastChild: false }, expected: 'PROMOTE_FIRST_CHILD' },
    'group tab, a tab':                     { tree: ROOT, behavior: 'REPLACE_WITH_GROUP_TAB', configs: threshold(1), expected: 'REPLACE_WITH_GROUP_TAB' },
    'group tab, not replaced yet':          { tree: groupTab(0), behavior: 'REPLACE_WITH_GROUP_TAB', configs: threshold(0), expected: 'REPLACE_WITH_GROUP_TAB' },
    'group tab, below the threshold':       { tree: groupTab(1), behavior: 'REPLACE_WITH_GROUP_TAB', configs: threshold(2), expected: 'REPLACE_WITH_GROUP_TAB' },
    'group tab, at the threshold':          { tree: groupTab(2), behavior: 'REPLACE_WITH_GROUP_TAB', configs: threshold(2), expected: 'PROMOTE_FIRST_CHILD' },
    'group tab, never prevented':           { tree: groupTab(2), behavior: 'REPLACE_WITH_GROUP_TAB', configs: threshold(-1), expected: 'REPLACE_WITH_GROUP_TAB' },
    'group tab, other behavior':            { tree: groupTab(2), behavior: 'DETACH_ALL_CHILDREN', configs: threshold(1), expected: 'DETACH_ALL_CHILDREN' },
  };
}

// The window of the tab can be given, for tabs moved to another one.
export function testBehaviorWithSidebarOfGivenWindow({ sidebar }) {
  useSlotNames(Constants.kPARENT_TAB_OPERATION_BEHAVIOR_MODE_CUSTOM);
  const { windowId, tab } = openParent();
  setSidebar(windowId, !sidebar);
  const other = openWindow('X').windowId;
  configs[sidebar ? 'sidebarVirtuallyOpenedWindows' : 'sidebarVirtuallyClosedWindows'] = [other];
  assert.strictEqual(getParentTabOperationBehavior(tab, {
    context:  Constants.kPARENT_TAB_OPERATION_CONTEXT_CLOSE,
    windowId: other,
  }), `closeParentBehavior_${sidebar ? 'outsideSidebar' : 'noSidebar'}_expanded`);
}
testBehaviorWithSidebarOfGivenWindow.parameters = {
  'with sidebar':    { sidebar: true },
  'without sidebar': { sidebar: false },
};
