/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
'use strict';

import {
  configs
} from '/common/common.js';
import { is /*, ok, ng*/ } from './assert.js';
//import { Tab } from '/common/TreeItem.js';

import * as Constants from '/common/constants.js';
import * as Utils from './utils.js';

let win;

export async function setup() {
  await Utils.setConfigs({
    treatTreeAsExpandedOnClosedWithNoSidebar: false,
  });
  win = await browser.windows.create();
}

export async function teardown() {
  await browser.windows.remove(win.id);
  win = null;
}


export async function testInheritMutedState() {
  await Utils.setConfigs({
    spreadMutedStateOnlyToSoundPlayingTabs: false
  });

  let tabs = await Utils.prepareTabsInWindow(
    { A: { index: 1 },
      B: { index: 2, openerTabId: 'A' },
      C: { index: 3, openerTabId: 'B' },
      D: { index: 4, openerTabId: 'C' } },
    win.id,
    [ 'A',
      'A => B',
      'A => B => C',
      'A => B => C => D' ]
  );
  {
    const { A, B, C, D } = tabs;
    is([false, false, false, false],
       [A, B, C, D].map(tab => tab.$TST.muted),
       'initially all tab must be unmuted');
    is([false, false, false, false],
       [A, B, C, D].map(tab => tab.$TST.maybeMuted),
       'initially all tab must not inherit muted status');
  }

  await browser.tabs.update(tabs.C.id, { muted: true });
  await Utils.settle();

  tabs = await Utils.refreshTabs(tabs);
  {
    const { A, B, C, D } = tabs;
    is([false, false, true, false],
       [A, B, C, D].map(tab => tab.$TST.muted),
       'only muted tab must have muted status');
    is([true, true, true, false],
       [A, B, C, D].map(tab => tab.$TST.maybeMuted),
       'ancestors must inherit "muted" state from descendant');
  }

  //await Promise.all(
  //  [tabs.B.id, tabs.C.id, tabs.D.id].map(id =>
  //    browser.tabs.update(id, { audible: true }))
  //);

  await browser.tabs.update(tabs.C.id, { muted: false });
  await browser.runtime.sendMessage({
    type:  'treestyletab:api:collapse-tree',
    tabId: tabs.B.id
  });
  await Utils.settle();
  await browser.tabs.update(tabs.B.id, { muted: true });
  await Utils.settle();
  tabs = await Utils.refreshTabs(tabs);
  {
    const { A, B, C, D } = tabs;
    is([false, true, true, true],
       [A, B, C, D].map(tab => tab.$TST.muted),
       'collapsed descendants must be muted too');
  }
  await browser.tabs.update(tabs.B.id, { muted: false });
  await Utils.settle();
  tabs = await Utils.refreshTabs(tabs);
  {
    const { A, B, C, D } = tabs;
    is([false, false, false, false],
       [A, B, C, D].map(tab => tab.$TST.muted),
       'collapsed descendants must be unmuted too');
  }
}

// https://github.com/piroor/treestyletab/issues/2273
export async function testIgnoreCreatingTabsOnTreeStructureAutoFix() {
  await Utils.setConfigs({
    autoGroupNewTabs: false
  });

  let tabs = await Utils.prepareTabsInWindow(
    { A: { index: 1 },
      B: { index: 2, openerTabId: 'A' },
      C: { index: 3, openerTabId: 'B' } },
    win.id,
    [ 'A',
      'A => B',
      'A => B => C' ]
  );

  const newTabs = await Utils.doAndGetNewTabs(async () => {
    await Promise.all([
      browser.tabs.create({ windowId: win.id }),
      browser.tabs.create({ windowId: win.id })
    ]);
  }, { windowId: win.id });
  tabs.D = newTabs[0];
  tabs.E = newTabs[1];

  tabs = await Utils.refreshTabs(tabs);
  {
    const { A, B, C, D, E } = tabs;
    is([
      `${A.id}`,
      `${A.id} => ${B.id}`,
      `${A.id} => ${B.id} => ${C.id}`,
      `${D.id}`,
      `${E.id}`
    ], Utils.treeStructure([A, B, C, D, E]),
       'new tabs opened in a time must not be attached');
  }
}

