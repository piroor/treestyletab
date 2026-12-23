/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
'use strict';

import {
  log as internalLogger,
  wait,
  configs,
  shouldApplyAnimation,
} from '/common/common.js';
import * as ApiTabs from '/common/api-tabs.js';
import * as TabsStore from '/common/tabs-store.js';
import * as TreeBehavior from '/common/tree-behavior.js';

import { Tab, TabGroup, TreeItem } from '/common/TreeItem.js';

import * as Tree from './tree.js';

function log(...args) {
  internalLogger('background/native-tab-groups', ...args);
}

export const internallyMovingNativeTabGroups = new Map();

// tab.groupId tracked by TST can be expired: Firefox doesn't notify
// tabs.onUpdated for a tab which joined a group by being moved from another
// window. And there is no notification for a tab not changed by
// browser.tabs.group()/ungroup(), so we must not wait for it.
// See also: https://github.com/piroor/treestyletab/issues/4011
async function filterTabsByNativeGroupId(tabs, filter) {
  const nativeTabs = await Promise.all(tabs.map(
    tab => browser.tabs.get(tab.id)
      .catch(ApiTabs.createErrorHandler(ApiTabs.handleMissingTabError))
  ));
  return tabs.filter((_tab, index) => nativeTabs[index] && filter(nativeTabs[index].groupId));
}

export async function addTabsToGroup(tabs, groupIdOrProperties) {
  const initialGroupId = typeof groupIdOrProperties == 'number' ? groupIdOrProperties : null;
  const groupId = await addTabsToGroupInternal(tabs, groupIdOrProperties);
  const created = groupId != initialGroupId;
  return { groupId, created };
}
async function addTabsToGroupInternal(tabs, groupIdOrProperties) {
  let groupId = typeof groupIdOrProperties == 'number' ? groupIdOrProperties : null;
  //tabs = SplitView.populateTabs(tabs);
  const tabsToGrouped = await filterTabsByNativeGroupId(tabs, nativeGroupId => nativeGroupId != groupId);
  if (tabsToGrouped.length == 0 ||
      // it can be closed just before grouping
      (groupIdOrProperties?.requiredTab &&
       !tabsToGrouped.includes(groupIdOrProperties.requiredTab))) {
    return groupId;
  }

  log('addTabsToGroupInternal ', tabsToGrouped, groupId, groupIdOrProperties);

  const pinnedTabs = tabsToGrouped.filter(tab => tab.pinned);
  if (pinnedTabs.length > 0) {
    await Promise.all(
      pinnedTabs.map(
        tab => browser.tabs.update(tab.id, { pinned: false })
          .catch(ApiTabs.createErrorHandler(ApiTabs.handleMissingTabError))
      )
    );
  }

  const windowId = tabsToGrouped[0].windowId;
  const structure = TreeBehavior.getTreeStructureFromTabs(tabsToGrouped);

  await Tree.detachTabsFromTree(tabsToGrouped, {
    fromParent: true,
    partial:    true,
  });

  const { promisedGrouped, finish } = waitUntilGrouped(tabsToGrouped, {
    groupId,
    windowId,
  });
  try {
    log('addTabsToGroupInternal: group tabs!');
    try {
      groupId = await browser.tabs.group({
        groupId,
        tabIds: tabsToGrouped.map(tab => tab.id),
        ...(groupId ? {} : {
          createProperties: {
            windowId, // We must specify the window ID explicitly, otherwise tabs moved across windows may be reverted and grouped in the old window!
          },
        })
      });
    }
    catch(error) {
      // restore the tree detached to group tabs
      await Tree.applyTreeStructureToTabs(tabsToGrouped, structure, {
        broadcast: true
      });
      if (!groupId ||
          !error.message.includes('No group with id'))
        throw error;
      log('addTabsToGroupInternal: the group has been removed ', groupId);
      return -1;
    }
    // The timeout is a failsafe for missing notifications.
    await Promise.race([
      promisedGrouped,
      wait(configs.nativeTabGroupModificationDetectionTimeoutAfterTabMove),
    ]);
  }
  finally {
    finish();
  }
  const group = TabGroup.get(groupId);
  log('addTabsToGroupInternal: => ', group);

  const livingTabs = tabsToGrouped.filter(tab => TabsStore.ensureLivingItem(tab));
  if (livingTabs.length == 0) { // all tabs are closed while waiting, so the group also has gone
    return groupId;
  }

  for (const tab of livingTabs) {
    TabsStore.addNativelyGroupedTab(tab, windowId);
  }

  if (groupIdOrProperties &&
      typeof groupIdOrProperties == 'object') {
    log('addTabsToGroupInternal: applying group properties');
    const updateProperties = {};
    if ('title' in groupIdOrProperties) {
      updateProperties.title = groupIdOrProperties.title;
    }
    if ('color' in groupIdOrProperties) {
      updateProperties.color = groupIdOrProperties.color;
    }
    if ('collapsed' in groupIdOrProperties) {
      updateProperties.collapsed = groupIdOrProperties.collapsed;
    }
    await browser.tabGroups.update(groupId, updateProperties);
  }

  await rejectGroupFromTree(group);

  log('addTabsToGroupInternal: applying tree structure');
  await Tree.applyTreeStructureToTabs(tabsToGrouped, structure, {
    broadcast: true
  });

  return groupId;
}

