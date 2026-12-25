/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
'use strict';

import EventListenerManager from '/extlib/EventListenerManager.js';

import {
  log as internalLogger,
  dumpTab,
  wait,
  countMatched,
  configs,
  getWindowParamsFromSource,
  tryRevokeObjectURL,
  mapAndFilter,
  sanitizeForHTMLText,
} from '/common/common.js';
import * as ApiTabs from '/common/api-tabs.js';
import * as Bookmark from '/common/bookmark.js';
import * as Constants from '/common/constants.js';
import * as Permissions from '/common/permissions.js';
import * as SidebarConnection from '/common/sidebar-connection.js';
import * as TabsInternalOperation from '/common/tabs-internal-operation.js';
import * as TabsStore from '/common/tabs-store.js';
import * as TreeBehavior from '/common/tree-behavior.js';
import * as TSTAPI from '/common/tst-api.js';
import * as UserOperationBlocker from '/common/user-operation-blocker.js';

import { Tab, TabGroup, TreeItem } from '/common/TreeItem.js';

import * as NativeTabGroups from './native-tab-groups.js';
import * as SplitView from './split-view.js';
import * as TabsGroup from './tabs-group.js';
import * as TabsMove from './tabs-move.js';
import * as TabsOpen from './tabs-open.js';
import * as Tree from './tree.js';
import * as TreeTransaction from './tree-transaction.js';

import ShareQRCode from '/resources/dialog/ShareQRCode.js';

function log(...args) {
  internalLogger('background/commands', ...args);
}

export const onTabsClosing = new EventListenerManager();
export const onMoveUp      = new EventListenerManager();
export const onMoveDown    = new EventListenerManager();

let reloadingTabsCount = 0;
const queuedTabIdsToReload = [];
const pendingReloads = new Map();

function processQueuedReload() {
  log('processQueuedReload: reloadingTabsCount = ', reloadingTabsCount);
  if (configs.maxParallelReloadTabsCount > 0 &&
      reloadingTabsCount >= configs.maxParallelReloadTabsCount)
    return;

  const tabId = queuedTabIdsToReload.shift();
  if (!tabId)
    return;

  reloadingTabsCount++;

  reloadTabAndWait(tabId)
    .catch(ApiTabs.createErrorHandler(ApiTabs.handleMissingTabError))
    .finally(() => {
      reloadingTabsCount--;
      processQueuedReload();
    });

  processQueuedReload();
}

function enqueueToReload(tabId) {
  queuedTabIdsToReload.push(tabId);
  processQueuedReload();
}

function reloadTabAndWait(tabId) {
  if (pendingReloads.has(tabId))
    return pendingReloads.get(tabId);

  // It can be closed while waiting in the queue.
  if (!Tab.get(tabId))
    return Promise.resolve();

  log('reloadTabAndWait ', tabId);
  const promisedComplete = new Promise(async (resolve, reject) => {
    let needToRestore = Tab.get(tabId).discarded;
    let timeoutToReloadAfterRestored = 0;
    const cleanUp = () => {
      clearTimeout(timeoutToReloadAfterRestored);
      browser.tabs.onUpdated.removeListener(listener); // eslint-disable-line no-use-before-define
      browser.tabs.onRemoved.removeListener(onRemoved); // eslint-disable-line no-use-before-define
      pendingReloads.delete(tabId);
    };
    const onComplete = () => {
      if (timeoutToReloadAfterRestored)
        log('reloadTabAndWait: timed out ', tabId);
      cleanUp();
      resolve(Tab.get(tabId));
    };
    // A closed tab is never completely loaded.
    const onRemoved = removedTabId => {
      if (removedTabId != tabId)
        return;
      log('reloadTabAndWait: closed while reloading ', tabId);
      cleanUp();
      resolve();
    };
    const listener = (_updatedTabId, changeInfo, _tab) => {
      switch (changeInfo.status) {
        case 'complete':
          break;

        case 'loading':
          if (!needToRestore &&
              timeoutToReloadAfterRestored) {
            log('reloadTabAndWait: clear timeout and wait to reload ', tabId);
            clearTimeout(timeoutToReloadAfterRestored);
            timeoutToReloadAfterRestored = 0;
          }
        default:
          return;
      }
      if (needToRestore) {
        log('reloadTabAndWait: completely reloaded but was discarded, so it may be just a restoration, so setting timeout for ', tabId);
        needToRestore = false;
        timeoutToReloadAfterRestored = setTimeout(onComplete, configs.parallelReloadTimeoutAfterRestored);
        return;
      }
      onComplete();
    };

    browser.tabs.onUpdated.addListener(listener, { tabId });
    browser.tabs.onRemoved.addListener(onRemoved);

    try {
      await browser.tabs.reload(tabId);
    }
    catch(error) {
      cleanUp();
      reject(error);
    }
  });

  pendingReloads.set(tabId, promisedComplete);
  return promisedComplete;
}

export function requestReloadTabs(tabs) {
  if (!Array.isArray(tabs))
    tabs = [tabs];

  for (const tab of tabs) {
    enqueueToReload(tab.id);
  }
}

export function reloadTree(tabs) {
  requestReloadTabs(Tab.uniqTabsAndDescendantsSet(tabs));
}

export function reloadDescendants(rootTabs) {
  const rootTabsSet = new Set(rootTabs);
  requestReloadTabs([...Tab.uniqTabsAndDescendantsSet(rootTabs)].filter(tab => !rootTabsSet.has(tab)));
}

function isUnmuted(tab) {
  return !tab.mutedInfo || !tab.mutedInfo.muted;
}

export function toggleMuteTree(tabs) {
  const tabsToUpdate = [];
  let shouldMute = false;
  for (const tab of Tab.uniqTabsAndDescendantsSet(tabs)) {
    if (!shouldMute && isUnmuted(tab))
      shouldMute = true;
    tabsToUpdate.push(tab);
  }
  for (const tab of tabsToUpdate) {
    if (shouldMute != isUnmuted(tab))
      continue;
    browser.tabs.update(tab.id, { muted: shouldMute })
      .catch(ApiTabs.createErrorHandler(ApiTabs.handleMissingTabError));
  }
}

export function toggleMuteDescendants(rootTabs) {
  const rootTabsSet = new Set(rootTabs);
  const tabsToUpdate = [];
  let shouldMute = false;
  for (const tab of Tab.uniqTabsAndDescendantsSet(rootTabs)) {
    if (rootTabsSet.has(tab))
      continue;
    if (!shouldMute && isUnmuted(tab))
      shouldMute = true;
    tabsToUpdate.push(tab);
  }
  for (const tab of tabsToUpdate) {
    if (shouldMute != isUnmuted(tab))
      continue;
    browser.tabs.update(tab.id, { muted: shouldMute })
      .catch(ApiTabs.createErrorHandler(ApiTabs.handleMissingTabError));
  }
}

export function getUnmutedState(rootTabs) {
  let hasUnmutedTab        = false;
  let hasUnmutedDescendant = false;
  const rootTabsSet = new Set(rootTabs);
  for (const tab of Tab.uniqTabsAndDescendantsSet(rootTabs)) {
    if (!isUnmuted(tab))
      continue;
    hasUnmutedTab = true;
    if (!rootTabsSet.has(tab))
      hasUnmutedDescendant = true;
    if (hasUnmutedTab && hasUnmutedDescendant)
      break;
  }
  return { hasUnmutedTab, hasUnmutedDescendant };
}

export function getAutoplayBlockedState(rootTabs) {
  let hasAutoplayBlockedTab        = false;
  let hasAutoplayBlockedDescendant = false;
  const rootTabsSet = new Set(rootTabs);
  for (const tab of Tab.uniqTabsAndDescendantsSet(rootTabs)) {
    if (!tab.$TST.autoplayBlocked)
      continue;
    hasAutoplayBlockedTab = true;
    if (!rootTabsSet.has(tab))
      hasAutoplayBlockedDescendant = true;
    if (hasAutoplayBlockedTab && hasAutoplayBlockedDescendant)
      break;
  }
  return { hasAutoplayBlockedTab, hasAutoplayBlockedDescendant };
}

export function getMenuItemTitle(item, { multiselected, unmuted, hasUnmutedTab, hasUnmutedDescendant, sticky } = {}) {
  const muteTabSuffix        = unmuted ? 'Mute' : 'Unmute';
  const muteTreeSuffix       = hasUnmutedTab ? 'Mute' : 'Unmute';
  const muteDescendantSuffix = hasUnmutedDescendant ? 'Mute' : 'Unmute';
  const stickySuffix         = sticky ? 'Unstick' : 'Stick';
  return multiselected && (
    item[`titleMultiselected${muteTabSuffix}`] ||
    item[`titleMultiselected${muteTreeSuffix}Tree`] ||
    item[`titleMultiselected${muteDescendantSuffix}Descendant`] ||
    item[`titleMultiselected${stickySuffix}`] ||
    item.titleMultiselected
  ) || (
    item[`title${muteTabSuffix}`] ||
    item[`title${muteTreeSuffix}Tree`] ||
    item[`title${muteDescendantSuffix}Descendant`] ||
    item[`title${stickySuffix}`] ||
    item.title
  );
}

export async function closeTree(tabs) {
  tabs = Tab.uniqTabsAndDescendantsSet(tabs);
  const windowId = tabs[0].windowId;
  const canceled = (await onTabsClosing.dispatch(tabs.map(tab => tab.id), { windowId })) === false;
  if (canceled)
    return;
  tabs.reverse(); // close bottom to top!
  TabsInternalOperation.removeTabs(tabs);
}

export async function closeDescendants(rootTabs) {
  const rootTabsSet = new Set(rootTabs);
  const tabs     = Tab.uniqTabsAndDescendantsSet(rootTabs).filter(tab => !rootTabsSet.has(tab));
  const windowId = rootTabs[0].windowId;
  const canceled = (await onTabsClosing.dispatch(tabs.map(tab => tab.id), { windowId })) === false;
  if (canceled)
    return;
  tabs.reverse(); // close bottom to top!
  TabsInternalOperation.removeTabs(tabs);
}

export async function closeOthers(exceptionRoots) {
  const exceptionTabs = Tab.uniqTabsAndDescendantsSet(exceptionRoots);
  const windowId      = exceptionTabs[0].windowId;
  const tabs          = Tab.getNormalTabs(windowId, { iterator: true, reversed: true }); // except pinned or hidden tabs, close bottom to top!
  const closeTabs     = [];
  for (const tab of tabs) {
    if (!exceptionTabs.includes(tab))
      closeTabs.push(tab);
  }
  const canceled = (await onTabsClosing.dispatch(closeTabs.map(tab => tab.id), { windowId })) === false;
  if (canceled)
    return;
  TabsInternalOperation.removeTabs(closeTabs);
}