export async function testNearestLoadedTabInTree() {
  // * A
  // * B
  //   * C
  //     * D
  //   * E
  //     * F
  //       * G
  //     * H <= test target
  //       * I
  //     * J
  //       * K
  //   * L
  //     * M
  // * N
  let tabs = await Utils.prepareTabsInWindow(
    { A: { index: 1 },
      B: { index: 2 },
      C: { index: 3, openerTabId: 'B' },
      D: { index: 4, openerTabId: 'C' },
      E: { index: 5, openerTabId: 'B' },
      F: { index: 6, openerTabId: 'E' },
      G: { index: 7, openerTabId: 'F' },
      H: { index: 8, openerTabId: 'E' },
      I: { index: 9, openerTabId: 'H' },
      J: { index: 10, openerTabId: 'E' },
      K: { index: 11, openerTabId: 'J' },
      L: { index: 12, openerTabId: 'B' },
      M: { index: 13, openerTabId: 'L' },
      N: { index: 14 } },
    win.id,
    [ 'A',
      'B',
      'B => C',
      'B => C => D',
      'B => E',
      'B => E => F',
      'B => E => F => G',
      'B => E => H',
      'B => E => H => I',
      'B => E => J',
      'B => E => J => K',
      'B => L',
      'B => L => M',
      'N' ]
  );
  await browser.tabs.update(tabs.H.id, { active: true });
  await browser.tabs.discard([
    tabs.A.id,
    tabs.B.id,
    tabs.C.id,
    tabs.D.id,
    tabs.E.id,
    tabs.F.id,
    tabs.G.id,
    tabs.I.id,
    tabs.J.id,
    tabs.K.id,
    tabs.L.id,
    tabs.M.id
  ]);
  await Utils.settle();
  tabs = await Utils.refreshTabs(tabs);
  await Utils.settle();

  const tabNameById = {};
  const promisedExpanded = [];
  for (const name of Object.keys(tabs)) {
    tabNameById[tabs[name].id] = name;
    promisedExpanded.push(browser.runtime.sendMessage({
      type:  'treestyletab:api:expand-tree',
      tabId: tabs[name].id
    }));
  }
  await Promise.all(promisedExpanded);

  is(null,
     tabs.H.$TST.nearestLoadedTabInTree &&
       tabNameById[tabs.H.$TST.nearestLoadedTabInTree.id],
     'No tab should be found');
  is('N', tabNameById[tabs.H.$TST.nearestLoadedTab.id],
     'Next root tab should be found');

  const followingTabs = [
    tabs.I,
    tabs.J,
    tabs.K,
    tabs.L,
    tabs.M
  ];
  let lastTab;
  for (let i = 0; i < followingTabs.length - 1; i++) {
    const nextTab = followingTabs[i];
    await Promise.all([
      lastTab && browser.tabs.discard(lastTab.id),
      browser.tabs.reload(nextTab.id)
    ]);
    await Utils.settle();
    tabs = await Utils.refreshTabs(tabs);
    is(tabNameById[nextTab.id],
       tabs.H.$TST.nearestLoadedTabInTree &&
         tabNameById[tabs.H.$TST.nearestLoadedTabInTree.id],
       'A following loaded tab in the tree should be found');
    is(tabNameById[nextTab.id],
       tabs.H.$TST.nearestLoadedTab &&
         tabNameById[tabs.H.$TST.nearestLoadedTab.id],
       'A following loaded tab should be found');
    lastTab = nextTab;
  }
  await browser.tabs.discard([lastTab.id, tabs.N.id]);

  const precedingTabs = [
    tabs.B,
    tabs.C,
    tabs.D,
    tabs.E,
    tabs.F,
    tabs.G
  ].reverse();
  lastTab = null;
  for (let i = 0; i < precedingTabs.length - 1; i++) {
    const nextTab = precedingTabs[i];
    await Promise.all([
      lastTab && browser.tabs.discard(lastTab.id),
      browser.tabs.reload(nextTab.id)
    ]);
    await Utils.settle();
    tabs = await Utils.refreshTabs(tabs);
    is(tabNameById[nextTab.id],
       tabs.H.$TST.nearestLoadedTabInTree &&
         tabNameById[tabs.H.$TST.nearestLoadedTabInTree.id],
       'A preceding loaded tab in the tree should be found');
    is(tabNameById[nextTab.id],
       tabs.H.$TST.nearestLoadedTab &&
         tabNameById[tabs.H.$TST.nearestLoadedTab.id],
       'A preceding loaded tab should be found');
    lastTab = nextTab;
  }
}