export async function rejectGroupFromTree(group) {
  if (!group) {
    return;
  }
  group = TabGroup.get(group.id);
  if (!group?.$TST) {
    log('rejectGroupFromTree: failed to reject untracked group');
    return;
  }

  const firstMember = group.$TST.firstMember;
  const lastMember  = group.$TST.lastMember;
  const prevTab = firstMember?.$TST.previousTab;
  const nextTab = lastMember?.$TST.nextTab;
  const rootTab = prevTab?.$TST.rootTab;
  if (!prevTab ||
      !nextTab ||
      prevTab.groupId != nextTab.groupId ||
      prevTab.groupId != -1 ||
      rootTab != nextTab.$TST.rootTab) {
    log('rejectGroupFromTree: no need to reject from tree');
    return;
  }

  log('rejectGroupFromTree ', group.id);
  await Tree.detachTabsFromTree(group.$TST.members, {
    fromParent: true,
    partial:    true,
  });

  // The group is in a middle of a tree. We need to move the new group away from the tree.
  const lastDescendant = rootTab.$TST.lastDescendant;
  if (firstMember.index - rootTab.index <= lastDescendant.index - lastMember.index) { // move above the tree
    log('rejectGroupFromTree: move ', group.id, ' before ', rootTab.id);
    await moveGroupBefore(group, rootTab);
  }
  else { // move below the tree
    log('rejectGroupFromTree: move ', group.id, ' after ', lastDescendant.id);
    await moveGroupAfter(group, lastDescendant);
  }
}

function waitUntilGrouped(tabs, { groupId, windowId } = {}) {
  const toBeGroupedIds = tabs.map(tab => tab.id);
  const win = TabsStore.windows.get(windowId || tabs[0].windowId);

  for (const tab of tabs) {
    win.internallyMovingTabsForUpdatedNativeTabGroups.add(tab.id);
    win.trackInternalMoving(tab.id, -1);
  }

  let onUpdated = null;
  let onGroupCreated = null;
  const { promisedMoved, finish: finishMoved } = waitUntilMoved(tabs, win.id)
  const promisedGrouped = new Promise((resolve, _reject) => {
    if (!groupId) {
      onGroupCreated = group => {
        groupId = group.id;
        browser.tabGroups.onCreated.removeListener(onGroupCreated);
      };
      browser.tabGroups.onCreated.addListener(onGroupCreated);
    }
    const toBeGroupedIdsSet = new Set(toBeGroupedIds);
    onUpdated = (tabId, changeInfo, _tab) => {
      if (changeInfo.groupId == groupId) {
        toBeGroupedIdsSet.delete(tabId);
        win.internallyMovingTabsForUpdatedNativeTabGroups.delete(tabId);
      }
      if (toBeGroupedIdsSet.size == 0) {
        resolve();
      }
    };
    browser.tabs.onUpdated.addListener(onUpdated, { properties: ['groupId'] });
  });

  const finish = () => {
    if (finish.done) {
      return;
    }
    browser.tabs.onUpdated.removeListener(onUpdated);
    if (onGroupCreated) {
      browser.tabGroups.onCreated.removeListener(onGroupCreated);
    }
    finishMoved();
    for (const tab of tabs) {
      win.internallyMovingTabsForUpdatedNativeTabGroups.delete(tab.id);
      win.clearInternalMoving(tab.id);
    }
    finish.done = true;
  };

  return {
    promisedGrouped: Promise.all([
      promisedGrouped,
      Promise.race([
        promisedMoved,
        wait(configs.nativeTabGroupModificationDetectionTimeoutAfterTabMove),
      ]),
    ]),
    finish,
  };
}