export function collapseTree(rootTabs, { recursively } = {}) {
  rootTabs = Array.isArray(rootTabs) && rootTabs || [rootTabs];
  const rootTabsSet = new Set(rootTabs);
  const tabs = (
    recursively ?
      Tab.uniqTabsAndDescendantsSet(rootTabs) :
      rootTabs
  ).filter(tab => tab.$TST.hasChild && !tab.$TST.subtreeCollapsed);
  const cache = {};
  for (const tab of tabs) {
    TSTAPI.tryOperationAllowed(
      TSTAPI.kNOTIFY_TRY_COLLAPSE_TREE_FROM_COLLAPSE_COMMAND,
      {
        tab,
        recursivelyCollapsed: !rootTabsSet.has(tab),
        // the documented name, same to one of the expand command
        recursivelyExpanded:  !rootTabsSet.has(tab),
      },
      { tabProperties: ['tab'], cache }
    ).then(allowed => {
      if (!allowed)
        return;
      Tree.collapseExpandSubtree(tab, {
        collapsed: true,
        broadcast: true
      });
    });
  }
  TSTAPI.clearCache(cache);
}

export function collapseAll(windowId) {
  const cache = {};
  for (const tab of Tab.getNormalTabs(windowId, { iterator: true })) {
    if (!tab.$TST.hasChild || tab.$TST.subtreeCollapsed)
      continue;
    TSTAPI.tryOperationAllowed(
      TSTAPI.kNOTIFY_TRY_COLLAPSE_TREE_FROM_COLLAPSE_ALL_COMMAND,
      { tab },
      { tabProperties: ['tab'], cache }
    ).then(allowed => {
      if (!allowed)
        return;
      Tree.collapseExpandSubtree(tab, {
        collapsed: true,
        broadcast: true,
      });
    });
  }
  TSTAPI.clearCache(cache);
}

export function expandTree(rootTabs, { recursively } = {}) {
  rootTabs = Array.isArray(rootTabs) && rootTabs || [rootTabs];
  const rootTabsSet = new Set(rootTabs);
  const tabs = (
    recursively ?
      Tab.uniqTabsAndDescendantsSet(rootTabs) :
      rootTabs
  ).filter(tab => tab.$TST.hasChild && tab.$TST.subtreeCollapsed);
  const cache = {};
  for (const tab of tabs) {
    TSTAPI.tryOperationAllowed(
      TSTAPI.kNOTIFY_TRY_EXPAND_TREE_FROM_EXPAND_COMMAND,
      {
        tab,
        recursivelyExpanded: !rootTabsSet.has(tab),
      },
      { tabProperties: ['tab'], cache }
    ).then(allowed => {
      if (!allowed)
        return;
      Tree.collapseExpandSubtree(tab, {
        collapsed: false,
        broadcast: true,
      });
    });
  }
  TSTAPI.clearCache(cache);
}

export function expandAll(windowId) {
  const cache = {};
  for (const tab of Tab.getNormalTabs(windowId, { iterator: true })) {
    if (!tab.$TST.hasChild || !tab.$TST.subtreeCollapsed)
      continue;
    TSTAPI.tryOperationAllowed(
      TSTAPI.kNOTIFY_TRY_EXPAND_TREE_FROM_EXPAND_ALL_COMMAND,
      { tab },
      { tabProperties: ['tab'], cache }
    ).then(allowed => {
      if (!allowed)
        return;
      Tree.collapseExpandSubtree(tab, {
        collapsed: false,
        broadcast: true,
      });
    });
  }
  TSTAPI.clearCache(cache);
}

export async function bookmarkTree(rootTabs, { parentId, index, showDialog } = {}) {
  const tabs = Tab.uniqTabsAndDescendantsSet(rootTabs);

  if (tabs.length > 1) {
    const tabsSet = new Set(tabs);
    const rootGroupTabs = tabs.filter(tab => tab.$TST.isGroupTab && !tabsSet.has(tab.$TST.parent));
    if (rootGroupTabs.length == 1)
      tabs.splice(tabs.indexOf(rootGroupTabs[0]), 1);
  }

  const options = { parentId, index, showDialog };
  const topLevelTabs = rootTabs.filter(tab => tab.$TST.ancestorIds.length == 0);
  if (topLevelTabs.length == 1 &&
      topLevelTabs[0].$TST.isGroupTab)
    options.title = topLevelTabs[0].title;

  const tab = tabs[0];
  if (configs.showDialogInSidebar &&
      SidebarConnection.isOpen(tab.windowId)) {
    return SidebarConnection.sendMessage({
      type:     Constants.kCOMMAND_BOOKMARK_TABS_WITH_DIALOG,
      windowId: tab.windowId,
      tabIds:   tabs.map(tab => tab.id),
      options
    });
  }
  else {
    return Bookmark.bookmarkTabs(tabs, {
      ...options,
      showDialog: true
    });
  }
}

export function toggleSticky(tabs, shouldStick = undefined) {
  const uniqueTabs = [...new Set(tabs)];
  if (shouldStick === undefined)
    shouldStick = uniqueTabs.some(tab => !tab.$TST.sticky);
  for (const tab of uniqueTabs) {
    tab.$TST.toggleState(Constants.kTAB_STATE_STICKY, !!shouldStick, { permanently: true });
  }
}


export async function openNewTabAs(options = {}) {
  log('openNewTabAs ', options);
  let activeTabs;
  if (!options.baseTab) {
    activeTabs = await browser.tabs.query({
      active:        true,
      currentWindow: true,
    }).catch(ApiTabs.createErrorHandler());
    if (activeTabs.length == 0)
      activeTabs = await browser.tabs.query({
        currentWindow: true,
      }).catch(ApiTabs.createErrorHandler());
  }
  const activeTab = options.baseTab || Tab.get(activeTabs[0].id);
  const baseTab   = activeTab?.$TST.mainSplitViewTab || activeTab;
  log('activeTab ', activeTab);
  log('baseTab ', baseTab);


  let parent, insertBefore, insertAfter;
  let isOrphan = false;
  switch (options.as) {
    case Constants.kNEWTAB_DO_NOTHING:
    default:
      break;

    case Constants.kNEWTAB_OPEN_AS_ORPHAN:
      isOrphan    = true;
      insertAfter = Tab.getLastTab(baseTab.windowId);
      break;

    case Constants.kNEWTAB_OPEN_AS_CHILD:
    case Constants.kNEWTAB_OPEN_AS_CHILD_TOP:
    case Constants.kNEWTAB_OPEN_AS_CHILD_END: {
      parent = baseTab;
      const insertAt = options.as == Constants.kNEWTAB_OPEN_AS_CHILD_TOP ?
        Constants.kINSERT_TOP :
        options.as == Constants.kNEWTAB_OPEN_AS_CHILD_END ?
          Constants.kINSERT_END :
          undefined;
      const refTabs = Tree.getReferenceTabsForNewChild(null, parent, { insertAt });
      insertBefore = refTabs.insertBefore;
      insertAfter  = refTabs.insertAfter;
      log('detected reference tabs: ',
          { parent, insertBefore, insertAfter });
    }; break;

    case Constants.kNEWTAB_OPEN_AS_SIBLING:
      parent      = baseTab.$TST.parent;
      insertAfter = parent?.$TST.lastDescendant;
      break;

    case Constants.kNEWTAB_OPEN_AS_NEXT_SIBLING_WITH_INHERITED_CONTAINER:
      options.cookieStoreId = baseTab.cookieStoreId;
    case Constants.kNEWTAB_OPEN_AS_NEXT_SIBLING: {
      parent       = baseTab.$TST.parent;
      const refTabs = Tree.getReferenceTabsForNewNextSibling(baseTab);
      insertBefore = refTabs.insertBefore;
      insertAfter  = refTabs.insertAfter;
    }; break;
  }

  log('options.cookieStoreId: ', options.cookieStoreId);
  if (!options.cookieStoreId) {
    switch (configs.inheritContextualIdentityToNewTabMode) {
      case Constants.kCONTEXTUAL_IDENTITY_FROM_PARENT:
        if (parent) {
          options.cookieStoreId = parent.cookieStoreId;
          log(' => inherit from parent tab: ', options.cookieStoreId);
        }
        break;

      case Constants.kCONTEXTUAL_IDENTITY_FROM_LAST_ACTIVE:
        options.cookieStoreId = baseTab.cookieStoreId;
        log(' => inherit from active tab: ', options.cookieStoreId);
        break;

      default:
        break;
    }
  }

  TabsOpen.openNewTab({
    parent, insertBefore, insertAfter,
    isOrphan,
    windowId:      baseTab.windowId,
    inBackground:  !!options.inBackground,
    cookieStoreId: options.cookieStoreId,
    url:           options.url,
  }).catch(TabsOpen.handleFailureToOpenTabs);
}

export async function indent(tab, options = {}) {
  const newParent = tab.$TST.previousSiblingTab;
  if (!newParent ||
      newParent == tab.$TST.parent)
    return false;

  if (!options.followChildren)
    await Tree.detachAllChildren(tab, {
      broadcast: true,
      behavior:  Constants.kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_FIRST_CHILD
    });
  const insertAfter = newParent.$TST.lastDescendant || newParent;
  await Tree.attachTabTo(tab, newParent, {
    broadcast:   true,
    forceExpand: true,
    insertAfter
  });
  return true;
}

export async function outdent(tab, options = {}) {
  const parent = tab.$TST.parent;
  if (!parent)
    return false;

  const newParent = parent.$TST.parent;
  // this must be determined before children are detached, because they are
  // not moved in the tab bar by detaching
  const insertAfter = parent.$TST.lastDescendant || parent;
  if (!options.followChildren)
    await Tree.detachAllChildren(tab, {
      broadcast: true,
      behavior:  Constants.kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_FIRST_CHILD
    });
  if (newParent) {
    await Tree.attachTabTo(tab, newParent, {
      broadcast:   true,
      forceExpand: true,
      insertAfter
    });
  }
  else {
    await Tree.detachTab(tab, {
      broadcast: true,
    });
    if (insertAfter != tab)
      await Tree.moveTabSubtreeAfter(tab, insertAfter, {
        broadcast: true,
      });
  }
  return true;
}