async function prepareRelatedTabsToTestInsertionPosition() {
  // wait until timeout the special timer which prevents grouping of new tabs
  await Utils.wait(configs.tabBunchesDetectionDelayOnNewWindow);
  await Utils.setConfigs({
    insertDroppedTabsAt:        Constants.kINSERT_END,
    simulateSelectOwnerOnClose: false
  });

  const windowId = win.id;
  const active = false;
  const [A, B, C] = await Utils.waitUntilAllTabChangesFinished(async () => {
    const A = await browser.tabs.create({ windowId, active: true, url: 'about:blank?A' });
    const B = await browser.tabs.create({ windowId, openerTabId: A.id, active, url: 'about:blank?B' });
    const C = await browser.tabs.create({ windowId, openerTabId: A.id, active, url: 'about:blank?C' });
    return [A, B, C];
  }, {
    open:    3,
    timeout: 3000,
  });

  await browser.tabs.update(B.id, { active: true });
  await Utils.settle();
  const [B1, B2] = await Utils.waitUntilAllTabChangesFinished(async () => {
    const B1 = await browser.tabs.create({ windowId, openerTabId: B.id, active, url: 'about:blank?B1' });
    const B2 = await browser.tabs.create({ windowId, openerTabId: B.id, active, url: 'about:blank?B2' });
    return [B1, B2];
  }, {
    open:    2,
    timeout: 3000,
  });

  await Utils.settle(); // this is required to prevent tabs.onActivated is processed before B1 and B2 are attached to B
  await browser.tabs.update(C.id, { active: true });
  await Utils.settle();
  const [C1, C2] = await Utils.waitUntilAllTabChangesFinished(async () => {
    const C1 = await browser.tabs.create({ windowId, openerTabId: C.id, active, url: 'about:blank?C1' });
    const C2 = await browser.tabs.create({ windowId, openerTabId: C.id, active, url: 'about:blank?C2' });
    return [C1, C2];
  }, {
    open:    2,
    timeout: 3000,
  });

  await Utils.settle(); // this is required to prevent tabs.onActivated is processed before C1 and C2 are attached to C
  await browser.tabs.update(A.id, { active: true });
  await Utils.settle();
  const [D, E] = await Utils.waitUntilAllTabChangesFinished(async () => {
    const D = await browser.tabs.create({ windowId, openerTabId: A.id, active, url: 'about:blank?D' });
    const E = await browser.tabs.create({ windowId, openerTabId: A.id, active, url: 'about:blank?E' });
    return [D, E];
  }, {
    open:    2,
    timeout: 3000,
  });

  await Utils.settle();
  return Utils.refreshTabs({ A, B, B1, B2, C, C1, C2, D, E });
}

export async function testInsertNewChildAt_insertAtTop() {
  await Utils.setConfigs({
    insertNewChildAt:            Constants.kINSERT_END,
    autoAttachOnOpenedWithOwner: Constants.kNEWTAB_OPEN_AS_CHILD_TOP,
  });

  const tabs = await prepareRelatedTabsToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E } = tabs;
  is([
    `${A.id}`,
    `${A.id} => ${E.id}`,
    `${A.id} => ${D.id}`,
    `${A.id} => ${C.id}`,
    `${A.id} => ${C.id} => ${C2.id}`,
    `${A.id} => ${C.id} => ${C1.id}`,
    `${A.id} => ${B.id}`,
    `${A.id} => ${B.id} => ${B2.id}`,
    `${A.id} => ${B.id} => ${B1.id}`,
  ], Utils.treeStructure(Object.values(tabs)),
     'tabs should be opened in reversed order');
}

