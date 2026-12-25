/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Where a tab group is placed when it is dropped. Tests with Firefox
// (tabs-and-trees/suites/drag-and-drop-tab-groups.js) check that groups are
// really moved there.
import assert from 'assert';
import { TabsStore, TabGroup, openWindow, closeAllWindows } from '../lib/tabs.js';

const { getPositionToMoveGroup } = await import('../../../webextensions/background/native-tab-group-drop-position.js');

export function tearDown() {
  closeAllWindows();
}

// "#NAME" means the header of a group, and "+NAME" means the counter of its
// collapsed members.
function getItem({ tabs, groups }, name) {
  switch (name[0]) {
    case '#':
      return groups[name.slice(1)];
    case '+':
      return groups[name.slice(1)].$TST.collapsedMembersCounterItem;
    default:
      return tabs[name];
  }
}

// The dragged group is always G. If the window doesn't have it, it is in another
// window. "drop" is a pair of the position and the item given by the sidebar.
function resolve({ tabs: definition, collapsed, drop: [position, name], into, otherWindow, prepare }) {
  const other = otherWindow && openWindow(otherWindow);
  const w = openWindow(definition);
  if (collapsed)
    w.groups[collapsed].collapsed = true;
  const group = (other || w).groups.G;
  const item = getItem(w, name);
  prepare?.(w);
  const result = getPositionToMoveGroup(group, {
    [position]:          item,
    groupId:             into ? w.groups[into].id : position.startsWith('insert') ? null : group.id,
    destinationWindowId: w.windowId,
  });
  if (!result)
    return null;
  const nameOf = target => target.type == 'group' ? `#${target.title}` : w.nameOf(target);
  return result.insertAfter ? `after ${nameOf(result.insertAfter)}` : `before ${nameOf(result.insertBefore)}`;
}

export function testPositionToMoveGroup({ expected, ...params }) {
  assert.strictEqual(resolve(params), expected);
}

const BELOW = `
  A
  B group=P
  C group=P
  D group=P
  E group=H
  F group=H
  X group=G
  Y group=G
`;
const ABOVE = `
  A
  X group=G
  Y group=G
  B group=P
  C group=P
  D group=P
  E group=H
  F group=H
`;
const TREES_BELOW = `
  A
  B
    C
      D
    E
  F
  X group=G
  Y group=G
`;
const TREES_ABOVE = `
  X group=G
  Y group=G
  A
  B
    C
      D
    E
  F
`;
const DESTINATION = `
  A
  B group=P
  C group=P
  D
    E
    F
`;
// Indices of tabs in another window must not affect to the result.
const SMALLER_INDICES = `
  X group=G
  Y group=G
`;
const LARGER_INDICES = `
  1
  2
  3
  4
  5
  6
  7
  X group=G
  Y group=G
`;