// drag and drop helper
async function performTreeItemsDragDrop(params = {}) {
  const windowId = params.windowId || TabsStore.getCurrentWindowId();
  const destinationWindowId = params.destinationWindowId || windowId;

  switch (params.items[0].type) {
    case 'group':
      return performNativeTabGroupItemDragDrop(params.items[0], {
        windowId,
        destinationWindowId,
        ...params,
      });

    case 'tab':
    default:
      return performTabsDragDrop(params.items, {
        windowId,
        destinationWindowId,
        ...params,
      });
  }
}

async function performTreeItemsDragDropWithMessage(message) {
  const draggedTabIds = message.import ? [] : message.items.map(item => item.type == TreeItem.TYPE_TAB && item.id || null);
  await Tab.waitUntilTracked(draggedTabIds.concat([
    message.droppedOn?.type == TreeItem.TYPE_TAB && message.droppedOn.id,
    message.droppedBefore?.type == TreeItem.TYPE_TAB && message.droppedBefore.id,
    message.droppedAfter?.type == TreeItem.TYPE_TAB && message.droppedAfter.id,
    message.attachToId,
    message.insertBefore?.type == TreeItem.TYPE_TAB && message.insertBefore.id,
    message.insertAfter?.type == TreeItem.TYPE_TAB && message.insertAfter.id,
  ]));
  log('perform tabs dragdrop requested: ', message);
  // Dragged tabs can be closed before they are dropped. (Imported ones are
  // tabs of another profile.)
  const items = message.import ?
    message.items :
    mapAndFilter(message.items, item => TabsStore.ensureLivingItem(TreeItem.get(item)) || undefined);
  if (!items.length)
    return;
  return performTreeItemsDragDrop({
    ...message,
    items,
    // The group at the position can be ungrouped or closed after the drop.
    groupId:       message.groupId > 0 && !TabGroup.get(message.groupId) ? -1 : message.groupId,
    droppedOn:     TreeItem.get(message.droppedOn),
    droppedBefore: TreeItem.get(message.droppedBefore),
    droppedAfter:  TreeItem.get(message.droppedAfter),
    attachTo:      Tab.get(message.attachToId),
    insertBefore:  TreeItem.get(message.insertBefore),
    insertAfter:   TreeItem.get(message.insertAfter),
  });
}

async function performTabsDragDrop(tabs, params) {
  log('performTabsDragDrop ', () => ({
    tabs:                tabs.map(tab => `${tab.groupId}/#${tab.id}`),
    droppedOn:           dumpTab(params.droppedOn),
    droppedBefore:       dumpTab(params.droppedBefore),
    droppedAfter:        dumpTab(params.droppedAfter),
    groupId:             params.groupId,
    attachTo:            dumpTab(params.attachTo),
    insertBefore:        dumpTab(params.insertBefore),
    insertAfter:         dumpTab(params.insertAfter),
    nextGroupColor:      params.nextGroupColor,
    canCreateGroup:      params.canCreateGroup,
    windowId:            params.windowId,
    destinationWindowId: params.destinationWindowId,
    action:              params.action,
    allowedActions:      params.allowedActions,
    duplicate:           params.duplicate,
    shouldPin:           params.shouldPin,
    shouldUnpin:         params.shouldUnpin,
  }));

  // Abort before the dragged tabs are modified for the move.
  if (isAcrossPrivateBrowsing(tabs, params.destinationWindowId))
    return [];

  // Copied (or imported from another profile) tabs are newly created ones, so
  // the dragged tabs must be kept as is.
  const createsNewTabs = params.duplicate || params.import;

  if (!createsNewTabs)
    await ensureTabsPinnedOrUnpinned(tabs, params);

  const createGroup = params.canCreateGroup && params.nextGroupColor;
  const beforeIndices = tabs.map(tab => tab.index).join(',');

  if (!(params.allowedActions & Constants.kDRAG_BEHAVIOR_MOVE) &&
      !params.duplicate) {
    log(' => not allowed action');
    return tabs;
  }

  // Tabs dropped next to a group must be placed out of it, but Firefox can add
  // them to the group.
  const getGroupIdAtPosition = item => item && !getGroupOfPositionItem(item) ? item.groupId : -1;
  const nativeTabGroupIdAtPosition = getGroupIdAtPosition(params.insertAfter) != -1 ?
    getGroupIdAtPosition(params.insertAfter) :
    getGroupIdAtPosition(params.insertBefore);
  const nativeTabGroupIdFromPositionDeterminedByBrowser =
    (getGroupOfPositionItem(params.insertAfter) || getGroupOfPositionItem(params.insertBefore))?.id ||
    nativeTabGroupIdAtPosition;
  params = {
    ...params,
    insertBefore: getTabAtPosition(params.insertBefore, group => group.$TST.firstMember),
    insertAfter:  getTabAtPosition(params.insertAfter, group => group.$TST.lastMember),
  };
  const nativeTabGroupId = params.groupId || (
    params.attachTo ? params.attachTo.groupId :
      nativeTabGroupIdAtPosition
  );
  const draggedGroupParams = !createsNewTabs && nativeTabGroupId == tabs[0].groupId ?
    tabs[0]?.$TST?.nativeTabGroup?.$TST?.createParams :
    null;

  log('performTabsDragDrop: nativeTabGroupId = ', nativeTabGroupId, ', nativeTabGroupIdFromPositionDeterminedByBrowser = ', nativeTabGroupIdFromPositionDeterminedByBrowser, ', draggedGroupParams = ', draggedGroupParams, ', createGroup = ', createGroup);

  let blockedWindowId = null;
  if ((params.groupId &&
       tabs[0].groupId != params.groupId) ||
      (tabs[0].groupId != (params.droppedOn || params.droppedBefore || params.droppedAfter)?.groupId)) {
    blockedWindowId = tabs[0].windowId;
    UserOperationBlocker.blockIn(blockedWindowId, { throbber: true });
  }

  let movedTabs;
  try {
    movedTabs = await moveAndRegroupTabs(tabs, params, {
      nativeTabGroupId,
      nativeTabGroupIdFromPositionDeterminedByBrowser,
      draggedGroupParams,
      createGroup,
      createsNewTabs,
      beforeIndices,
    });
  }
  finally {
    if (blockedWindowId) {
      UserOperationBlocker.unblockIn(blockedWindowId, { throbber: true });
    }
  }

  log('performTabsDragDrop: finish');

  if (movedTabs.length == 0)
    return movedTabs;

  if (params.windowId != params.destinationWindowId) {
    // Firefox always focuses to the dropped (moved) tab if it is dragged from another window.
    // TST respects Firefox's behavior.
    await browser.tabs.update(movedTabs[0].id, { active: true })
      .catch(ApiTabs.createErrorHandler(ApiTabs.handleMissingTabError));
  }
  return movedTabs;
}

// Basically tabs should not be moved between regular window and private browsing
// window, so there are some codes to prevent such operations.
function isAcrossPrivateBrowsing(tabs, destinationWindowId) {
  return tabs[0].incognito != Tab.getFirstTab(destinationWindowId).incognito;
}

// Operations of performTabsDragDrop() done while the source window is blocked.
async function moveAndRegroupTabs(tabs, params, { nativeTabGroupId, nativeTabGroupIdFromPositionDeterminedByBrowser, draggedGroupParams, createGroup, createsNewTabs, beforeIndices }) {
  if (!createsNewTabs &&
      (getGroupOfPositionItem(params.droppedOn) ||
       getGroupOfPositionItem(params.droppedAfter) ||
       getGroupOfPositionItem(params.droppedBefore)) &&
      tabs.some(tab => tab.groupId != -1 && tab.groupId != nativeTabGroupId)) {
    log('performTabsDragDrop: remove from group');
    await NativeTabGroups.removeTabsFromGroup(tabs);
  }

  const { windowId, destinationWindowId } = params;
  const isAcrossWindows = windowId != destinationWindowId;

  if (!isAcrossWindows &&
      !createsNewTabs) {
    // On in-window tab move, we need to apply final group at first.
    // Otherwise tab move after group modifications may break groups.
    await NativeTabGroups.matchTabsGrouped(tabs, nativeTabGroupId);
  }

  const movedTabs = await moveTabsWithStructure(tabs, {
    ...params,
    ...(createGroup ? { attachTo: null } : {}),
    windowId,
    destinationWindowId,
    // Same to moved tabs, copies need to be pinned or unpinned before they are
    // moved to another window or placed at the destination, otherwise Firefox
    // refuses to move them into or out of the pinned area.
    pinOrUnpinNewTabs: createsNewTabs ? newTabs => ensureTabsPinnedOrUnpinned(newTabs, params) : null,
    // Copies in the window also need to be grouped before they are placed,
    // because grouping can move them.
    onTabsCreated:     createsNewTabs && !isAcrossWindows ?
      newTabs => NativeTabGroups.matchTabsGrouped(newTabs, nativeTabGroupId) :
      null,
    // TST automatically optimize rearrangement of tabs, but we need to disable it here to avoid unexpected group modifications by moved other tabs.
    doNotOptimize: TabsStore.windows.get(destinationWindowId).tabGroups.size > 0 || nativeTabGroupId != -1,
    broadcast:     true
  });
  log('performTabsDragDrop: movedTabs = ', movedTabs, { isAcrossWindows });
  // All of them can be closed while waiting, then no group must be created.
  if (movedTabs.length == 0)
    return movedTabs;

  const tabsToBeGrouped = createsNewTabs ? movedTabs : tabs;
  if (isAcrossWindows) {
    // On tab move across windows, we need to apply final group after
    // tabs are moved to the destination window.
    await NativeTabGroups.matchTabsGrouped(tabsToBeGrouped, draggedGroupParams || nativeTabGroupId);
  }

  if (createGroup) {
    // Don't create a group only with the dragged tabs, if the tab to create it
    // with is closed before (here) or while (requiredTab) grouping.
    if (params.droppedOn)
      await NativeTabGroups.addTabsToGroup([params.droppedOn, ...tabsToBeGrouped], {
        title:       '',
        color:       params.nextGroupColor,
        windowId:    params.destinationWindowId,
        requiredTab: params.droppedOn,
      }).catch(ApiTabs.createErrorHandler(ApiTabs.handleMissingTabError));
  }
  else if (nativeTabGroupId != -1 &&
           !isAcrossWindows) {
    await NativeTabGroups.rejectGroupFromTree(TabGroup.get(nativeTabGroupId))
  }

  const afterIndices = movedTabs.map(tab => tab.index).join(',');
  if (!createGroup /* the new group must be kept */ &&
      beforeIndices != afterIndices /* Firefox's automatic group maintenance won't happen if tabs were not moved */ &&
      (nativeTabGroupId != nativeTabGroupIdFromPositionDeterminedByBrowser ||
       // the group can be removed while tabs are being moved
       (nativeTabGroupId != -1 && !TabGroup.get(nativeTabGroupId)))) {
    // Automatic group maintenance done by Firefox based on tabs' destination position
    // may change groups. We need to override the result with the given group id.
    log('performTabsDragDrop: final group id = ', nativeTabGroupId);
    let onGroupModified;
    const toBeModifiedTabs = new Set(movedTabs.map(tab => tab.id));
    const startAt = Date.now();
    await Promise.race([
      new Promise((resolve, _reject) => {
        onGroupModified = (tabId, updateInfo, _tab) => {
          if (updateInfo.groupId != nativeTabGroupId) {
            log(`performTabsDragDrop: tab group modifications detected (${updateInfo.groupId}) with delay ${Date.now() - startAt} msec.`);
            toBeModifiedTabs.delete(tabId);
          }
          if (toBeModifiedTabs.size == 0) {
            log('performTabsDragDrop: all members have been updated');
            resolve();
          }
        };
        browser.tabs.onUpdated.addListener(onGroupModified, {
          properties: ['groupId'],
          windowId:   destinationWindowId,
        });
      }),
      wait(configs.nativeTabGroupModificationDetectionTimeoutAfterTabMove).then(() => {
        log('performTabsDragDrop: tab group modifications detection timeout');
      }),
    ]);
    browser.tabs.onUpdated.removeListener(onGroupModified);
    // The group of dragged tabs needs to be created again, if Firefox removed
    // it by the movement. It cannot happen when tabs are moved in the group, so
    // the group missing there has been removed by others.
    const removedByOthers = nativeTabGroupId == nativeTabGroupIdFromPositionDeterminedByBrowser;
    const finalGroup = !removedByOthers && draggedGroupParams || nativeTabGroupId;
    log('performTabsDragDrop: match group with ', finalGroup);
    await NativeTabGroups.matchTabsGrouped(movedTabs, finalGroup);
  }

  return movedTabs;
}