export async function testInsertNewChildAt_insertAtEnd() {
  await Utils.setConfigs({
    insertNewChildAt:            Constants.kINSERT_TOP,
    autoAttachOnOpenedWithOwner: Constants.kNEWTAB_OPEN_AS_CHILD_END,
  });

  const tabs = await prepareRelatedTabsToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E } = tabs;
  is([
    `${A.id}`,
    `${A.id} => ${B.id}`,
    `${A.id} => ${B.id} => ${B1.id}`,
    `${A.id} => ${B.id} => ${B2.id}`,
    `${A.id} => ${C.id}`,
    `${A.id} => ${C.id} => ${C1.id}`,
    `${A.id} => ${C.id} => ${C2.id}`,
    `${A.id} => ${D.id}`,
    `${A.id} => ${E.id}`,
  ], Utils.treeStructure(Object.values(tabs)),
     'tabs should be opened in opened order');
}

export async function testInsertNewChildAt_nextToLastRelatedTab() {
  await Utils.setConfigs({
    insertNewChildAt:            Constants.kINSERT_TOP,
    autoAttachOnOpenedWithOwner: Constants.kNEWTAB_OPEN_AS_CHILD_NEXT_TO_LAST_RELATED_TAB,
  });

  const tabs = await prepareRelatedTabsToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E } = tabs;
  is([
    `${A.id}`,
    `${A.id} => ${D.id}`,
    `${A.id} => ${E.id}`,
    `${A.id} => ${B.id}`,
    `${A.id} => ${B.id} => ${B1.id}`,
    `${A.id} => ${B.id} => ${B2.id}`,
    `${A.id} => ${C.id}`,
    `${A.id} => ${C.id} => ${C1.id}`,
    `${A.id} => ${C.id} => ${C2.id}`
  ], Utils.treeStructure(Object.values(tabs)),
     'tabs should be ordered like Firefox does');
}


async function preparePinnedTabsAndChildrenToTestInsertionPosition() {
  // wait until timeout the special timer which prevents grouping of new tabs
  await Utils.wait(configs.tabBunchesDetectionDelayOnNewWindow);
  await Utils.setConfigs({
    insertDroppedTabsAt:        Constants.kINSERT_END,
    simulateSelectOwnerOnClose: false
  });

  const windowId = win.id;
  const active = false;
  const [A, O] = await Utils.waitUntilAllTabChangesFinished(async () => {
    const A = await browser.tabs.create({ windowId, active: true, url: 'about:blank?A', pinned: true });
    const O = await browser.tabs.create({ windowId, active, url: 'about:blank?Outer' });
    return [A, O];
  }, {
    open:    2,
    timeout: 3000,
  });
  await Utils.wait(configs.tabBunchesDetectionTimeout + 250);

  const [B, C] = await Utils.waitUntilAllTabChangesFinished(async () => {
    const B = await browser.tabs.create({ windowId, openerTabId: A.id, active, url: 'about:blank?B' });
    const C = await browser.tabs.create({ windowId, openerTabId: A.id, active, url: 'about:blank?C' });
    return [B, C];
  }, {
    open:    2,
    timeout: 3000,
  });
  await Utils.wait(configs.tabBunchesDetectionTimeout + 1000);

  await browser.tabs.update(B.id, { active: true });
  await Utils.settle();
  const [B1, B2] = await Utils.waitUntilAllTabChangesFinished(async () => {
    const B1 = await browser.tabs.create({ windowId, openerTabId: B.id, active, url: 'about:blank?B1' });
    const B2 = await browser.tabs.create({ windowId, openerTabId: B.id, active, url: 'about:blank?B2' });
    return [B1, B2];
  }, {
    open:    2,
    timeout: 3000,
  });

  await Utils.settle(); // this is required to prevent tabs.onActivated is processed before B1 and B2 are attached to B
  await browser.tabs.update(C.id, { active: true });
  await Utils.settle();
  const [C1, C2] = await Utils.waitUntilAllTabChangesFinished(async () => {
    const C1 = await browser.tabs.create({ windowId, openerTabId: C.id, active, url: 'about:blank?C1' });
    const C2 = await browser.tabs.create({ windowId, openerTabId: C.id, active, url: 'about:blank?C2' });
    return [C1, C2];
  }, {
    open:    2,
    timeout: 3000,
  });

  await Utils.settle(); // this is required to prevent tabs.onActivated is processed before C1 and C2 are attached to C
  await browser.tabs.update(A.id, { active: true });
  await Utils.settle();
  const [D, E] = await Utils.waitUntilAllTabChangesFinished(async () => {
    const D = await browser.tabs.create({ windowId, openerTabId: A.id, active, url: 'about:blank?D' });
    const E = await browser.tabs.create({ windowId, openerTabId: A.id, active, url: 'about:blank?E' });
    return [D, E];
  }, {
    open:    2,
    timeout: 3000,
  });

  await Utils.wait(configs.tabBunchesDetectionTimeout + 1000);
  return Utils.refreshTabs({ A, B, B1, B2, C, C1, C2, D, E, O });
}