export async function removeTabsFromGroup(tabs) {
  const tabsToBeUngrouped = await filterTabsByNativeGroupId(tabs, nativeGroupId => nativeGroupId != -1);
  if (tabsToBeUngrouped.length == 0) {
    return;
  }
  const win = TabsStore.windows.get(tabsToBeUngrouped[0].windowId);
  for (const tab of tabsToBeUngrouped) {
    win.internallyMovingTabsForUpdatedNativeTabGroups.add(tab.id);
    win.trackInternalMoving(tab.id, -1);
  }
  const toBeUngroupedIds = tabsToBeUngrouped.map(tab => tab.id);
  let onUpdated = null;
  const promisedUngrouped = new Promise((resolve, _reject) => {
    const toBeUngroupedIdsSet = new Set(toBeUngroupedIds);
    onUpdated = (tabId, changeInfo, _tab) => {
      if (changeInfo.groupId == -1) {
        toBeUngroupedIdsSet.delete(tabId);
        win.internallyMovingTabsForUpdatedNativeTabGroups.delete(tabId);
      }
      if (toBeUngroupedIdsSet.size == 0) {
        resolve();
      }
    };
    browser.tabs.onUpdated.addListener(onUpdated, { properties: ['groupId'] });
  });
  try {
    await browser.tabs.ungroup(toBeUngroupedIds);
    // The timeout is a failsafe for missing notifications.
    await Promise.race([
      promisedUngrouped,
      wait(configs.nativeTabGroupModificationDetectionTimeoutAfterTabMove),
    ]);
  }
  finally {
    browser.tabs.onUpdated.removeListener(onUpdated);
    for (const tab of tabsToBeUngrouped) {
      win.internallyMovingTabsForUpdatedNativeTabGroups.delete(tab.id);
      win.clearInternalMoving(tab.id);
    }
  }
  for (const tab of tabsToBeUngrouped) {
    TabsStore.removeNativelyGroupedTab(tab, win.id);
  }
}

export async function matchTabsGrouped(tabs, groupIdOrCreateParams) {
  if (groupIdOrCreateParams == -1 ||
      // the group can be removed while tabs are being processed
      (typeof groupIdOrCreateParams == 'number' &&
       !TabGroup.get(groupIdOrCreateParams))) {
    await removeTabsFromGroup(tabs);
  }
  else {
    await addTabsToGroup(tabs, groupIdOrCreateParams);
  }
}

export async function moveGroupToNewWindow({ groupId, windowId, duplicate, left, top }) {
  log('moveGroupToNewWindow: ', groupId, windowId);
  const group     = TabGroup.get(groupId);
  const members   = group.$TST.members;
  const movedTabs = await Tree.openNewWindowFromTabs(members, { duplicate, left, top });
  await addTabsToGroupInternal(movedTabs, {
    title: group.title,
    color: group.color,
  });
}

export async function moveGroupBefore(group, insertBefore) {
  log('moveGroupBefore: ', group, insertBefore);
  const beforeCount = internallyMovingNativeTabGroups.get(group.id) || 0;
  internallyMovingNativeTabGroups.set(group.id, beforeCount + 1);

  const { promisedMoved, finish } = waitUntilMoved(group, insertBefore.windowId);
  try {
    if (insertBefore.type == TreeItem.TYPE_GROUP) {
      insertBefore = insertBefore.$TST.firstMember;
    }

    const members = group.$TST.members;
    const firstMember = group.$TST.firstMember;
    const delta = insertBefore.windowId == group.windowId && insertBefore.index > firstMember.index ? members.length : 0;
    const index = insertBefore.index - delta;
    log('moveGroupBefore: move to ', index, { delta, insertBeforeIndex: insertBefore.index });
    await browser.tabGroups.move(group.id, {
      index,
      windowId: insertBefore.windowId,
    });

    await Promise.race([
      promisedMoved,
      wait(configs.nativeTabGroupModificationDetectionTimeoutAfterTabMove).then(() => {
        if (finish.done) {
          return;
        }
      }),
    ]);
  }
  finally {
    finish();

    const afterCount = internallyMovingNativeTabGroups.get(group.id) || 0;
    if (afterCount <= 1) {
      internallyMovingNativeTabGroups.delete(group.id);
    }
    else {
      internallyMovingNativeTabGroups.set(group.id, afterCount - 1);
    }
  }
  log('moveGroupBefore: finish');
}