async function ensureTabsPlacedBetweenPinnedAndUnpinnedTabs(tabIds, windowId) {
  const firstUnpinnedTab = Tab.getFirstUnpinnedTab(windowId);
  if (firstUnpinnedTab) {
    await TabsMove.moveTabsBefore(
      Array.from(tabIds, tabId => Tab.get(tabId)),
      firstUnpinnedTab,
      {
        doNotOptimize: true,
        broadcast:     true,
      }
    );
  }
  else {
    await TabsMove.moveTabsAfter(
      Array.from(tabIds, tabId => Tab.get(tabId)),
      Tab.getLastPinnedTab(windowId),
      {
        doNotOptimize: true,
        broadcast:     true,
      }
    );
  }

}

async function ensureTabsPinnedOrUnpinned(tabs, { shouldPin, shouldUnpin }) {
  if (shouldPin) {
    await ensureTabsPinnedState(tabs, true);
  }
  if (shouldUnpin) {
    await ensureTabsPinnedState(tabs, false);
  }
}

async function ensureTabsPinnedState(tabs, pinned) {
  const toBeModifiedTabIds = new Set(mapAndFilter(tabs, tab => tab.pinned != pinned ? tab.id : undefined));
  if (toBeModifiedTabIds.size == 0) {
    return;
  }

  // This is required to suppress handling of TabMove events produced by tabs pinning/unpinning
  await ensureTabsPlacedBetweenPinnedAndUnpinnedTabs(toBeModifiedTabIds, tabs[0].windowId);

  let onModified;
  const promisedComplete = new Promise((resolve, _reject) => {
    onModified = (tabId, updateInfo, _tab) => {
      if (toBeModifiedTabIds.has(tabId) && updateInfo.pinned === pinned) {
        toBeModifiedTabIds.delete(tabId);
      }
      if (toBeModifiedTabIds.size == 0) {
        resolve();
      }
    };
    browser.tabs.onUpdated.addListener(onModified, {
      properties: ['pinned'],
      windowId:   tabs[0].windowId,
    });
  });
  await Promise.all([...toBeModifiedTabIds].map(tabId =>
    browser.tabs.update(tabId, { pinned })
      .catch(ApiTabs.createErrorHandler(ApiTabs.handleMissingTabError))));
  // Changes of tabs closed in the meantime are never notified.
  await Promise.race([
    promisedComplete,
    wait(configs.nativeTabGroupModificationDetectionTimeoutAfterTabMove),
  ]);
  browser.tabs.onUpdated.removeListener(onModified);
}

// A position to drop items can be given as the header of a group or the counter
// of its collapsed members instead of a tab.
function getGroupOfPositionItem(item) {
  switch (item?.type) {
    case TreeItem.TYPE_GROUP:
    case TreeItem.TYPE_GROUP_COLLAPSED_MEMBERS_COUNTER:
      return TabGroup.get(item.id);

    default:
      return null;
  }
}

// Tabs need to be placed by another tab, even if the position is given as an
// item of a group.
function getTabAtPosition(item, getMember) {
  const group = getGroupOfPositionItem(item);
  return group ? getMember(group) : item;
}

async function performNativeTabGroupItemDragDrop(group, { droppedOn, droppedBefore, droppedAfter, insertBefore: positionBefore, insertAfter: positionAfter, groupId, attachTo, windowId, destinationWindowId }) {
  log('performNativeTabGroupItemDragDrop ', () => ({ group, groupId, droppedOn, droppedBefore, droppedAfter, positionBefore, positionAfter, attachTo, windowId, destinationWindowId }));

  // A group cannot be pinned, so wherever on pinned tabs it is dropped, it is
  // same to a drop above them.
  const pinnedTarget = [droppedOn, droppedBefore, droppedAfter].find(item => item?.pinned);
  if (pinnedTarget) {
    droppedOn = droppedBefore = droppedAfter = positionAfter = null;
    positionBefore = pinnedTarget;
  }

  // All members of the group can be closed before the group is removed.
  if (droppedOn?.type == TreeItem.TYPE_GROUP &&
      droppedOn.$TST.firstMember) {
    log('performNativeTabGroupItemDragDrop: dropping onto another group, merge to it: ', droppedOn);
    const members = group.$TST.members;
    const firstMember = droppedOn.$TST.firstMember;
    if (group.$TST.firstMember.index < firstMember.index) {
      await NativeTabGroups.moveGroupBefore(group, firstMember);
    }
    else {
      await NativeTabGroups.moveGroupAfter(group, droppedOn.$TST.lastMember);
    }
    await NativeTabGroups.addTabsToGroup(members, droppedOn.id);
    return;
  }

  // above its own header, or on its own counter of collapsed members
  if (getGroupOfPositionItem(droppedBefore)?.id == group.id ||
      (droppedAfter?.type == TreeItem.TYPE_GROUP_COLLAPSED_MEMBERS_COUNTER && droppedAfter.id == group.id)) {
    log('performNativeTabGroupItemDragDrop: already placed at the position');
    return;
  }

  let insertAfter  = droppedAfter;
  let insertBefore = droppedBefore;
  const firstMember = group.$TST.firstMember;

  // A drop on a blank area of the sidebar gives only positions to insert items.
  if (!droppedOn && !droppedBefore && !droppedAfter) {
    let reference = positionAfter || positionBefore;
    let placeAfter = !!positionAfter;
    // A group cannot be placed among pinned tabs.
    if (reference?.pinned) {
      reference = Tab.getFirstUnpinnedTab(destinationWindowId);
      placeAfter = !reference;
      reference = reference || Tab.getLastPinnedTab(destinationWindowId);
    }
    const neighborGroup = getGroupOfPositionItem(reference) || TabGroup.get(reference?.groupId);
    if (neighborGroup?.id == group.id) {
      log('performNativeTabGroupItemDragDrop: already placed at the position');
      return;
    }
    // don't insert the group into another group
    if (placeAfter)
      insertAfter = neighborGroup?.$TST.lastMember || reference;
    else
      insertBefore = neighborGroup?.$TST.firstMember || reference;
  }

  if (groupId == -1) {
    groupId = group.id;
  }

  // A drop just above a header or just below the end of a group is already out
  // of the group, so it must not be moved away from the position.
  // Like Firefox, a drop on either half of the counter of collapsed members
  // places the group below the group of the counter.
  const counter = droppedBefore?.type == TreeItem.TYPE_GROUP_COLLAPSED_MEMBERS_COUNTER && droppedBefore;
  const groupEndingAtDroppedPosition = getGroupEndingAt(counter || droppedAfter);
  if (groupEndingAtDroppedPosition) {
    insertAfter = groupEndingAtDroppedPosition.$TST.lastMember;
  }
  else if (groupId && droppedBefore?.type != TreeItem.TYPE_GROUP) {
    // A group is moved to the far side of the target to be avoided. Indices of
    // different windows cannot be compared, so a group of another window is
    // placed above the target like on the tab bar of Firefox.
    const isDraggedGroupAbove = target => group.windowId == target.windowId && firstMember.index < target.index;
    if (groupId != group.id) {
      const dropTargetGroup = TabGroup.get(groupId);
      const dropTargetFirstMember = dropTargetGroup?.$TST.firstMember;
      if (!dropTargetFirstMember) {
        log('performNativeTabGroupItemDragDrop: no member in the target group');
      }
      else if (isDraggedGroupAbove(dropTargetFirstMember)) {
        log('performNativeTabGroupItemDragDrop: dropping into another group, move to below the target group');
        insertAfter = dropTargetGroup.$TST.lastMember;
        if (insertAfter) {
          insertBefore = null;
        }
      }
      else {
        log('performNativeTabGroupItemDragDrop: dropping into another group, move to above the target group');
        insertBefore = dropTargetFirstMember;
        if (insertBefore) {
          insertAfter = null;
        }
      }
    }
    else if (droppedOn ||
             droppedBefore?.$TST.parent ||
             (droppedAfter?.$TST.parent &&
              droppedAfter.$TST.rootTab == droppedAfter.$TST.unsafeNextTab?.$TST.rootTab)) {
      const root = (droppedOn || droppedBefore || droppedAfter).$TST.rootTab;
      if (root) {
        if (isDraggedGroupAbove(root)) {
          log('performNativeTabGroupItemDragDrop: dropping into ungrouped tree, move to below the target tree');
          insertAfter = root.$TST.lastDescendant || root;
          if (insertAfter) {
            insertBefore = null;
          }
        }
        else {
          log('performNativeTabGroupItemDragDrop: dropping into ungrouped tree, move to above the target tree');
          insertBefore = root;
          if (insertBefore) {
            insertAfter = null;
          }
        }
      }
    }
  }

  // Items around the position can be closed or removed after the drop.
  if (!insertAfter && !insertBefore) {
    log('performNativeTabGroupItemDragDrop: no hint to move specified group');
    return;
  }

  const { promisedMoved, finish } = NativeTabGroups.waitUntilMoved(group, destinationWindowId);
  try {
    if (insertAfter) {
      if (insertAfter.groupId == -1) {
        insertAfter = insertAfter.$TST.rootTab.$TST.lastDescendant || insertAfter;
      }
      log('performNativeTabGroupItemDragDrop: move the group below the specified tab ', insertAfter.id);
      await NativeTabGroups.moveGroupAfter(group, insertAfter);
    }
    else {
      if (insertBefore.groupId == -1) {
        insertBefore = insertBefore.$TST.rootTab;
      }
      log('performNativeTabGroupItemDragDrop: move the group above the specified tab ', insertBefore.id);
      await NativeTabGroups.moveGroupBefore(group, insertBefore);
    }

    await Promise.race([
      promisedMoved,
      wait(configs.nativeTabGroupModificationDetectionTimeoutAfterTabMove).then(() => {
        if (finish.done) {
          return;
        }
        log('performNativeTabGroupItemDragDrop: tab group modifications detection timeout');
      }),
    ]);
  }
  finally {
    finish();
  }
}