export async function testInsertNewTabFromPinnedTabAt_insertAtTop() {
  await Utils.setConfigs({
    insertNewChildAt:              Constants.kINSERT_END,
    autoAttachOnOpenedWithOwner:   Constants.kNEWTAB_OPEN_AS_CHILD_END,
    insertNewTabFromPinnedTabAt:   Constants.kINSERT_TOP,
    autoGroupNewTabsFromOthers:    false,
    autoGroupNewTabsFromPinned:    false,
    autoGroupNewTabsFromBookmarks: false,
  });

  const tabs = await preparePinnedTabsAndChildrenToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E, O } = tabs;
  is([
    `${A.id}`,
    `${A.id} => ${E.id}`,
    `${A.id} => ${D.id}`,
    `${A.id} => ${C.id}`,
    `${A.id} => ${C.id} => ${C1.id}`,
    `${A.id} => ${C.id} => ${C2.id}`,
    `${A.id} => ${B.id}`,
    `${A.id} => ${B.id} => ${B1.id}`,
    `${A.id} => ${B.id} => ${B2.id}`,
    `${O.id}`,
  ], Utils.treeStructure(Object.values(tabs)),
     'tabs should be placed in reversed order');
}

export async function testInsertNewTabFromPinnedTabAt_insertAtEnd() {
  await Utils.setConfigs({
    insertNewChildAt:              Constants.kINSERT_TOP,
    autoAttachOnOpenedWithOwner:   Constants.kNEWTAB_OPEN_AS_CHILD_END,
    insertNewTabFromPinnedTabAt:   Constants.kINSERT_END,
    autoGroupNewTabsFromOthers:    false,
    autoGroupNewTabsFromPinned:    false,
    autoGroupNewTabsFromBookmarks: false,
  });

  const tabs = await preparePinnedTabsAndChildrenToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E, O } = tabs;
  is([
    `${A.id}`,
    `${O.id}`,
    `${A.id} => ${B.id}`,
    `${A.id} => ${B.id} => ${B1.id}`,
    `${A.id} => ${B.id} => ${B2.id}`,
    `${A.id} => ${C.id}`,
    `${A.id} => ${C.id} => ${C1.id}`,
    `${A.id} => ${C.id} => ${C2.id}`,
    `${A.id} => ${D.id}`,
    `${A.id} => ${E.id}`,
  ], Utils.treeStructure(Object.values(tabs)),
     'tabs should be placed in opened order');
}