export async function moveGroupAfter(group, insertAfter) {
  log('moveGroupAfter: ', group, insertAfter);
  if (insertAfter.type == TreeItem.TYPE_GROUP && !insertAfter.collapsed)
    return moveGroupBefore(group, insertAfter.$TST.firstMember);

  const beforeCount = internallyMovingNativeTabGroups.get(group.id) || 0;
  internallyMovingNativeTabGroups.set(group.id, beforeCount + 1);

  const { promisedMoved, finish } = waitUntilMoved(group, insertAfter.windowId);
  try {
    if (insertAfter.type == TreeItem.TYPE_GROUP) {
      insertAfter = insertAfter.$TST.lastMember;
    }

    const members = group.$TST.members;
    const firstMember = group.$TST.firstMember;
    const delta = insertAfter.windowId == group.windowId && insertAfter.index > firstMember.index ? members.length : 0;
    const index = insertAfter.index + 1 - delta;
    log('moveGroupAfter: move to ', index, { delta, insertAfterIndex: insertAfter.index });
    await browser.tabGroups.move(group.id, {
      index,
      windowId: insertAfter.windowId,
    });

    await Promise.race([
      promisedMoved,
      wait(configs.nativeTabGroupModificationDetectionTimeoutAfterTabMove).then(() => {
        if (finish.done) {
          return;
        }
      }),
    ]);
  }
  finally {
    finish();

    const afterCount = internallyMovingNativeTabGroups.get(group.id) || 0;
    if (afterCount <= 1) {
      internallyMovingNativeTabGroups.delete(group.id);
    }
    else {
      internallyMovingNativeTabGroups.set(group.id, afterCount - 1);
    }
  }
  log('moveGroupAfter: finish');
}

export function waitUntilMoved(groupOrMembers, destinationWindowId) {
  const members = Array.isArray(groupOrMembers) ?
    groupOrMembers :
    groupOrMembers.$TST.members;
  const win = TabsStore.windows.get(destinationWindowId || members[0].windowId);
  const toBeMovedTabs = new Set();
  for (const tab of members) {
    toBeMovedTabs.add(tab.id);
    win.trackInternalMoving(tab.id, -1);
  }
  let onTabMoved;
  const promisedMoved = new Promise((resolve, _reject) => {
    onTabMoved = (tabId, _moveInfo) => {
      if (toBeMovedTabs.has(tabId)) {
        toBeMovedTabs.delete(tabId);
      }
      if (toBeMovedTabs.size == 0) {
        log('waitUntilMoved: all members have been moved');
        resolve();
      }
    };
    browser.tabs.onMoved.addListener(onTabMoved);
  });
  const finish = () => {
    if (finish.done) {
      return;
    }
    browser.tabs.onMoved.removeListener(onTabMoved);
    for (const tab of members) {
      win.clearInternalMoving(tab.id);
    }
    finish.done = true;
  };
  return {
    promisedMoved: promisedMoved.then(finish),
    finish,
  };
}


function reserveToMaintainTreeForGroup(groupId, options = {}) {
  let timer = reserveToMaintainTreeForGroup.delayed.get(groupId);
  if (timer)
    clearTimeout(timer);
  if (options.justNow || !shouldApplyAnimation()) {
    const group = TabGroup.get(groupId);
    rejectGroupFromTree(group);
  }
  timer = setTimeout(() => {
    reserveToMaintainTreeForGroup.delayed.delete(groupId);
    const group = TabGroup.get(groupId);
    rejectGroupFromTree(group);
  }, configs.nativeTabGroupModificationDetectionTimeoutAfterTabMove);
  reserveToMaintainTreeForGroup.delayed.set(groupId, timer);
}
reserveToMaintainTreeForGroup.delayed = new Map();

export async function startToMaintainTree() {
  // fixup mismatched tree structure and tab groups constructed while TST is disabled
  const groups = await browser.tabGroups.query({});
  for (const group of groups) {
    await rejectGroupFromTree(TabGroup.get(group.id));
  }

  // after all we start tracking of dynamic changes of tab groups

  browser.tabGroups.onMoved.addListener(group => {
    group = TabGroup.get(group.id);
    if (!group) {
      return;
    }
    log('detected tab group move: ', group);
    const internalMoveCount = internallyMovingNativeTabGroups.get(group.id);
    if (internalMoveCount) {
      log(' => ignore internal move ', internalMoveCount);
      return;
    }
    reserveToMaintainTreeForGroup(group.id);
  });

  Tab.onNativeGroupModified.addListener(tab => {
    const win = TabsStore.windows.get(tab.windowId);
    if (win.internallyMovingTabsForUpdatedNativeTabGroups.has(tab.id)) {
      return;
    }
    reserveToMaintainTreeForGroup(tab.groupId);
  });
}

Tree.onSubtreeCollapsedStateChanged.addListener((tab, { collapsed }) => {
  if (collapsed ||
      !tab.groupId ||
      tab.groupId == -1 ||
      !configs.expandNativeTabGroupByMemberTreeExpansion)
    return;

  browser.tabGroups.update(tab.groupId, { collapsed: false });
});