// The group ending just below the item, including its tabs hidden in a
// collapsed tree or a split view.
function getGroupEndingAt(item) {
  if (item?.type == TreeItem.TYPE_GROUP_COLLAPSED_MEMBERS_COUNTER)
    return getGroupOfPositionItem(item);

  if (item?.type != TreeItem.TYPE_TAB || item.groupId == -1)
    return null;

  // Only the active tab of a collapsed group is visible, and it is followed by
  // the counter, so nothing of the group can be placed below it.
  const group = TabGroup.get(item.groupId);
  if (!group) // it is removed, but the tab is not updated yet
    return null;
  if (group.collapsed)
    return group;

  const lastDescendant = item.$TST.subtreeCollapsed && item.$TST.lastDescendant || item;
  const lastTab = lastDescendant.$TST.subSplitViewTab || lastDescendant;
  return lastTab.$TST.nextTab?.groupId == item.groupId ? null : group;
}

// useful utility for general purpose
async function moveTabsWithStructure(tabs, params = {}) {
  log('moveTabsWithStructure ', () => tabs.map(dumpTab));

  // Tabs can be closed while the caller is waiting for something. (Imported
  // ones are not tracked, because they are tabs of another profile.)
  let movedTabs = tabs.filter(params.import ? tab => !!tab : TabsStore.ensureLivingItem);
  if (!movedTabs.length)
    return [];

  let movedRoots = params.import ? [] : Tab.collectRootTabs(movedTabs);

  const movedWholeTree = Tree.getWholeTree(movedRoots);
  log('=> movedTabs: ', () => ['moved', movedTabs.map(dumpTab).join(' / '), 'whole', movedWholeTree.map(dumpTab).join(' / ')]);

  if (!params.duplicate) {
    const movedTabsSet = new Set(movedTabs);
    while (movedTabsSet.has(params.insertBefore)) {
      params.insertBefore = params.insertBefore?.$TST.nextTab;
    }
    while (movedTabsSet.has(params.insertAfter)) {
      params.insertAfter = params.insertAfter?.$TST.previousTab;
    }
  }

  const windowId = params.windowId || tabs[0].windowId;
  const destinationWindowId = params.destinationWindowId ||
    params.insertBefore?.windowId ||
      params.insertAfter?.windowId ||
        windowId;

  // This is for failsafe.
  if (isAcrossPrivateBrowsing(movedTabs, destinationWindowId))
    return [];

  // Tabs are placed in the given order, so relations which would break the tree
  // in that order are not included in the structure. Tabs losing their parent
  // among moved ones need to be detached from it even if the whole tree is moved.
  const structure = params.import ? null : TreeBehavior.getTreeStructureFromTabs(movedTabs, { onlyValidInOrder: true });
  const isBreakingTree = !params.import && movedTabs.some((tab, index) =>
    structure[index].parent == TreeBehavior.STRUCTURE_NO_PARENT && movedTabs.includes(tab.$TST.parent));
  if (!params.import &&
      (movedWholeTree.length != movedTabs.length ||
       isBreakingTree)) {
    log('=> partially moved or reordered');
    if (!params.duplicate) {
      // Detaching breaks relations of moved tabs via left ones, so the structure
      // got before that is applied again.
      await Tree.detachTabsFromTree(movedTabs, {
        insertBefore: params.insertBefore,
        insertAfter:  params.insertAfter,
        partial:      true,
        broadcast:    params.broadcast,
      });
      await Tree.applyTreeStructureToTabs(movedTabs, structure, {
        broadcast: params.broadcast,
      });
      movedRoots = Tab.collectRootTabs(movedTabs);
      // Left tabs can lose the collapsed ancestor which hid them.
      for (const tab of movedWholeTree) {
        if (!movedTabs.includes(tab) &&
            tab.$TST?.collapsed &&
            !tab.$TST.ancestors.some(ancestor => ancestor.$TST.subtreeCollapsed))
          await Tree.collapseExpandTabAndSubtree(tab, {
            collapsed: false,
            broadcast: !!params.broadcast,
          });
      }
    }
  }

  if (params.import) {
    const win = TabsStore.windows.get(destinationWindowId);
    const initialIndex = params.insertBefore ? params.insertBefore.index :
      params.insertAfter ? params.insertAfter.index + 1 :
        win.tabs.size;
    win.toBeOpenedOrphanTabs += tabs.length;
    movedTabs = [];
    let index = 0;
    const failedIndices = new Set();
    for (const [position, tab] of tabs.entries()) {
      let importedTab;
      const createParams = {
        url:      tab.url,
        windowId: destinationWindowId,
        index:    initialIndex + index,
        active:   index == 0
      };
      try {
        importedTab = await browser.tabs.create(createParams);
      }
      catch(error) {
        console.log(error);
      }
      try {
        if (!importedTab)
          importedTab = await browser.tabs.create({
            ...createParams,
            url: `about:blank?${tab.url}`
          });
      }
      catch(error) {
        console.error(`moveTabsWithStructure: failed to import a tab ${tab.url}: ${error}`);
        win.forgetExpectedTabs(1, ['toBeOpenedOrphanTabs']);
        failedIndices.add(position);
        continue;
      }
      movedTabs.push(importedTab);
      index++;
    }
    if (movedTabs.length == 0)
      return [];
    await wait(100); // wait for all imported tabs are tracked
    movedTabs = movedTabs.map(tab => Tab.get(tab.id));
    await params.pinOrUnpinNewTabs?.(movedTabs);
    await Tree.applyTreeStructureToTabs(movedTabs, TreeBehavior.removeItemsFromTreeStructure(params.structure, position => failedIndices.has(position)), {
      broadcast: true
    });
    movedRoots = Tab.collectRootTabs(movedTabs);
    for (const tab of movedTabs) {
      tryRevokeObjectURL(tab.url);
    }
  }
  else if (params.duplicate ||
           windowId != destinationWindowId) {
    movedTabs = await Tree.moveTabs(movedTabs, {
      destinationWindowId,
      duplicate:    params.duplicate,
      onDuplicated: params.pinOrUnpinNewTabs,
      insertBefore: params.insertBefore,
      insertAfter:  params.insertAfter,
      broadcast:    params.broadcast,
    });
    movedRoots = Tab.collectRootTabs(movedTabs);
  }

  await params.onTabsCreated?.(movedTabs);

  if (params.import || params.duplicate) {
    // Some of new tabs can be closed while waiting for something.
    movedTabs = movedTabs.filter(TabsStore.ensureLivingItem);
    if (!movedTabs.length)
      return [];
    movedRoots = Tab.collectRootTabs(movedTabs);
  }

  // Tabs referred to place tabs can be closed while waiting.
  const attachTo = TabsStore.ensureLivingItem(params.attachTo);
  params.insertBefore = TabsStore.ensureLivingItem(params.insertBefore);
  params.insertAfter = TabsStore.ensureLivingItem(params.insertAfter);

  log('try attach/detach');
  let shouldExpand = false;
  if (!attachTo) {
    log('=> detach');
    detachTabsWithStructure(movedRoots, {
      broadcast: params.broadcast
    });
    shouldExpand = true;
  }
  else {
    log('=> attach');
    await attachTabsWithStructure(movedRoots, attachTo, {
      insertBefore: params.insertBefore,
      insertAfter:  params.insertAfter,
      draggedTabs:  movedTabs,
      broadcast:    params.broadcast
    });
    shouldExpand = !attachTo.$TST?.subtreeCollapsed;
  }

  log('=> moving tabs ', () => movedTabs.map(dumpTab));
  if (params.insertBefore)
    await TabsMove.moveTabsBefore(
      movedTabs,
      params.insertBefore,
      {
        doNotOptimize: !!params.doNotOptimize,
        broadcast:     !!params.broadcast,
      }
    );
  else if (params.insertAfter)
    await TabsMove.moveTabsAfter(
      movedTabs,
      params.insertAfter,
      {
        doNotOptimize: !!params.doNotOptimize,
        broadcast:     !!params.broadcast,
      }
    );
  else
    log('=> already placed at expected position');

  /*
  const treeStructure = getTreeStructureFromTabs(movedTabs);

  const newTabs;
  const replacedGroupTabs = Tab.doAndGetNewTabs(() => {
    newTabs = moveTabsInternal(movedTabs, {
      duplicate:    params.duplicate,
      insertBefore: params.insertBefore,
      insertAfter:  params.insertAfter
    });
  }, windowId);
  log('=> opened group tabs: ', replacedGroupTabs);
  params.draggedTab.ownerDocument.defaultView.setTimeout(() => {
    if (!TabsStore.ensureLivingItem(tab)) // it was removed while waiting
      return;
    log('closing needless group tabs');
    replacedGroupTabs.reverse().forEach(function(tab) {
      log(' check: ', tab.label+'('+tab.index+') '+getLoadingURI(tab));
      if (tab.$TST.isGroupTab &&
        !tab.$TST.hasChild)
        removeTab(tab);
    }, this);
  }, 0);
  */

  if (shouldExpand) {
    log('=> expand dropped tabs');
    // Collapsed tabs may be moved to the root level,
    // then we need to expand them.
    await Promise.all(movedRoots.map(tab => {
      if (!tab.$TST?.collapsed) // it can be closed while moving
        return;
      return Tree.collapseExpandTabAndSubtree(tab, {
        collapsed: false,
        broadcast: params.broadcast
      });
    }));
  }

  log('=> finished');

  return movedTabs;
}