export async function testInsertNewTabFromPinnedTabAt_nextToLastRelatedTab() {
  await Utils.setConfigs({
    insertNewChildAt:              Constants.kINSERT_TOP,
    autoAttachOnOpenedWithOwner:   Constants.kNEWTAB_OPEN_AS_CHILD_END,
    insertNewTabFromPinnedTabAt:   Constants.kINSERT_NEXT_TO_LAST_RELATED_TAB,
    autoGroupNewTabsFromOthers:    false,
    autoGroupNewTabsFromPinned:    false,
    autoGroupNewTabsFromBookmarks: false,
  });

  const tabs = await preparePinnedTabsAndChildrenToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E, O } = tabs;
  is([
    `${A.id}`,
    `${A.id} => ${D.id}`,
    `${A.id} => ${E.id}`,
    `${A.id} => ${B.id}`,
    `${A.id} => ${B.id} => ${B1.id}`,
    `${A.id} => ${B.id} => ${B2.id}`,
    `${A.id} => ${C.id}`,
    `${A.id} => ${C.id} => ${C1.id}`,
    `${A.id} => ${C.id} => ${C2.id}`,
    `${O.id}`,
  ], Utils.treeStructure(Object.values(tabs)),
     'tabs should be palced like Firefox does');
}

export async function testInsertNewTabFromPinnedTabAt_insertAtTop_autoGroup_insertAtTopInTree() {
  await Utils.setConfigs({
    insertNewChildAt:              Constants.kINSERT_TOP,
    autoAttachOnOpenedWithOwner:   Constants.kNEWTAB_OPEN_AS_CHILD_TOP,
    insertNewTabFromPinnedTabAt:   Constants.kINSERT_TOP,
    autoGroupNewTabsFromOthers:    false,
    autoGroupNewTabsFromPinned:    true,
    autoGroupNewTabsFromBookmarks: false,
  });

  const tabs = await preparePinnedTabsAndChildrenToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E, O } = tabs;
  is([
    `${A.id}`,
    `? => ${E.id}`,
    `? => ${D.id}`,
    `? => ${C.id}`,
    `? => ${C.id} => ${C2.id}`,
    `? => ${C.id} => ${C1.id}`,
    `? => ${B.id}`,
    `? => ${B.id} => ${B2.id}`,
    `? => ${B.id} => ${B1.id}`,
    `${O.id}`,
  ], Utils.treeStructure(Object.values(tabs)),
     'group should be placed at the top');
}

export async function testInsertNewTabFromPinnedTabAt_insertAtTop_autoGroup_insertAtEndInTree() {
  await Utils.setConfigs({
    insertNewChildAt:              Constants.kINSERT_END,
    autoAttachOnOpenedWithOwner:   Constants.kNEWTAB_OPEN_AS_CHILD_END,
    insertNewTabFromPinnedTabAt:   Constants.kINSERT_TOP,
    autoGroupNewTabsFromOthers:    false,
    autoGroupNewTabsFromPinned:    true,
    autoGroupNewTabsFromBookmarks: false,
  });

  const tabs = await preparePinnedTabsAndChildrenToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E, O } = tabs;
  is([
    `${A.id}`,
    `? => ${B.id}`,
    `? => ${B.id} => ${B1.id}`,
    `? => ${B.id} => ${B2.id}`,
    `? => ${C.id}`,
    `? => ${C.id} => ${C1.id}`,
    `? => ${C.id} => ${C2.id}`,
    `? => ${D.id}`,
    `? => ${E.id}`,
    `${O.id}`,
  ], Utils.treeStructure(Object.values(tabs)),
     'group should be placed at the top');
}

export async function testInsertNewTabFromPinnedTabAt_insertAtTop_autoGroup_insertNextToLastRelatedInTree() {
  await Utils.setConfigs({
    insertNewChildAt:              Constants.kINSERT_NEXT_TO_LAST_RELATED_TAB,
    autoAttachOnOpenedWithOwner:   Constants.kNEWTAB_OPEN_AS_CHILD_NEXT_TO_LAST_RELATED_TAB,
    insertNewTabFromPinnedTabAt:   Constants.kINSERT_TOP,
    autoGroupNewTabsFromOthers:    false,
    autoGroupNewTabsFromPinned:    true,
    autoGroupNewTabsFromBookmarks: false,
  });

  const tabs = await preparePinnedTabsAndChildrenToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E, O } = tabs;
  is([
    `${A.id}`,
    `? => ${D.id}`,
    `? => ${E.id}`,
    `? => ${B.id}`,
    `? => ${B.id} => ${B1.id}`,
    `? => ${B.id} => ${B2.id}`,
    `? => ${C.id}`,
    `? => ${C.id} => ${C1.id}`,
    `? => ${C.id} => ${C2.id}`,
    `${O.id}`,
  ], Utils.treeStructure(Object.values(tabs)),
     'group should be placed at the top');
}