testPositionToMoveGroup.parameters = {
  // edges of other groups
  'above a header, from below':                            { tabs: BELOW, drop: ['droppedBefore', '#H'], into: 'P', expected: 'before #H' },
  'above a header, from above':                            { tabs: ABOVE, drop: ['droppedBefore', '#H'], into: 'P', expected: 'before #H' },
  'below the last member':                                 { tabs: BELOW, drop: ['droppedAfter', 'D'], into: 'P', expected: 'after D' },
  'above the counter':                                     { tabs: BELOW, collapsed: 'P', drop: ['droppedBefore', '+P'], expected: 'after D' },
  'below the counter':                                     { tabs: BELOW, collapsed: 'P', drop: ['droppedAfter', '+P'], expected: 'after D' },
  'below the active tab of a collapsed group, from below': { tabs: BELOW, collapsed: 'P', drop: ['droppedAfter', 'B'], into: 'P', expected: 'after D' },
  'below the active tab of a collapsed group, from above': { tabs: ABOVE, collapsed: 'P', drop: ['droppedAfter', 'C'], into: 'P', expected: 'after D' },
  'above the counter, from above':                         { tabs: ABOVE, collapsed: 'P', drop: ['droppedBefore', '+P'], expected: 'after D' },
  'below the counter, from above':                         { tabs: ABOVE, collapsed: 'P', drop: ['droppedAfter', '+P'], expected: 'after D' },
  'above a header below a collapsed group':                { tabs: BELOW, collapsed: 'P', drop: ['droppedBefore', '#H'], into: 'P', expected: 'before #H' },
  'below a collapsed group':                               { tabs: BELOW, collapsed: 'P', drop: ['droppedAfter', '#P'], expected: 'after #P' },
  'below a collapsed tree at the end of a group':          {
    tabs: `
      A group=P
      B group=P subtree-collapsed
        C group=P collapsed
      X group=G
    `,
    drop:     ['droppedAfter', 'B'],
    into:     'P',
    expected: 'after C',
  },
  'below an expanded tree at the end of a group': {
    tabs: `
      A group=P
      B group=P
        C group=P
      X group=G
    `,
    drop:     ['droppedAfter', 'B'],
    into:     'P',
    expected: 'before A',
  },
  'below a split view at the end of a group': {
    tabs: `
      A group=P
      B group=P split=1
      C group=P split=1
      X group=G
    `,
    drop:     ['droppedAfter', 'B'],
    into:     'P',
    expected: 'after C',
  },
  // in the middle of other groups
  'below a header, from below':                    { tabs: BELOW, drop: ['droppedAfter', '#P'], into: 'P', expected: 'before B' },
  'below a header, from above':                    { tabs: ABOVE, drop: ['droppedAfter', '#P'], into: 'P', expected: 'after D' },
  'above the first member, from below':            { tabs: BELOW, drop: ['droppedBefore', 'B'], into: 'P', expected: 'before B' },
  'below the first member, from below':            { tabs: BELOW, drop: ['droppedAfter', 'B'], into: 'P', expected: 'before B' },
  'below the first member, from above':            { tabs: ABOVE, drop: ['droppedAfter', 'B'], into: 'P', expected: 'after D' },
  'above the last member, from below':             { tabs: BELOW, drop: ['droppedBefore', 'D'], into: 'P', expected: 'before B' },
  'above the last member, from above':             { tabs: ABOVE, drop: ['droppedBefore', 'D'], into: 'P', expected: 'after D' },
  // itself
  'above its own header':                          { tabs: BELOW, drop: ['droppedBefore', '#G'], into: 'H', expected: null },
  'above its own counter':                         { tabs: BELOW, collapsed: 'G', drop: ['droppedBefore', '+G'], expected: null },
  'below its own counter':                         { tabs: BELOW, collapsed: 'G', drop: ['droppedAfter', '+G'], expected: null },
  // ungrouped tabs
  'above a tab without tree':                      { tabs: TREES_BELOW, drop: ['droppedBefore', 'A'], expected: 'before A' },
  'below a tab without tree':                      { tabs: TREES_BELOW, drop: ['droppedAfter', 'A'], expected: 'after A' },
  'above the root of a tree':                      { tabs: TREES_ABOVE, drop: ['droppedBefore', 'B'], expected: 'before B' },
  'below the root of a tree':                      { tabs: TREES_BELOW, drop: ['droppedAfter', 'B'], expected: 'after E' },
  'above a child, from below':                     { tabs: TREES_BELOW, drop: ['droppedBefore', 'E'], expected: 'before B' },
  'above a child, from above':                     { tabs: TREES_ABOVE, drop: ['droppedBefore', 'E'], expected: 'after E' },
  'below a child, from below':                     { tabs: TREES_BELOW, drop: ['droppedAfter', 'C'], expected: 'before B' },
  'below a grandchild, from above':                { tabs: TREES_ABOVE, drop: ['droppedAfter', 'D'], expected: 'after E' },
  'below the last child, from below':              { tabs: TREES_BELOW, drop: ['droppedAfter', 'E'], expected: 'after E' },
  // the blank area of the sidebar
  'blank area below a tree':                       { tabs: `X group=G\nA\n  B\n    C`, drop: ['insertAfter', 'A'], expected: 'after C' },
  'blank area above a tab':                        { tabs: TREES_BELOW, drop: ['insertBefore', 'A'], expected: 'before A' },
  'blank area above a child':                      { tabs: TREES_BELOW, drop: ['insertBefore', 'E'], expected: 'before B' },
  'blank area below a member':                     { tabs: `X group=G\nA group=P\nB group=P`, drop: ['insertAfter', 'A'], expected: 'after B' },
  'blank area below the counter':                  { tabs: ABOVE, collapsed: 'H', drop: ['insertAfter', '+H'], expected: 'after F' },
  'blank area above a header':                     { tabs: `A group=P\nB group=P\nX group=G`, drop: ['insertBefore', '#P'], expected: 'before A' },
  'blank area below itself':                       { tabs: BELOW, drop: ['insertAfter', 'Y'], expected: null },
  'blank area below its own counter':              { tabs: BELOW, collapsed: 'G', drop: ['insertAfter', '+G'], expected: null },
  // pinned tabs
  'above a pinned tab':                            { tabs: `P pinned\nQ pinned\nA\nX group=G`, drop: ['droppedBefore', 'P'], expected: 'before A' },
  'below a pinned tab':                            { tabs: `P pinned\nQ pinned\nA\nX group=G`, drop: ['droppedAfter', 'P'], expected: 'before A' },
  'on a pinned tab':                               { tabs: `P pinned\nQ pinned\nA\nX group=G`, drop: ['droppedOn', 'P'], expected: 'before A' },
  'above a pinned tab followed by itself':         { tabs: `P pinned\nX group=G\nA`, drop: ['droppedBefore', 'P'], expected: null },
  'above a pinned tab followed by another group':  { tabs: `P pinned\nA group=P\nX group=G`, drop: ['droppedBefore', 'P'], expected: 'before A' },
  'blank area above a pinned tab':                 { tabs: `P pinned\nA\nX group=G`, drop: ['insertBefore', 'P'], expected: 'before A' },
  'on a pinned tab in a window without other tab': { otherWindow: SMALLER_INDICES, tabs: `P pinned\nQ pinned`, drop: ['droppedBefore', 'P'], expected: 'after Q' },
  // no hint: all members are closed after the drop
  'on the header of an emptied group':             {
    tabs:     BELOW,
    drop:     ['droppedOn', '#P'],
    into:     'P',
    prepare:  emptyP,
    expected: null,
  },
  'above the counter of an emptied group': {
    tabs:      BELOW,
    collapsed: 'P',
    drop:      ['droppedBefore', '+P'],
    prepare:   emptyP,
    expected:  null,
  },
  'below a member of an emptied group': { tabs: BELOW, drop: ['droppedAfter', 'B'], into: 'P', prepare: emptyP, expected: 'after B' },
  'above a child in an emptied group':  {
    tabs: `
      X group=G
      A group=P
        B group=P
        C group=P
    `,
    drop:     ['droppedBefore', 'C'],
    into:     'P',
    prepare:  emptyP,
    expected: 'before C',
  },
  // the group is removed, but the tab is not updated yet
  'below a member of an untracked group': {
    tabs:     BELOW,
    drop:     ['droppedAfter', 'B'],
    prepare:  w => TabGroup.untrack(w.groups.P.id),
    expected: 'after B',
  },
  // from another window: always above the target to be avoided
  ...Object.fromEntries(Object.entries({ smaller: SMALLER_INDICES, larger: LARGER_INDICES }).flatMap(([size, otherWindow]) => [
    [`below the first member, from another window with ${size} indices`, { otherWindow, tabs: DESTINATION, drop: ['droppedAfter', 'B'], into: 'P', expected: 'before B' }],
    [`above the last member, from another window with ${size} indices`,  { otherWindow, tabs: DESTINATION, drop: ['droppedBefore', 'C'], into: 'P', expected: 'before B' }],
    [`below the last member, from another window with ${size} indices`,  { otherWindow, tabs: DESTINATION, drop: ['droppedAfter', 'C'], into: 'P', expected: 'after C' }],
    [`above the counter, from another window with ${size} indices`,      { otherWindow, tabs: DESTINATION, collapsed: 'P', drop: ['droppedBefore', '+P'], expected: 'after C' }],
    [`below the counter, from another window with ${size} indices`,      { otherWindow, tabs: DESTINATION, collapsed: 'P', drop: ['droppedAfter', '+P'], expected: 'after C' }],
    [`below a child, from another window with ${size} indices`,          { otherWindow, tabs: DESTINATION, drop: ['droppedAfter', 'E'], expected: 'before D' }],
    [`above a child, from another window with ${size} indices`,          { otherWindow, tabs: DESTINATION, drop: ['droppedBefore', 'F'], expected: 'before D' }],
  ])),
};

function emptyP({ windowId, groups }) {
  for (const tab of groups.P.$TST.members) {
    TabsStore.removeNativelyGroupedTab(tab, windowId);
  }
}