async function attachTabsWithStructure(tabs, parent, options = {}) {
  log('attachTabsWithStructure: start ', () => ['tabs', ...tabs.map(dumpTab), 'parent', dumpTab(parent), 'insertBefore', dumpTab(options.insertBefore), 'insertAfter', dumpTab(options.insertAfter)]);
  if (parent &&
      !options.insertBefore &&
      !options.insertAfter) {
    const refTabs = Tree.getReferenceTabsForNewChild(
      tabs[0],
      parent,
      { ignoreTabs: tabs }
    );
    options.insertBefore = refTabs.insertBefore;
    options.insertAfter  = refTabs.insertAfter;
  }

  if (options.insertBefore)
    await TabsMove.moveTabsBefore(
      options.draggedTabs || tabs,
      options.insertBefore,
      { broadcast: options.broadcast }
    );
  else if (options.insertAfter)
    await TabsMove.moveTabsAfter(
      options.draggedTabs || tabs,
      options.insertAfter,
      { broadcast: options.broadcast }
    );

  const memberOptions = {
    ...options,
    insertBefore: null,
    insertAfter:  null,
    dontMove:     true,
    forceExpand:  options.draggedTabs.some(tab => tab.active),
  };

  const body = async () => {
    for (const tab of tabs) {
      if (parent) {
        await Tree.attachTabTo(tab, parent, memberOptions);
      }
      else {
        Tree.detachTab(tab, memberOptions);
      }
      // The tree can remain being collapsed by other addons like TST Lock Tree Collapsed.
      const collapsed = parent?.$TST?.subtreeCollapsed;
      await Tree.collapseExpandTabAndSubtree(tab, {
        ...memberOptions,
        collapsed,
      });
    }
  };

  if (parent)
    await TreeTransaction.run(body, { justNow: true });
  else
    await body();
}

async function detachTabsWithStructure(tabs, options = {}) {
  log('detachTabsWithStructure: start ', () => tabs.map(dumpTab));

  await TreeTransaction.run(async () => {
    for (const tab of tabs) {
      Tree.detachTab(tab, options);
      await Tree.collapseExpandTabAndSubtree(tab, {
        ...options,
        collapsed: false,
      });
    }
  }, { justNow: options.synchronously });
}

export async function moveUp(tab, options = {}) {
  const previousTab = tab.$TST.nearestVisiblePrecedingTab;
  if (!previousTab)
    return false;
  const moved = await moveBefore(tab, {
    ...options,
    referenceTabId: previousTab.id
  });
  if (moved && !options.followChildren)
    await onMoveUp.dispatch(tab);
  return moved;
}

export async function moveDown(tab, options = {}) {
  const nextTab = options.followChildren ? tab.$TST.nearestFollowingForeignerTab : tab.$TST.nearestVisibleFollowingTab;
  if (!nextTab)
    return false;
  const moved = await moveAfter(tab, {
    ...options,
    referenceTabId: nextTab.id
  });
  if (moved && !options.followChildren)
    await onMoveDown.dispatch(tab);
  return moved;
}

export async function moveBefore(tab, options = {}) {
  const insertBefore = Tab.get(options.referenceTabId || options.referenceTab) || null;
  if (!insertBefore)
    return false;

  if (!options.followChildren) {
    Tree.detachAllChildren(tab, {
      broadcast: true,
      behavior:  Constants.kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_FIRST_CHILD
    });
    await TabsMove.moveTabBefore(
      tab,
      insertBefore,
      { broadcast: true }
    );
  }
  else {
    const referenceTabs = TreeBehavior.calculateReferenceItemsFromInsertionPosition(tab, {
      context: Constants.kINSERTION_CONTEXT_MOVED,
      insertBefore
    });
    if (!referenceTabs.insertBefore &&
        !referenceTabs.insertAfter)
      return false;
    await moveTabsWithStructure([tab].concat(tab.$TST.descendants), {
      attachTo:     referenceTabs.parent,
      insertBefore: referenceTabs.insertBefore,
      insertAfter:  referenceTabs.insertAfter,
      broadcast:    true
    });
  }
  return true;
}

export async function moveAfter(tab, options = {}) {
  const insertAfter = Tab.get(options.referenceTabId || options.referenceTab) || null;
  if (!insertAfter)
    return false;

  if (!options.followChildren) {
    Tree.detachAllChildren(tab, {
      broadcast: true,
      behavior:  Constants.kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_FIRST_CHILD
    });
    await TabsMove.moveTabAfter(
      tab,
      insertAfter,
      { broadcast: true }
    );
  }
  else {
    const referenceTabs = TreeBehavior.calculateReferenceItemsFromInsertionPosition(tab, {
      context: Constants.kINSERTION_CONTEXT_MOVED,
      insertAfter
    });
    if (!referenceTabs.insertBefore && !referenceTabs.insertAfter)
      return false;
    await moveTabsWithStructure([tab].concat(tab.$TST.descendants), {
      attachTo:     referenceTabs.parent,
      insertBefore: referenceTabs.insertBefore,
      insertAfter:  referenceTabs.insertAfter,
      broadcast:    true
    });
  }
  return true;
}


/* commands to simulate Firefox's native tab context menu */

export async function unloadTabs(tabs) {
  tabs = [...new Set(filterUnloadableTabs(tabs))];
  if (tabs.length == 0) {
    return;
  }
  if (tabs.some(tab => tab.active)) {
    await TabsInternalOperation.blurTab(tabs, { keepDiscarded: true });
  }
  return browser.tabs.discard(tabs.map(tab => tab.id));
}

// Only remote browsers can be unloadable.
// See also:
//   https://searchfox.org/mozilla-central/rev/b7b6aa5e8ffc27bc70d4c129c95adc5921766b93/browser/components/tabbrowser/content/tabbrowser.js#1983
//   https://searchfox.org/mozilla-central/rev/b7b6aa5e8ffc27bc70d4c129c95adc5921766b93/toolkit/modules/E10SUtils.sys.mjs#394
export function filterUnloadableTabs(tabs) {
  return tabs.filter(tab => !tab.discarded && !/^(about|chrome):/i.test(tab.url));
}

export async function duplicateTab(sourceTab, options = {}) {
  /*
    Due to difference between Firefox's "duplicate tab" implementation,
    TST sometimes fails to detect duplicated tabs based on its
    session information. Thus we need to duplicate as an internally
    duplicated tab. For more details, see also:
    https://github.com/piroor/treestyletab/issues/1437#issuecomment-334952194
  */
  const isMultiselected = options.multiselected === false ? false : sourceTab.$TST.multiselected;
  const sourceTabs = isMultiselected ? Tab.getSelectedTabs(sourceTab.windowId) : [sourceTab];
  log('source tabs: ', sourceTabs);
  const rootSourceTabs = sourceTabs.filter(tab => !tab.$TST.ancestors.some(ancestor => sourceTabs.includes(ancestor)));
  const duplicatedTabs = await Tree.moveTabs(sourceTabs, {
    duplicate:           true,
    destinationWindowId: options.destinationWindowId || sourceTabs[0].windowId,
    insertAfter:         getTabToPlaceCopiesAfter(rootSourceTabs[rootSourceTabs.length - 1])
  });
  // Copies are placed one by one as members of the same level, so their order and
  // relations need to be restored after that.
  const parentsInCopies = new Map(duplicatedTabs
    .map(tab => [tab, tab.$TST.parent])
    .filter(([_tab, parent]) => duplicatedTabs.includes(parent)));
  await Tree.behaveAutoAttachedTabs(duplicatedTabs, {
    baseTabs:  rootSourceTabs,
    behavior:  typeof options.behavior == 'number' ? options.behavior : configs.autoAttachOnDuplicated,
    broadcast: true
  });
  // Copies can be closed while they are placed.
  const [firstTab, ...restTabs] = duplicatedTabs.filter(TabsStore.ensureLivingItem);
  await TabsMove.moveTabsAfter(restTabs, firstTab, {
    broadcast: true
  });
  for (const [tab, parent] of parentsInCopies) {
    await Tree.attachTabTo(tab, parent, {
      dontMove:   true,
      dontExpand: true, // not to collapse other trees
      broadcast:  true
    });
  }
  return duplicatedTabs;
}

// Copies must not split the tree of the last source tab. And copies of pinned
// tabs are unpinned ones, so they must be placed after all pinned tabs.
function getTabToPlaceCopiesAfter(lastSourceTab) {
  return lastSourceTab.pinned ?
    Tab.getLastPinnedTab(lastSourceTab.windowId) :
    Tree.getReferenceTabsForNewNextSibling(lastSourceTab).insertAfter;
}

export async function moveTabToStart(tab, options = {}) {
  const isMultiselected = options.multiselected === false ? false : tab.$TST.multiselected;
  return moveTabsToStart(isMultiselected ? Tab.getSelectedTabs(tab.windowId) : [tab].concat(tab.$TST.descendants));
}

export async function moveTabsToStart(movedTabs) {
  if (movedTabs.length === 0)
    return;
  const tab       = movedTabs[0];
  const allTabs   = tab.pinned ? Tab.getPinnedTabs(tab.windowId) : Tab.getUnpinnedTabs(tab.windowId);
  const movedTabsSet = new Set(movedTabs);
  let firstOtherTab;
  for (const tab of allTabs) {
    if (movedTabsSet.has(tab))
      continue;
    firstOtherTab = tab;
    break;
  }
  if (firstOtherTab)
    await moveTabsWithStructure(movedTabs, {
      insertBefore: firstOtherTab,
      broadcast:    true
    });
}

export async function moveTabToEnd(tab, options = {}) {
  const isMultiselected = options.multiselected === false ? false : tab.$TST.multiselected;
  return moveTabsToEnd(isMultiselected ? Tab.getSelectedTabs(tab.windowId) : [tab].concat(tab.$TST.descendants));
}