export async function testInsertNewTabFromPinnedTabAt_insertAtEnd_autoGroup_insertAtTopInTree() {
  await Utils.setConfigs({
    insertNewChildAt:              Constants.kINSERT_TOP,
    autoAttachOnOpenedWithOwner:   Constants.kNEWTAB_OPEN_AS_CHILD_TOP,
    insertNewTabFromPinnedTabAt:   Constants.kINSERT_END,
    autoGroupNewTabsFromOthers:    false,
    autoGroupNewTabsFromPinned:    true,
    autoGroupNewTabsFromBookmarks: false,
  });

  const tabs = await preparePinnedTabsAndChildrenToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E, O } = tabs;
  is([
    `${A.id}`,
    `${O.id}`,
    `? => ${E.id}`,
    `? => ${D.id}`,
    `? => ${C.id}`,
    `? => ${C.id} => ${C2.id}`,
    `? => ${C.id} => ${C1.id}`,
    `? => ${B.id}`,
    `? => ${B.id} => ${B2.id}`,
    `? => ${B.id} => ${B1.id}`,
  ], Utils.treeStructure(Object.values(tabs)),
     'group should be placed at the end');
}

export async function testInsertNewTabFromPinnedTabAt_insertAtEnd_autoGroup_insertAtEndInTree() {
  await Utils.setConfigs({
    insertNewChildAt:              Constants.kINSERT_END,
    autoAttachOnOpenedWithOwner:   Constants.kNEWTAB_OPEN_AS_CHILD_END,
    insertNewTabFromPinnedTabAt:   Constants.kINSERT_END,
    autoGroupNewTabsFromOthers:    false,
    autoGroupNewTabsFromPinned:    true,
    autoGroupNewTabsFromBookmarks: false,
  });

  const tabs = await preparePinnedTabsAndChildrenToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E, O } = tabs;
  is([
    `${A.id}`,
    `${O.id}`,
    `? => ${B.id}`,
    `? => ${B.id} => ${B1.id}`,
    `? => ${B.id} => ${B2.id}`,
    `? => ${C.id}`,
    `? => ${C.id} => ${C1.id}`,
    `? => ${C.id} => ${C2.id}`,
    `? => ${D.id}`,
    `? => ${E.id}`,
  ], Utils.treeStructure(Object.values(tabs)),
     'group should be placed at the end');
}

export async function testInsertNewTabFromPinnedTabAt_insertAtEnd_autoGroup_insertNextToLastRelatednTree() {
  await Utils.setConfigs({
    insertNewChildAt:              Constants.kINSERT_NEXT_TO_LAST_RELATED_TAB,
    autoAttachOnOpenedWithOwner:   Constants.kNEWTAB_OPEN_AS_CHILD_NEXT_TO_LAST_RELATED_TAB,
    insertNewTabFromPinnedTabAt:   Constants.kINSERT_END,
    autoGroupNewTabsFromOthers:    false,
    autoGroupNewTabsFromPinned:    true,
    autoGroupNewTabsFromBookmarks: false,
  });

  const tabs = await preparePinnedTabsAndChildrenToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E, O } = tabs;
  is([
    `${A.id}`,
    `${O.id}`,
    `? => ${D.id}`,
    `? => ${E.id}`,
    `? => ${B.id}`,
    `? => ${B.id} => ${B1.id}`,
    `? => ${B.id} => ${B2.id}`,
    `? => ${C.id}`,
    `? => ${C.id} => ${C1.id}`,
    `? => ${C.id} => ${C2.id}`,
  ], Utils.treeStructure(Object.values(tabs)),
     'group should be placed at the end');
}
export async function testInsertNewTabFromPinnedTabAt_nextToLastRelatedTab_autoGroup_insertAtTopInTree() {
  await Utils.setConfigs({
    insertNewChildAt:              Constants.kINSERT_TOP,
    autoAttachOnOpenedWithOwner:   Constants.kNEWTAB_OPEN_AS_CHILD_TOP,
    insertNewTabFromPinnedTabAt:   Constants.kINSERT_NEXT_TO_LAST_RELATED_TAB,
    autoGroupNewTabsFromOthers:    false,
    autoGroupNewTabsFromPinned:    true,
    autoGroupNewTabsFromBookmarks: false,
  });

  const tabs = await preparePinnedTabsAndChildrenToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E, O } = tabs;
  is([
    `${A.id}`,
    `? => ${E.id}`,
    `? => ${D.id}`,
    `? => ${C.id}`,
    `? => ${C.id} => ${C2.id}`,
    `? => ${C.id} => ${C1.id}`,
    `? => ${B.id}`,
    `? => ${B.id} => ${B2.id}`,
    `? => ${B.id} => ${B1.id}`,
    `${O.id}`,
  ], Utils.treeStructure(Object.values(tabs)),
     'group should be placed at the top');
}

export async function testInsertNewTabFromPinnedTabAt_nextToLastRelatedTab_autoGroup_insertAtEndInTree() {
  await Utils.setConfigs({
    insertNewChildAt:              Constants.kINSERT_END,
    autoAttachOnOpenedWithOwner:   Constants.kNEWTAB_OPEN_AS_CHILD_END,
    insertNewTabFromPinnedTabAt:   Constants.kINSERT_NEXT_TO_LAST_RELATED_TAB,
    autoGroupNewTabsFromOthers:    false,
    autoGroupNewTabsFromPinned:    true,
    autoGroupNewTabsFromBookmarks: false,
  });

  const tabs = await preparePinnedTabsAndChildrenToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E, O } = tabs;
  is([
    `${A.id}`,
    `? => ${B.id}`,
    `? => ${B.id} => ${B1.id}`,
    `? => ${B.id} => ${B2.id}`,
    `? => ${C.id}`,
    `? => ${C.id} => ${C1.id}`,
    `? => ${C.id} => ${C2.id}`,
    `? => ${D.id}`,
    `? => ${E.id}`,
    `${O.id}`,
  ], Utils.treeStructure(Object.values(tabs)),
     'group should be placed at the top');
}

export async function testInsertNewTabFromPinnedTabAt_nextToLastRelatedTab_autoGroup_insertNextToLastRelatedInTree() {
  await Utils.setConfigs({
    insertNewChildAt:              Constants.kINSERT_NEXT_TO_LAST_RELATED_TAB,
    autoAttachOnOpenedWithOwner:   Constants.kNEWTAB_OPEN_AS_CHILD_NEXT_TO_LAST_RELATED_TAB,
    insertNewTabFromPinnedTabAt:   Constants.kINSERT_NEXT_TO_LAST_RELATED_TAB,
    autoGroupNewTabsFromOthers:    false,
    autoGroupNewTabsFromPinned:    true,
    autoGroupNewTabsFromBookmarks: false,
  });

  const tabs = await preparePinnedTabsAndChildrenToTestInsertionPosition();
  const { A, B, B1, B2, C, C1, C2, D, E, O } = tabs;
  is([
    `${A.id}`,
    `? => ${D.id}`,
    `? => ${E.id}`,
    `? => ${B.id}`,
    `? => ${B.id} => ${B1.id}`,
    `? => ${B.id} => ${B2.id}`,
    `? => ${C.id}`,
    `? => ${C.id} => ${C1.id}`,
    `? => ${C.id} => ${C2.id}`,
    `${O.id}`,
  ], Utils.treeStructure(Object.values(tabs)),
     'group should be placed at the top');
}