export async function moveTabsToEnd(movedTabs) {
  if (movedTabs.length === 0)
    return;
  const tab       = movedTabs[0];
  const allTabs   = tab.pinned ? Tab.getPinnedTabs(tab.windowId) : Tab.getUnpinnedTabs(tab.windowId);
  const movedTabsSet = new Set(movedTabs);
  let lastOtherTabs;
  for (let i = allTabs.length - 1; i > -1; i--) {
    const tab = allTabs[i];
    if (movedTabsSet.has(tab))
      continue;
    lastOtherTabs = tab;
    break;
  }
  if (lastOtherTabs)
    await moveTabsWithStructure(movedTabs, {
      insertAfter: lastOtherTabs,
      broadcast:   true
    });
}

export async function openTabInWindow(tab, options = {}) {
  if (options.multiselected !== false && tab.$TST.multiselected) {
    return openTabsInWindow(Tab.getSelectedTabs(tab.windowId));
  }
  else if (options.withTree) {
    return openTabsInWindow([tab, ...tab.$TST.descendants]);
  }
  else {
    const sourceWindow = await browser.windows.get(tab.windowId);
    const sourceParams = getWindowParamsFromSource(sourceWindow, options);
    const windowParams = {
      //active: true,  // not supported in Firefox...
      tabId: tab.id,
      ...sourceParams,
    };
    // We need to delete dimensions here to open new window smartly dimensioned by Firefox itself.
    // See https://github.com/piroor/treestyletab/issues/3959#issuecomment-5494800430
    delete windowParams.height;
    delete windowParams.left;
    delete windowParams.top;
    delete windowParams.width;
    const win = await browser.windows.create(windowParams).catch(ApiTabs.createErrorHandler());
    return win.id;
  }
}

export async function openTabsInWindow(tabs) {
  const movedTabs = await Tree.openNewWindowFromTabs(tabs);
  return movedTabs.length > 0 ? movedTabs[0].windowId : null;
}


// Records the unique id of the restored tab to "result" as soon as it is read,
// because callers identify restored tabs by it even if they are closed again.
async function restoreTab(closedTab, result) {
  const session = await browser.sessions.restore(closedTab.sessionId).catch(ApiTabs.createErrorSuppressor());
  const tabId = session?.tab?.id;
  if (!tabId)
    return;
  await Tab.waitUntilTracked(tabId);
  result.uniqueId = (await Tab.get(tabId)?.$TST.promisedUniqueId)?.id;
  result.tab = Tab.get(tabId) || null;
}

// Resolves with an item for each tab to be restored: { url, uniqueId, tab }.
// "tab" is null if the restored tab is closed again, and undefined if it is not
// restored (yet). "uniqueId" is not reliable if the tab is closed before it is
// read.
export async function restoreTabs(count) {
  const toBeRestoredTabSessions = (await browser.sessions.getRecentlyClosed({
    maxResults: browser.sessions.MAX_SESSION_RESULTS
  }).catch(ApiTabs.createErrorHandler())).filter(session => session.tab).slice(0, count);
  log('restoreTabs: toBeRestoredTabSessions = ', toBeRestoredTabSessions);
  const results = [];
  const promisedResults = [];
  for (const session of toBeRestoredTabSessions.reverse()) {
    log('restoreTabs: Tabrestoring session = ', session);
    const result = { url: session.tab.url };
    results.push(result);
    promisedResults.push(Promise.race([
      restoreTab(session.tab, result),
      wait(configs.maximumDelayUntilTabIsTracked), // failsafe
    ]));
  }
  await Promise.all(promisedResults);
  log('restoreTabs: results = ', results);
  // Some of them can be closed while waiting for others.
  await Promise.all(results.map(({ tab }) => tab && Tab.get(tab.id)?.$TST.opened.catch(_error => {})));
  for (const result of results) {
    if (result.tab && !TabsStore.ensureLivingItem(result.tab))
      result.tab = null;
  }

  const restoredTabs = results.map(result => result.tab).filter(tab => !!tab);
  if (restoredTabs.length > 0) {
    // Parallelly restored tabs can have ghost "active" state, so we need to clear them
    const activeTab = Tab.getActiveTab(restoredTabs[0].windowId);
    if (restoredTabs.some(tab => tab.id == activeTab.id))
      await TabsInternalOperation.setTabActive(activeTab);
  }

  return results;
}


export async function bookmarkTab(tab, options = {}) {
  if (options.multiselected !== false && tab.$TST.multiselected)
    return bookmarkTabs(Tab.getSelectedTabs(tab.windowId));

  if (configs.showDialogInSidebar &&
      SidebarConnection.isOpen(tab.windowId)) {
    SidebarConnection.sendMessage({
      type:     Constants.kCOMMAND_BOOKMARK_TAB_WITH_DIALOG,
      windowId: tab.windowId,
      tabId:    tab.id
    });
  }
  else {
    Bookmark.bookmarkTab(tab, {
      showDialog: true
    });
  }
}

async function bookmarkTabs(tabs) {
  if (tabs.length == 0)
    return;
  if (configs.showDialogInSidebar &&
      SidebarConnection.isOpen(tabs[0].windowId)) {
    SidebarConnection.sendMessage({
      type:     Constants.kCOMMAND_BOOKMARK_TABS_WITH_DIALOG,
      windowId: tabs[0].windowId,
      tabIds:   tabs.map(tab => tab.id)
    });
  }
  else {
    Bookmark.bookmarkTabs(tabs, {
      showDialog: true
    });
  }
}

export async function reopenInContainer(sourceTabOrTabs, cookieStoreId, options = {}) {
  let sourceTabs;
  if (Array.isArray(sourceTabOrTabs)) {
    sourceTabs = sourceTabOrTabs;
  }
  else {
    const isMultiselected = options.multiselected === false ? false : sourceTabOrTabs.$TST.multiselected;
    sourceTabs = isMultiselected ? Tab.getSelectedTabs(sourceTabOrTabs.windowId) : [sourceTabOrTabs];
  }
  if (sourceTabs.length === 0)
    return [];
  const tabs = await TabsOpen.openURIsInTabs(sourceTabs.map(tab => tab.url), {
    isOrphan: true,
    windowId: sourceTabs[0].windowId,
    cookieStoreId
  });
  await Tree.behaveAutoAttachedTabs(tabs, {
    baseTabs:  sourceTabs,
    behavior:  configs.autoAttachOnDuplicated,
    broadcast: true
  });
  return tabs;
}


export async function copyLinks(tabs, { indent, recursively } = {}) {
  if (tabs.length == 0)
    return;

  const { plainText, richText } = collectLinks(tabs, { indent, recursively });

  if (typeof navigator.clipboard.write == 'function') {
    log('trying to write data to clipboard via Clipboard API');
    try {
      const clipboardItem = new ClipboardItem({
        ['text/html']:  recursively ? `<ul>\n${richText}\n</ul>` : richText,
        ['text/plain']: plainText,
      });
      await navigator.clipboard.write([clipboardItem]);
      return;
    }
    catch(error) {
      console.error(error);
    }
    return;
  }

  try {
    navigator.clipboard.writeText(plainText);
    return;
  }
  catch(error) {
    console.error(error);
  }
}
function collectLinks(tabs, { recursively } = {}) {
  if (!recursively) {
    const plainText = tabs.map(tab => tab.url).join('\n');
    const richText  = tabs.map(toRichTextLink).join('<br>\n');
    return { plainText, richText };
  }

  const plainText = [];
  const richText  = [];
  for (const tab of tabs) {
    for (const t of SplitView.populateTabs([tab])) {
      plainText.push(`* ${t.url}`);
      richText.push(toRichTextLink(t));
    }
    if (!tab.$TST.hasChild)
      continue;
    const { plainText: childrenPlainText, richText: childrenRichText } = collectLinks(tab.$TST.children, { recursively })
    plainText[plainText.length - 1] += `\n${childrenPlainText.replace(/^/gm, '  ')}`;
    richText[richText.length - 1] += `\n<ul>\n${childrenRichText}\n</ul>`;
  }

  return {
    plainText: plainText.join('\n'),
    richText:  richText.map(item => `<li>${item}</li>`).join('\n'),
  };
}
function toRichTextLink(tab) {
  return `<a href="${sanitizeForHTMLText(tab.url)}">${sanitizeForHTMLText(tab.title)}</a>`;
}

export async function generateQRCode(tab) {
  if (!tab.active) {
    const promisedRestore = tab.discarded && new Promise(async (resolve, _reject) => {
      const onUpdated = (_updatedTabId, changeInfo, _tab) => {
        if (changeInfo.status != 'complete')
          return;
        browser.tabs.onUpdated.removeListener(onUpdated);
        resolve();
      };
      browser.tabs.onUpdated.addListener(onUpdated, { tabId: tab.id });
    });

    TabsInternalOperation.activateTab(tab);

    await promisedRestore;
  }

  const granted = await Permissions.isGranted(Permissions.ALL_URLS);
  if (!granted) {
    if (SidebarConnection.isOpen(tab.windowId)) {
      return SidebarConnection.sendMessage({
        type:     Constants.kCOMMAND_SHARE_URL_WITH_DIALOG,
        windowId: tab.windowId,
        url:      tab.url,
      });
    }
    // the command is invoked from the context menu on a tab in the sidebar, so we don't need to take care other cases.
    return;
  }

  const devicePixelRatio = await browser.runtime.sendMessage({
    type:     Constants.kCOMMAND_GET_DEVICE_PIXEL_RATIO,
    windowId: tab.windowId,
  }) || window.devicePixelRatio;

  ShareQRCode.showInTab(tab.id, {
    sharedURL: tab.url,
    devicePixelRatio,
  });
}


SidebarConnection.onMessage.addListener(async (windowId, message) => {
  switch (message.type) {
    case Constants.kCOMMAND_NEW_TAB_AS: {
      const baseTab = Tab.get(message.baseTabId);
      if (baseTab)
        openNewTabAs({
          baseTab,
          as:            message.as,
          cookieStoreId: message.cookieStoreId,
          inBackground:  message.inBackground,
          url:           message.url,
        });
    }; break;

    case Constants.kCOMMAND_PERFORM_TABS_DRAG_DROP:
      performTreeItemsDragDropWithMessage(message);
      break;

    case Constants.kCOMMAND_TOGGLE_MUTED_FROM_SOUND_BUTTON: {
      await Tab.waitUntilTracked(message.tabId);
      const root = Tab.get(message.tabId);
      log('toggle muted state from sound button: ', message, root);
      if (!root)
        break;

      const multiselected = root.$TST.multiselected;
      const tabs = multiselected ?
        Tab.getSelectedTabs(root.windowId, { iterator: true }) :
        [root] ;
      const toBeMuted = (!multiselected && root.$TST.subtreeCollapsed) ?
        !root.$TST.maybeMuted :
        !root.$TST.muted ;

      log('  toBeMuted: ', toBeMuted);
      if (!multiselected &&
          root.$TST.subtreeCollapsed) {
        const tabsInTree = [root, ...root.$TST.descendants];
        let toBeUpdatedTabs = tabsInTree.filter(tab =>
          // The "audible" possibly become "false" when the tab is
          // really audible but muted.
          // However, we can think more simply and robustly.
          //  - We need to mute "audible" tabs.
          //  - We need to unmute "muted" tabs.
          // So, tabs which any of "audible" or "muted" is "true"
          // have enough reason to be updated.
          (tab.audible || tab.mutedInfo.muted) &&
            // And we really need to update only tabs not been the
            // expected state.
            (tab.$TST.muted != toBeMuted)
        );
        // but if there is no target tab, we should update all of the tab and descendants.
        if (toBeUpdatedTabs.length == 0)
          toBeUpdatedTabs = tabsInTree.filter(tab =>
            tab.$TST.muted != toBeMuted
          );
        log('  toBeUpdatedTabs: ', toBeUpdatedTabs);
        for (const tab of toBeUpdatedTabs) {
          browser.tabs.update(tab.id, {
            muted: toBeMuted
          }).catch(ApiTabs.createErrorHandler(ApiTabs.handleMissingTabError));
        }
      }
      else {
        log('  tabs: ', tabs);
        for (const tab of tabs) {
          browser.tabs.update(tab.id, {
            muted: toBeMuted
          }).catch(ApiTabs.createErrorHandler(ApiTabs.handleMissingTabError));
        }
      }
    }; break;

    case Constants.kCOMMAND_TOGGLE_STICKY:
      toggleSticky([Tab.get(message.tabId)]);
      return;

    case Constants.kCOMMAND_NEW_WINDOW_FROM_NATIVE_TAB_GROUP:
      NativeTabGroups.moveGroupToNewWindow(message);
      return;
  }
});

browser.runtime.onMessage.addListener((message, sender) => {
  switch (message.type) {
    // for automated tests
    case Constants.kCOMMAND_PERFORM_TABS_DRAG_DROP:
      performTreeItemsDragDropWithMessage(message);
      break;

    case Constants.kCOMMAND_UPDATE_NATIVE_TAB_GROUP: {
      const updates = {};
      if ('title' in message) {
        updates.title = message.title;
      }
      if ('color' in message) {
        updates.color = message.color;
      }
      browser.tabGroups.update(message.groupId, updates);
    }; break;

    case Constants.kCOMMAND_INVOKE_NATIVE_TAB_GROUP_MENU_PANEL_COMMAND:
      switch (message.command) {
        case 'addNewTabInGroup': (async () => {
          const windowId = message.windowId || sender.tab?.windowId;
          const lastMember = TabGroup.getLastMember(message.groupId);
          const tab = await TabsOpen.openNewTab({
            insertAfter:  lastMember.$TST?.lastDescendant || lastMember,
            windowId,
            inBackground: false,
          }).catch(TabsOpen.handleFailureToOpenTabs);
          if (tab)
            NativeTabGroups.addTabsToGroup([tab], message.groupId);
        })(); break;

        case 'moveGroupToNewWindow':
          NativeTabGroups.moveGroupToNewWindow({
            windowId: message.windowId || sender.tab?.windowId,
            groupId:  message.groupId,
          });
          break;

        case 'saveAndCloseGroup':
        case 'deleteGroup': (async () => {
          const toBeSaved = message.command == 'saveAndCloseGroup';
          const windowId = message.windowId || sender.tab?.windowId;
          const members = TabGroup.getMembers(message.groupId);
          const canceled = (await browser.runtime.sendMessage({
            type: Constants.kCOMMAND_NOTIFY_TABS_CLOSING,
            tabs: members.map(tab => tab.$TST.sanitized),
            windowId,
          }).catch(ApiTabs.createErrorHandler())) === false;
          if (canceled)
            return;
          if (toBeSaved)
            saveAndCloseGroup(message.groupId, members).catch(TabsOpen.handleFailureToOpenTabs);
          else
            TabsInternalOperation.removeTabs(members, { discardGroups: true });
        })(); break;

        case 'ungroupTabs':
        case 'cancel': {
          const members = TabGroup.getMembers(message.groupId);
          NativeTabGroups.removeTabsFromGroup(members);
        }; break;

        case 'done':
          break;
      }
      break;
  }
});


async function collectBookmarkItems(root, { recursively,  grouped } = {}) {
  let items = await browser.bookmarks.getChildren(root.id);
  if (recursively) {
    let expandedItems = [];
    for (const item of items) {
      switch (item.type) {
        case 'bookmark':
          expandedItems.push(item);
          break;
        case 'folder':
          expandedItems = expandedItems.concat(await collectBookmarkItems(item, { recursively }));
          break;
      }
    }
    items = expandedItems;
  }
  else {
    items = items.filter(item => item.type == 'bookmark');
  }
  if (grouped ||
      countMatched(items, item => !Bookmark.BOOKMARK_TITLE_DESCENDANT_MATCHER.test(item.title)) > 1) {
    for (const item of items) {
      item.title = Bookmark.BOOKMARK_TITLE_DESCENDANT_MATCHER.test(item.title) ?
        item.title.replace(Bookmark.BOOKMARK_TITLE_DESCENDANT_MATCHER, '>$1 ') :
        `> ${item.title}`;
    }
    items.unshift({
      title: '',
      url:   TabsGroup.makeGroupTabURI({
        title: root.title,
        ...TabsGroup.temporaryStateParams(configs.groupTabTemporaryStateForNewTabsFromBookmarks),
      }),
      group:     true,
      discarded: false,
    });
  }
  return items;
}

async function openBookmarksWithStructure(items, { activeIndex = 0, discarded } = {}) {
  if (typeof discarded == 'undefined')
    discarded = configs.openAllBookmarksWithStructureDiscarded;

  const structure = Bookmark.getTreeStructureFromBookmarks(items);

  const windowId = TabsStore.getCurrentWindowId() || (await browser.windows.getCurrent()).id;
  const results = await TabsOpen.openURIsInTabs(
    // we need to isolate it - unexpected parameter like "index" will break the behavior.
    items.map(bookmark => ({
      url:           bookmark.url,
      title:         bookmark.title,
      cookieStoreId: bookmark.cookieStoreId,
    })),
    {
      windowId,
      isOrphan:      true,
      inBackground:  true,
      fixPositions:  true,
      discarded,
      allowFailures: true,
    }
  );
  const tabs = results.filter(tab => !!tab);
  if (tabs.length == 0)
    return;

  // The next one is activated instead of a failed one.
  TabsInternalOperation.activateTab(results.find((tab, index) => !!tab && index >= activeIndex) || tabs[tabs.length - 1]);
  await Tree.applyTreeStructureToTabs(tabs, TreeBehavior.removeItemsFromTreeStructure(structure, index => !results[index]));

  // tabs can be opened at middle of an existing tree due to browser.tabs.insertAfterCurrent=true
  const referenceTabs = TreeBehavior.calculateReferenceItemsFromInsertionPosition(tabs, {
    context:      Constants.kINSERTION_CONTEXT_CREATED,
    insertAfter:  tabs[0].$TST.previousTab,
    insertBefore: tabs[tabs.length - 1].$TST.nextTab
  });
  if (referenceTabs.parent)
    await Tree.attachTabTo(tabs[0], referenceTabs.parent, {
      insertAfter:  referenceTabs.insertAfter,
      insertBefore: referenceTabs.insertBefore
    });
}

export async function openAllBookmarksWithStructure(id, { discarded, recursively, grouped } = {}) {
  if (typeof discarded == 'undefined')
    discarded = configs.openAllBookmarksWithStructureDiscarded;
  if (typeof grouped == 'undefined')
    grouped = !configs.suppressGroupTabForStructuredTabsFromBookmarks;

  let item = await browser.bookmarks.get(id);
  if (Array.isArray(item))
    item = item[0];
  if (!item)
    return;

  if (item.type != 'folder') {
    item = await browser.bookmarks.get(item.parentId);
    if (Array.isArray(item))
      item = item[0];
  }

  const items = await collectBookmarkItems(item, {
    recursively,
    grouped,
  });
  const activeIndex = items.findIndex(item => !item.group);

  openBookmarksWithStructure(items, { activeIndex, discarded }).catch(TabsOpen.handleFailureToOpenTabs);
}

// There is no WebExtensions API to save a native tab group, but Firefox saves a
// group when all of its members are removed at once.
async function saveAndCloseGroup(groupId, members) {
  if (members.length == 0)
    return;

  // Firefox never saves groups of private windows, so just close them.
  if (members[0].incognito) {
    await TabsInternalOperation.removeTabs(members);
    return;
  }

  const windowId = members[0].windowId;
  // don't close the window
  const allTabs = await browser.tabs.query({ windowId });
  let replacingTab = null;
  if (allTabs.every(tab => tab.groupId == groupId))
    replacingTab = await TabsOpen.openNewTab({ windowId, isOrphan: true, inBackground: true });

  // A single tab is removed without saving its group, so we need to remove it
  // together with a temporary blank tab, which is never saved.
  if (members.length == 1) {
    let blankTab = null;
    try {
      blankTab = await browser.tabs.create({ windowId, url: 'about:blank', active: false });
      await browser.tabs.group({ groupId, tabIds: [blankTab.id] });
    }
    catch(error) {
      // The group cannot be saved, so it is left as is.
      console.error(`saveAndCloseGroup(${groupId}): failed to add a temporary tab: ${error}`);
      const temporaryTabIds = [blankTab?.id, replacingTab?.id].filter(id => !!id);
      if (temporaryTabIds.length > 0)
        await browser.tabs.remove(temporaryTabIds).catch(ApiTabs.createErrorSuppressor(ApiTabs.handleMissingTabError));
      return;
    }
    await Tab.waitUntilTracked(blankTab.id);
    const trackedBlankTab = Tab.get(blankTab.id);
    trackedBlankTab.$TST.temporary = true; // it must not be restored later
    members = [...members, trackedBlankTab];
  }

  await TabsInternalOperation.removeTabs(members);
}
