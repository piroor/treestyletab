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
  configs,
  wait,
  stack,
} from '/common/common.js';
import * as ApiTabs from '/common/api-tabs.js';
import * as Constants from '/common/constants.js';
import * as SidebarConnection from '/common/sidebar-connection.js';
import * as TabsInternalOperation from '/common/tabs-internal-operation.js';
import * as TabsStore from '/common/tabs-store.js';
import * as TreeBehavior from '/common/tree-behavior.js';
import * as UserOperationBlocker from '/common/user-operation-blocker.js';

import MetricsData from '/common/MetricsData.js';
import { Tab, TreeItem } from '/common/TreeItem.js';

import * as Commands from './commands.js';
import * as TabsMove from './tabs-move.js';
import * as TabsOpen from './tabs-open.js';
import * as Tree from './tree.js';
import * as TreeTransaction from './tree-transaction.js';

function log(...args) {
  internalLogger('background/tree-structure', ...args);
}

export const onTabAttachedFromRestoredInfo = new EventListenerManager();

let mRecentlyClosedTabs = [];
let mRecentlyClosedTabsTreeStructure = [];

export function startTracking() {
  Tab.onCreated.addListener((tab, _info) => { reserveToSaveTreeStructure(tab.windowId); });
  Tab.onRemoved.addListener((tab, info) => {
    if (!info.isWindowClosing)
      reserveToSaveTreeStructure(tab.windowId);
  });
  Tab.onMoved.addListener((tab, _info) => { reserveToSaveTreeStructure(tab.windowId); });
  Tab.onUpdated.addListener((tab, info) => {
    if ('openerTabId' in info)
      reserveToSaveTreeStructure(tab.windowId);
  });
  Tree.onAttached.addListener((tab, _info) => { reserveToSaveTreeStructure(tab.windowId); });
  Tree.onDetached.addListener((tab, _info) => { reserveToSaveTreeStructure(tab.windowId); });
  Tree.onSubtreeCollapsedStateChanging.addListener(tab => { reserveToSaveTreeStructure(tab.windowId); });
}

export function reserveToSaveTreeStructure(windowId) {
  const win = TabsStore.windows.get(windowId);
  if (!win)
    return;

  if (win.waitingToSaveTreeStructure)
    clearTimeout(win.waitingToSaveTreeStructure);
  win.waitingToSaveTreeStructure = setTimeout(() => {
    saveTreeStructure(windowId);
  }, 150);
}
async function saveTreeStructure(windowId) {
  const win = TabsStore.windows.get(windowId);
  if (!win)
    return;

  const nativeWin = await browser.windows.get(windowId).catch(ApiTabs.createErrorSuppressor());
  if (!nativeWin)
    return;

  const structure = TreeBehavior.getTreeStructureFromTabs(Tab.getAllTabs(windowId));
  await browser.sessions.setWindowValue(
    windowId,
    Constants.kWINDOW_STATE_TREE_STRUCTURE,
    structure
  ).catch(ApiTabs.createErrorSuppressor());
}

function findStructureOffset(uniqueIds, structure) {
  if (!structure.length)
    return 0;
  if (structure.length > uniqueIds.length)
    return -1;

  const offset = uniqueIds.indexOf(structure[0].id);
  if (offset < 0 ||
      offset + structure.length > uniqueIds.length)
    return -1;

  for (let index = 1; index < structure.length; index++) {
    if (uniqueIds[offset + index] != structure[index].id)
      return -1;
  }

  return offset;
}

export async function loadTreeStructure(windows, restoredFromCacheResults) {
  log('loadTreeStructure ', restoredFromCacheResults);
  MetricsData.add('loadTreeStructure: start');
  return MetricsData.addAsync('loadTreeStructure: restoration for windows', Promise.all(windows.map(async win => {
    if (restoredFromCacheResults &&
        restoredFromCacheResults.get(win.id)) {
      log(`skip tree structure restoration for window ${win.id} (restored from cache)`);
      return;
    }
    const tabs = Tab.getAllTabs(win.id);
    let windowStateCompletelyApplied = false;
    try {
      const structure = await browser.sessions.getWindowValue(win.id, Constants.kWINDOW_STATE_TREE_STRUCTURE).catch(ApiTabs.createErrorHandler());
      let uniqueIds = tabs.map(tab => tab.$TST.uniqueId || '?');
      MetricsData.add('loadTreeStructure: read stored data');
      if (structure &&
          structure.length > 0 &&
          structure.length <= tabs.length) {
        uniqueIds = uniqueIds.map(id => id.id);
        let tabsOffset;
        if (structure[0].id) {
          tabsOffset = findStructureOffset(uniqueIds, structure);
          windowStateCompletelyApplied = tabsOffset > -1;
        }
        else {
          tabsOffset = 0;
          windowStateCompletelyApplied = structure.length == tabs.length;
        }
        if (tabsOffset > -1) {
          const structureRestoreTabs = tabs.slice(tabsOffset, tabsOffset + structure.length);
          await Tree.applyTreeStructureToTabs(structureRestoreTabs, structure, {
            // Restoring the last saved state, so persistent relations of tabs are already saved.
            skipPersistentRelationsUpdate: true,
          });
          for (const tab of structureRestoreTabs) {
            tab.$TST.temporaryMetadata.set('treeStructureAlreadyRestoredFromSessionData', true);
          }
          MetricsData.add('loadTreeStructure: Tree.applyTreeStructureToTabs');
        }
        else {
          MetricsData.add('loadTreeStructure: mismatched signature');
        }
      }
      else {
        MetricsData.add('loadTreeStructure: no valid structure information');
      }
    }
    catch(error) {
      console.log(`TreeStructure.loadTreeStructure: Fatal error, ${error}`, stack(error.stack));
      MetricsData.add('loadTreeStructure: failed to apply tree structure');
    }
    if (!windowStateCompletelyApplied) {
      log(`Tree information for the window ${win.id} is not same to actual state. Fallback to restoration from tab relations.`);
      MetricsData.add('loadTreeStructure: fallback to reserveToAttachTabFromRestoredInfo');
      const unattachedTabs = new Set(tabs);
      for (const tab of tabs) {
        reserveToAttachTabFromRestoredInfo(tab, {
          keepCurrentTree: true,
          canCollapse:     true
        }).then(attached => {
          if (attached ||
              tab.$TST.parent ||
              tab.$TST.hasChild)
            unattachedTabs.delete(tab);
        });
      }
      await reserveToAttachTabFromRestoredInfo.promisedDone;
      MetricsData.add('loadTreeStructure: attachTabFromRestoredInfo finish');

      // unknown tabs may appear inside tree, so we need to fixup tree based on their position.
      for (const tab of unattachedTabs) {
        const action = Tree.detectTabActionFromNewPosition(tab, {
          fromIndex:     tabs.length - 1,
          toIndex:       tab.index,
          isTabCreating: true,
        });
        switch (action.action) {
          default:
            break;

          case 'attach':
          case 'detach':
            log('loadTreeStructure: apply action for unattached tab: ', tab, action);
            await action.applyIfNeeded();
            break;
        }
      }
      MetricsData.add('loadTreeStructure: finish to fixup tree structure');
    }
    Tab.dumpAll();
  })));
}

async function reserveToAttachTabFromRestoredInfo(tab, options = {}) {
  if (reserveToAttachTabFromRestoredInfo.waiting)
    clearTimeout(reserveToAttachTabFromRestoredInfo.waiting);
  reserveToAttachTabFromRestoredInfo.tasks.push({ tab, options: options });
  if (!reserveToAttachTabFromRestoredInfo.promisedDone) {
    reserveToAttachTabFromRestoredInfo.promisedDone = new Promise((resolve, _reject) => {
      reserveToAttachTabFromRestoredInfo.onDone = resolve;
    });
  }
  reserveToAttachTabFromRestoredInfo.waiting = setTimeout(async () => {
    reserveToAttachTabFromRestoredInfo.waiting = null;
    const tasks = reserveToAttachTabFromRestoredInfo.tasks.slice(0);
    reserveToAttachTabFromRestoredInfo.tasks = [];
    const bulk = tasks.length > 1;
    const attachedResults = [];
    // Any error must not prevent resolving the promise, because callers
    // (e.g. loadTreeStructure()) wait for it.
    try {
      // Phase 0: resolve all unique IDs before collecting info
      await Tab.waitUntilTracked(tasks.map(task => task.tab.id));
      // Phase 1: collect restored info for all tabs in parallel
      // Infos can be null (already restored) or false (failed, e.g. the tab is closed while processing).
      const restoredInfos = await Promise.all(tasks.map((task, index) =>
        collectRestoredTabInfo(task.tab, {
          ...task.options,
          canCollapse: task.options.canCollapse || bulk,
        }).catch(error => {
          console.log(`TreeStructure.reserveToAttachTabFromRestoredInfo: Fatal error on processing task ${index}, ${error}`, stack(error.stack));
          return false;
        })
      ));
      const restoredInfoById = new Map(
        restoredInfos
          .filter(info => !!info)
          .map(info => [info.tab.id, info])
      );
      // Phase 2: apply tree structure sequentially
      // Wrap in TreeTransaction to batch all kCOMMAND_APPLY_TREE_TRANSACTION
      // messages into a single sidebar message.
      await TreeTransaction.run(async () => {
        for (const info of restoredInfos) {
          if (!info) {
            attachedResults.push(false);
            continue;
          }
          if (info.done)
            continue;
          try {
            attachedResults.push(await applyRestoredTabInfo(info, restoredInfoById));
          }
          catch(error) {
            console.log(`TreeStructure.reserveToAttachTabFromRestoredInfo: Fatal error applying info, ${error}`, stack(error.stack));
            attachedResults.push(false);
          }
        }
      });
    }
    catch(error) {
      console.log(`TreeStructure.reserveToAttachTabFromRestoredInfo: Fatal error, ${error}`, stack(error.stack));
      attachedResults.push(false);
    }
    finally {
      if (typeof reserveToAttachTabFromRestoredInfo.onDone == 'function')
        reserveToAttachTabFromRestoredInfo.onDone(attachedResults.flat().every(attached => !!attached));
      delete reserveToAttachTabFromRestoredInfo.onDone;
      delete reserveToAttachTabFromRestoredInfo.promisedDone;
      Tab.dumpAll();
    }
  }, 100);
  return reserveToAttachTabFromRestoredInfo.promisedDone;
}
reserveToAttachTabFromRestoredInfo.waiting = null;
reserveToAttachTabFromRestoredInfo.tasks   = [];
reserveToAttachTabFromRestoredInfo.promisedDone = null;


// Rebuilds trees from relations saved to the session per tab, for cases that
// tree structure is unexpectedly lost on restart, e.g.
// https://github.com/piroor/treestyletab/issues/3993
// Only root tabs having a saved ancestor in the same window are processed, to
// keep the current tree as is and to avoid attaching tabs to their opener.
// This returns the number of tabs attached to a parent.
async function tryRecoverTreeStructure() {
  const rootTabs = [];
  for (const win of TabsStore.windows.values()) {
    for (const tab of Tab.getAllTabs(win.id)) {
      if (!tab.pinned &&
          !tab.$TST.parent)
        rootTabs.push(tab);
    }
  }
  const savedAncestors = await Promise.all(rootTabs.map(tab =>
    browser.sessions.getTabValue(tab.id, Constants.kPERSISTENT_ANCESTORS).catch(ApiTabs.createErrorHandler())
  ));
  const recoverableTabs = rootTabs.filter((tab, index) => (
    TabsStore.ensureLivingItem(tab) &&
    (savedAncestors[index] || []).some(id => {
      const ancestor = Tab.getByUniqueId(id);
      return (
        ancestor &&
        ancestor != tab &&
        !ancestor.pinned &&
        ancestor.windowId == tab.windowId
      );
    })
  ));
  log('tryRecoverTreeStructure: recoverable tabs: ', () => recoverableTabs.map(dumpTab));
  if (recoverableTabs.length == 0)
    return 0;

  for (const tab of recoverableTabs) {
    reserveToAttachTabFromRestoredInfo(tab, {
      keepCurrentTree:       true,
      canCollapse:           true,
      ignoreAlreadyRestored: true,
    });
  }
  await reserveToAttachTabFromRestoredInfo.promisedDone;
  return recoverableTabs.filter(tab => TabsStore.ensureLivingItem(tab) && tab.$TST.parent).length;
}

browser.runtime.onMessage.addListener((message, _sender) => {
  if (!message?.type)
    return;

  switch (message.type) {
    case Constants.kCOMMAND_TRY_RECOVER_TREE_STRUCTURE:
      return tryRecoverTreeStructure();
  }
});


async function collectRestoredTabInfo(tab, options = {}) {
  log('collectRestoredTabInfo ', tab, options);
  if (!options.ignoreAlreadyRestored &&
      tab.$TST.temporaryMetadata.has('treeStructureAlreadyRestoredFromSessionData')) {
    log(' => already restored ', tab.id);
    return null;
  }

  let uniqueId, insertBefore, insertAfter, ancestors, children, states, collapsed /* for backward compatibility */;
  // eslint-disable-next-line prefer-const
  [uniqueId, insertBefore, insertAfter, ancestors, children, states, collapsed] = await Promise.all([
    options.uniqueId || tab.$TST.uniqueId || tab.$TST.promisedUniqueId,
    browser.sessions.getTabValue(tab.id, Constants.kPERSISTENT_INSERT_BEFORE).catch(ApiTabs.createErrorHandler()),
    browser.sessions.getTabValue(tab.id, Constants.kPERSISTENT_INSERT_AFTER).catch(ApiTabs.createErrorHandler())
      // This legacy should be removed after legacy data are cleared enough, maybe after Firefox 128 is released.
      // It is used only when the current one is missing, so we don't need to read it for other tabs.
      .then(insertAfter => insertAfter || browser.sessions.getTabValue(tab.id, Constants.kPERSISTENT_INSERT_AFTER_LEGACY).catch(ApiTabs.createErrorHandler())),
    browser.sessions.getTabValue(tab.id, Constants.kPERSISTENT_ANCESTORS).catch(ApiTabs.createErrorHandler()),
    browser.sessions.getTabValue(tab.id, Constants.kPERSISTENT_CHILDREN).catch(ApiTabs.createErrorHandler()),
    tab.$TST.getPermanentStates(),
    browser.sessions.getTabValue(tab.id, Constants.kPERSISTENT_SUBTREE_COLLAPSED).catch(ApiTabs.createErrorHandler()) // for backward compatibility
  ]);
  ancestors = ancestors || [];
  children  = children  || [];
  const maybeRecycledTab = tab.active && ancestors.length == 0 && children.length == 0;
  log(`persistent references for ${dumpTab(tab)} (${uniqueId.id}): `, {
    insertBefore, insertAfter,
    ancestors: ancestors.join(', '),
    children:  children.join(', '),
    states,
    collapsed
  });
  if (collapsed && !states.includes(Constants.kTAB_STATE_SUBTREE_COLLAPSED)) {
    // migration
    states.push(Constants.kTAB_STATE_SUBTREE_COLLAPSED);
    browser.sessions.removeTabValue(tab.id, Constants.kPERSISTENT_SUBTREE_COLLAPSED).catch(ApiTabs.createErrorSuppressor());
  }
  insertBefore = Tab.getByUniqueId(insertBefore);
  insertAfter  = Tab.getByUniqueId(insertAfter);
  ancestors    = ancestors.map(Tab.getByUniqueId);
  children     = children.map(Tab.getByUniqueId);
  log(' => references: ', tab.id, () => ({
    insertBefore: dumpTab(insertBefore),
    insertAfter:  dumpTab(insertAfter),
    ancestors:    ancestors.map(dumpTab).join(', '),
    children:     children.map(dumpTab).join(', ')
  }));
  if (configs.fixupTreeOnTabVisibilityChanged) {
    ancestors = ancestors.filter(ancestor => ancestor && (ancestor.hidden == tab.hidden));
    children = children.filter(child => child && (child.hidden == tab.hidden));
    log(' ==> references: ', tab.id, () => ({
      ancestors: ancestors.map(dumpTab).join(', '),
      children:  children.map(dumpTab).join(', ')
    }));
  }

  // clear wrong positioning information
  if (tab.pinned ||
      insertBefore?.pinned)
    insertBefore = null;
  const nextOfInsertAfter = insertAfter?.$TST.nextTab;
  if (nextOfInsertAfter &&
      nextOfInsertAfter.pinned)
    insertAfter = null;

  return {
    tab, insertBefore, insertAfter,
    ancestors, children,
    active:           tab.active,
    maybeRecycledTab,
    subtreeCollapsed: states.includes(Constants.kTAB_STATE_SUBTREE_COLLAPSED),
    keepCurrentTree:  options.keepCurrentTree,
    canCollapse:      options.canCollapse,
    processChildren:  options.children,
  };
}

const isInTreeOf = (tab, root) => tab == root || tab.$TST.ancestors.includes(root);

// Neighbors recorded for a tab are outdated, if they or its ancestor are moved
// after it is closed. They are available only when the tab is placed in the tree
// of the ancestor with them.
function isPlacedInTreeOf(ancestor, { tab, insertBefore, insertAfter }, restoredInfoById = new Map()) {
  const getPreviousTab = tab => tab.hidden ? tab.$TST.unsafePreviousTab : tab.$TST.previousTab;
  let previousTab = insertAfter || (insertBefore && getPreviousTab(insertBefore));
  while (previousTab) {
    if (previousTab != tab) {
      if (isInTreeOf(previousTab, ancestor))
        return true;
      // Tabs restored together are possibly not attached yet.
      if (!restoredInfoById.get(previousTab.id)?.ancestors.includes(ancestor))
        return false;
    }
    previousTab = getPreviousTab(previousTab);
  }
  return false;
}

async function applyRestoredTabInfo(info, restoredInfoById) {
  const { tab, insertBefore, insertAfter, ancestors, children,
    active, maybeRecycledTab, subtreeCollapsed,
    keepCurrentTree, canCollapse, processChildren } = info;

  info.done = true;

  let attached = false;
  for (const ancestor of ancestors) {
    if (!ancestor)
      continue;
    log(' attach to old ancestor: ', tab.id, { child: tab, parent: ancestor });
    await Tree.attachTabTo(tab, ancestor, {
      insertBefore: isPlacedInTreeOf(ancestor, { tab, insertBefore }, restoredInfoById) ? insertBefore : null,
      insertAfter:  isPlacedInTreeOf(ancestor, { tab, insertAfter }, restoredInfoById) ? insertAfter : null,
      dontExpand:   !active,
      forceExpand:  active,
      broadcast:    true
    });
    attached = true;
    break;
  }
  if (!attached) {
    const opener = tab.$TST.openerTab;
    if (opener &&
        configs.syncParentTabAndOpenerTab) {
      log(' attach to opener: ', tab.id, { child: tab, parent: opener });
      await Tree.attachTabTo(tab, opener, {
        dontExpand:  !active,
        forceExpand: active,
        broadcast:   true,
        insertAt:    Constants.kINSERT_NEAREST
      });
    }
    else if (tab.$TST.nearestCompletelyOpenedNormalFollowingTab ||
             tab.$TST.nearestCompletelyOpenedNormalPrecedingTab) {
      log(' attach from position: ', tab.id);
      onTabAttachedFromRestoredInfo.dispatch(tab, {
        toIndex:       tab.index,
        fromIndex:     Tab.getLastTab(tab.windowId).index,
        // It is not moved by the user, so its children must not be detached.
        isTabCreating: true
      });
    }
  }
  if (!keepCurrentTree &&
      // the restored tab is a root tab
      ancestors.length == 0 &&
      // but attached to any parent based on its restored position
      tab.$TST.parent &&
      // when not in-middle position of existing tree (safely detachable position)
      !tab.$TST.nextSiblingTab) {
    Tree.detachTab(tab, {
      broadcast: true
    });
  }
  const attachedFromChildren = [];
  if (processChildren) {
    await TreeTransaction.run(async () => {
      let firstInTree = tab.$TST.firstChild || tab;
      let lastInTree  = tab.$TST.lastDescendant || tab;
      for (const child of children) {
        if (!child)
          continue;

        // We must restore subtree from edge, because detection logic of the
        // "dontMove" parameter depends on completely restored subtree.
        const childInfo = restoredInfoById.get(child.id);
        if (childInfo && !childInfo.done)
          attachedFromChildren.push(await applyRestoredTabInfo(childInfo, restoredInfoById));

        await Tree.attachTabTo(child, tab, {
          dontExpand:  !child.active,
          forceExpand: active,
          insertAt:    Constants.kINSERT_NEAREST,
          dontMove:    child.index >= firstInTree.index && child.index <= lastInTree.index + 1,
          broadcast:   true
        });
        if (child.index < firstInTree.index)
          firstInTree = child;
        else if (child.index > lastInTree.index)
          lastInTree = child.$TST.lastDescendant || child;
      }
    });
  }

  log('restore subtree collapsed state: ', tab.id, { current: tab.$TST.subtreeCollapsed, expected: subtreeCollapsed, canCollapse });
  if (canCollapse &&
      tab.$TST.subtreeCollapsed != subtreeCollapsed) {
    await Tree.collapseExpandSubtree(tab, {
      broadcast: true,
      collapsed: subtreeCollapsed,
      justNow:   true
    });
  }

  const updateCollapsedState = () => {
    const shouldBeCollapsed = tab.$TST.ancestors.some(ancestor => ancestor.$TST.collapsed || ancestor.$TST.subtreeCollapsed);
    log('update collapsed state: ', tab.id, { current: tab.$TST.collapsed, expected: shouldBeCollapsed });
    if (canCollapse &&
        tab.$TST.collapsed != shouldBeCollapsed) {
      Tree.collapseExpandTabAndSubtree(tab, {
        broadcast: true,
        collapsed: !tab.$TST.collapsed,
        justNow:   true
      });
    }
  };

  // On a crash recovery or a manual session restoration, the active tab will be
  // recycled as a part of the restored tree. Setting the flag
  // `treeStructureAlreadyRestoredFromSessionData` will block the later tree
  // restoration for the recycled tab, as the result we may get broken tree
  // accidentally. Thus we need to keep such a "to-be-recycled" tab unflagged.
  if (!maybeRecycledTab)
    tab.$TST.temporaryMetadata.set('treeStructureAlreadyRestoredFromSessionData', true);

  updateCollapsedState();

  if (attachedFromChildren.length == 0)
    return attached;

  return [attached, ...attachedFromChildren.flat()];
}

const mRestoringTabs = new Map();
const mMaxRestoringTabs = new Map();
const mRestoredTabIds = new Set();
const mProcessingTabRestorations = [];

Tab.onRestored.addListener(tab => {
  log('onTabRestored ', dumpTab(tab));
  mProcessingTabRestorations.push(async () => {
    const count = mRestoringTabs.get(tab.windowId) || 0;
    if (count == 0) {
      setTimeout(() => {
        const count = mRestoringTabs.get(tab.windowId) || 0;
        if (count > 0) {
          UserOperationBlocker.blockIn(tab.windowId, { throbber: true });
          UserOperationBlocker.setProgress(0, tab.windowId);
        }
      }, configs.delayToBlockUserOperationForTabsRestoration);
    }
    mRestoringTabs.set(tab.windowId, count + 1);
    const maxCount = mMaxRestoringTabs.get(tab.windowId) || 0;
    mMaxRestoringTabs.set(tab.windowId, Math.max(count, maxCount));

    // The window is kept blocked until all tabs are finished, so this must be
    // finished even if something fails.
    let promisedRestored;
    try {
      const uniqueId = await tab.$TST.promisedUniqueId;
      mRestoredTabIds.add(uniqueId.id);

      if (count == 0) {
        // Force restore recycled active tab.
        // See also: https://github.com/piroor/treestyletab/issues/2191#issuecomment-489271889
        const activeTab = Tab.getActiveTab(tab.windowId);
        const [uniqueId, restoredUniqueId] = activeTab ? await Promise.all([
          activeTab.$TST.promisedUniqueId,
          browser.sessions.getTabValue(activeTab.id, Constants.kPERSISTENT_ID).catch(ApiTabs.createErrorHandler())
        ]) : [];
        // A tab without a saved ID, like one newly opened, is not a recycled one.
        if (restoredUniqueId && restoredUniqueId.id != uniqueId.id) {
          activeTab.$TST.updateUniqueId({ id: restoredUniqueId.id });
          reserveToAttachTabFromRestoredInfo(activeTab, {
            children: true
          });
        }
      }

      reserveToAttachTabFromRestoredInfo(tab, {
        children: true
      });

      promisedRestored = reserveToAttachTabFromRestoredInfo.promisedDone.then(() => {
        if (!TabsStore.ensureLivingItem(tab)) // closed again
          return;
        Tree.fixupSubtreeCollapsedState(tab, {
          justNow:   true,
          broadcast: true
        });
        SidebarConnection.sendMessage({
          type:     Constants.kCOMMAND_NOTIFY_TAB_RESTORED,
          tabId:    tab.id,
          windowId: tab.windowId
        });
      });
    }
    catch(error) {
      promisedRestored = Promise.reject(error);
    }
    promisedRestored
      .catch(error => {
        log('failed to restore a tab: ', tab.id, String(error));
      })
      .then(() => finishRestoringTab(tab));
    mProcessingTabRestorations.shift();
    if (mProcessingTabRestorations.length > 0)
      mProcessingTabRestorations[0]();
  });
  if (mProcessingTabRestorations.length == 1)
    mProcessingTabRestorations[0]();
});

function finishRestoringTab(tab) {
  let count = mRestoringTabs.get(tab.windowId) || 0;
  count--;
  if (count == 0) {
    mRestoringTabs.delete(tab.windowId);
    mMaxRestoringTabs.delete(tab.windowId);
    setTimeout(() => { // because window.requestAnimationFrame is decelerated for an invisible document.
      // unblock in the next event loop, after other asynchronous operations are finished
      UserOperationBlocker.unblockIn(tab.windowId, { throbber: true });
    }, 0);

    const countToBeRestored = mRecentlyClosedTabs.filter(tab => !mRestoredTabIds.has(tab.uniqueId)).length;
    log('countToBeRestored: ', countToBeRestored);
    if (countToBeRestored > 0)
      tryRestoreClosedSetFor(tab, countToBeRestored);
    mRestoredTabIds.clear();
  }
  else {
    mRestoringTabs.set(tab.windowId, count);
    const maxCount = mMaxRestoringTabs.get(tab.windowId);
    UserOperationBlocker.setProgress(Math.round((maxCount - count) / maxCount * 100), tab.windowId);
  }
}

browser.windows.onRemoved.addListener(windowId => {
  mRestoringTabs.delete(windowId);
  mMaxRestoringTabs.delete(windowId);
});


// Implementation for the "Undo Close Tab*s*" feature
// https://github.com/piroor/treestyletab/issues/2627

Tab.onRemoved.addListener((_tab, _info) => {
  const currentlyRestorable = mRecentlyClosedTabs.length > 1;

  mRecentlyClosedTabs = [];
  mRecentlyClosedTabsTreeStructure = [];

  if (currentlyRestorable)
    Tab.onChangeMultipleTabsRestorability.dispatch(false);
});

Tab.onMultipleTabsRemoving.addListener((tabs, { triggerTab, originalStructure, closedSet } = {}) => {
  if (triggerTab)
    tabs = [triggerTab, ...tabs];
  tabs = tabs.filter(tab => !tab.$TST.temporary);
  closedSet.tabs = tabs.map(tab => ({
    originalId:    tab.id,
    uniqueId:      tab.$TST.uniqueId.id,
    windowId:      tab.windowId,
    title:         tab.title,
    url:           tab.url,
    cookieStoreId: tab.cookieStoreId
  }));
  closedSet.structure = originalStructure || TreeBehavior.getTreeStructureFromTabs(tabs, {
    full:                 true,
    keepParentOfRootTabs: true
  });
  log('closedSet = ', closedSet);
});

Tab.onMultipleTabsRemoved.addListener((tabs, { triggerTab, closedSet } = {}) => {
  log('multiple tabs are removed');
  const currentlyRestorable = mRecentlyClosedTabs.length > 1;

  if (triggerTab)
    tabs = [triggerTab, ...tabs];
  const tabIds = new Set(tabs.map(tab => tab.id));
  mRecentlyClosedTabs = closedSet.tabs.filter(info => tabIds.has(info.originalId));
  // Some of them can be canceled to close, so positions of parents must be updated.
  mRecentlyClosedTabsTreeStructure = TreeBehavior.removeItemsFromTreeStructure(closedSet.structure, index => !tabIds.has(closedSet.structure[index].originalId));
  log('  structure: ', mRecentlyClosedTabsTreeStructure);

  const newlyRestorable = mRecentlyClosedTabs.length > 1;
  if (currentlyRestorable != newlyRestorable)
    Tab.onChangeMultipleTabsRestorability.dispatch(newlyRestorable);
});

let mToBeActivatedRestoredTabId = null;

function onRestoredTabActivated(activeInfo) {
  if (mToBeActivatedRestoredTabId &&
      activeInfo.tabId != mToBeActivatedRestoredTabId) {
    TabsInternalOperation.activateTab(Tab.get(mToBeActivatedRestoredTabId));
  }
  mToBeActivatedRestoredTabId = null;
}

browser.tabs.onActivated.addListener(onRestoredTabActivated);

// Places restored tabs at their recorded positions: they can be restored in a
// different order, and they can have been apart from each other. Items of the
// arrays correspond to each other.
async function placeRestoredTabs(restoredTabs, structure) {
  const memberIds = new Set(structure.map(item => item.id));
  let lastTab; // the previous one of restored tabs
  let rootIndex = 0; // positions of parents are relative to it
  for (const [index, tab] of restoredTabs.entries()) {
    const item = structure[index];
    if (item.parent < 0)
      rootIndex = index;
    if (!TabsStore.ensureLivingItem(tab))
      continue;
    // The first one has no reference tab, unless its preceding tab is known. It
    // is needed because a recreated one is placed next to the tab restored by
    // the user.
    let referenceTab = lastTab;
    const ancestor = item.parent < 0 ?
      item.ancestors.map(Tab.getByUniqueId).find(ancestor => ancestor && !ancestor.pinned && ancestor.hidden == tab.hidden && ancestor.windowId == tab.windowId) :
      restoredTabs[rootIndex + item.parent];
    // A preceding tab not closed with the set tells the position.
    if (item.previousId && !memberIds.has(item.previousId)) {
      const previousTab = Tab.getByUniqueId(item.previousId);
      if (TabsStore.ensureLivingItem(previousTab) &&
          previousTab.windowId == tab.windowId &&
          // not to split the tree of its parent
          (!ancestor || isInTreeOf(previousTab, ancestor)))
        referenceTab = previousTab;
      else if (item.parent < 0 || !ancestor) {
        // The ancestor or the preceding tab can be moved after the set is closed.
        if (ancestor && !isPlacedInTreeOf(ancestor, { tab, insertAfter: tab.$TST.previousTab }))
          await Tree.attachTabTo(tab, ancestor, { dontExpand: true, broadcast: true });
        if (ancestor || tab.index > lastTab?.index)
          referenceTab = null; // keep the current position
      }
    }
    if (referenceTab && tab.$TST.previousTab != referenceTab)
      await TabsMove.moveTabAfter(
        tab,
        referenceTab,
        { broadcast: true }
      );
    lastTab = tab;
  }
}

// Resolves with restored tabs corresponding to members of the closed set. Items
// are null for ones failed to be restored or closed again.
async function restoreClosedSetMembers(closedTabs, { alreadyRestoredTab, alreadyRestoredIndex, countToBeRestored }) {
  // The list of closed tabs is shared by all windows.
  let sessions = (await Commands.getClosedTabSessions()).filter(session => session.tab.windowId == alreadyRestoredTab.windowId);
  if (countToBeRestored <= sessions.length) {
    sessions = sessions.slice(0, countToBeRestored);
  }
  else {
    // Firefox doesn't remember all members, so others can be unrelated tabs.
    const urls = closedTabs.toSpliced(alreadyRestoredIndex, 1).map(info => info.url);
    sessions = sessions.filter(session => {
      const index = urls.indexOf(session.tab.url);
      if (index > -1)
        urls.splice(index, 1);
      return index > -1;
    });
  }

  log(`restoreClosedSetMembers: restore ${sessions.length} tabs with the sessions API`);
  const results = await Commands.restoreTabs(sessions);
  const tabsByUniqueId = new Map();
  for (const { tab } of results) {
    if (tab)
      tabsByUniqueId.set(tab.$TST.uniqueId.id, tab);
  }
  const closedAgainTabs = results.filter(result => result.tab === null);
  const missingIndices = [];
  const restoredTabs = closedTabs.map((info, index) => {
    if (index == alreadyRestoredIndex)
      return alreadyRestoredTab;
    const restoredTab = tabsByUniqueId.get(info.uniqueId);
    if (restoredTab)
      return restoredTab;
    // The user closed it again while others were being restored. Its id cannot
    // be trusted if it is closed before the id is read, so URLs of closed tabs
    // are compared also. Tabs of the same URL cannot be told apart.
    const closedAgainIndex = closedAgainTabs.findIndex(result => result.url == info.url);
    if (closedAgainIndex > -1)
      closedAgainTabs.splice(closedAgainIndex, 1);
    else if (!results.some(result => result.uniqueId == info.uniqueId))
      missingIndices.push(index);
    return null;
  });
  if (missingIndices.length == 0)
    return restoredTabs;

  log('restoreClosedSetMembers: recreate missing tabs ', missingIndices);
  const recreatedTabs = await TabsOpen.openURIsInTabs(
    missingIndices.map(index => {
      const { title, url, cookieStoreId } = closedTabs[index];
      return { title, url, cookieStoreId };
    }),
    {
      windowId:      closedTabs[alreadyRestoredIndex].windowId,
      isOrphan:      true,
      inBackground:  true,
      discarded:     true,
      fixPositions:  true,
      allowFailures: true
    }
  );
  for (const [index, tab] of recreatedTabs.entries()) {
    restoredTabs[missingIndices[index]] = tab;
  }
  // They are moved after they are opened instead of specifying their index,
  // because the tab restored by the user can be moved while this operation.
  const isRecreated = tab => tab && recreatedTabs.includes(tab);
  const precedingTabs = restoredTabs.slice(0, alreadyRestoredIndex).filter(isRecreated);
  if (precedingTabs.length > 0)
    await TabsMove.moveTabsBefore(precedingTabs, alreadyRestoredTab, { broadcast: true });
  const followingTabs = restoredTabs.slice(alreadyRestoredIndex + 1).filter(isRecreated);
  if (followingTabs.length > 0)
    await TabsMove.moveTabsAfter(followingTabs, alreadyRestoredTab, { broadcast: true });
  await TabsMove.waitUntilSynchronized(closedTabs[alreadyRestoredIndex].windowId);
  return restoredTabs;
}

async function tryRestoreClosedSetFor(tab, countToBeRestored) {
  const lastRecentlyClosedTabs = mRecentlyClosedTabs;
  const lastRecentlyClosedTabsTreeStructure = mRecentlyClosedTabsTreeStructure;
  mRecentlyClosedTabs = [];
  mRecentlyClosedTabsTreeStructure = [];
  if (lastRecentlyClosedTabs.length > 1)
    Tab.onChangeMultipleTabsRestorability.dispatch(false);

  if (!configs.undoMultipleTabsClose)
    return;

  // The tab restored by the user can be closed while restoring others.
  const restoredUniqueId = tab.$TST.uniqueId.id;
  const alreadyRestoredIndex = lastRecentlyClosedTabs.findIndex(info => info.uniqueId == restoredUniqueId && info.windowId == tab.windowId);
  log('tryRestoreClosedSetFor ', tab, lastRecentlyClosedTabs, lastRecentlyClosedTabsTreeStructure);
  if (alreadyRestoredIndex < 0) {
    log(' => not a member of restorable tab set.');
    return;
  }

  const toBeRestoredTabsCount = Math.min(
    typeof countToBeRestored == 'number' ? countToBeRestored : Number.MAX_SAFE_INTEGER,
    lastRecentlyClosedTabs.filter(tabInfo => tabInfo.uniqueId != restoredUniqueId).length
  );
  if (toBeRestoredTabsCount == 0) {
    log(' => no more tab to be restored.');
    return;
  }

  let restoredTabs = await restoreClosedSetMembers(lastRecentlyClosedTabs, {
    alreadyRestoredTab: tab,
    alreadyRestoredIndex,
    countToBeRestored:  toBeRestoredTabsCount,
  });

  await placeRestoredTabs(restoredTabs, lastRecentlyClosedTabsTreeStructure);

  const structure = TreeBehavior.removeItemsFromTreeStructure(lastRecentlyClosedTabsTreeStructure, index => !restoredTabs[index]);
  restoredTabs = restoredTabs.filter(tab => !!tab);

  const rootTabs = restoredTabs.filter((tab, index) => TabsStore.ensureLivingItem(tab) && (structure[index].parent == TreeBehavior.STRUCTURE_KEEP_PARENT || structure[index].parent == TreeBehavior.STRUCTURE_NO_PARENT));
  log(`tryRestoreClosedSetFor: rootTabs, restoredTabs = `, rootTabs, restoredTabs);
  // The position of restored tabs doesn't decide their parent uniquely, so it is
  // chosen from their recorded ancestors. To keep trees unsplit, it must be the
  // preceding tab or one of its ancestors, up to the parent of the following tab.
  // Restored tabs can be apart, so these are decided for each contiguous ones.
  const groups = [];
  for (const tab of TreeItem.sort(restoredTabs.filter(TabsStore.ensureLivingItem))) {
    const group = groups[groups.length - 1];
    if (group && tab.$TST.previousTab == group[group.length - 1])
      group.push(tab);
    else
      groups.push([tab]);
  }
  await TreeTransaction.run(async () => {
    for (const group of groups) {
      const prevTab = group[0].$TST.previousTab;
      let lowestParent = group[group.length - 1].$TST.nextTab?.$TST.parent;
      // The following tab can be already a child of a restored one.
      while (group.includes(lowestParent)) {
        lowestParent = lowestParent.$TST.parent;
      }
      const candidates = prevTab ? [prevTab, ...prevTab.$TST.ancestors] : [];
      if (lowestParent)
        candidates.splice(candidates.indexOf(lowestParent) + 1);
      const candidatesById = new Map(candidates.map(candidate => [candidate.$TST.uniqueId.id, candidate]));
      for (const rootTab of group.filter(tab => rootTabs.includes(tab))) {
        const { ancestors } = structure[restoredTabs.indexOf(rootTab)];
        const parent = candidatesById.get(ancestors.find(id => candidatesById.has(id))) || lowestParent;
        log('tryRestoreClosedSetFor: parent of ', rootTab, parent);
        if (parent)
          await Tree.attachTabTo(rootTab, parent, {
            dontExpand: true,
            dontMove:   true,
            broadcast:  true
          });
        else if (rootTab.$TST.parent)
          await Tree.detachTab(rootTab, { broadcast: true });
      }
    }
  });

  await Tree.applyTreeStructureToTabs(
    restoredTabs,
    structure
  );

  // Tabs are activated with their positions, so native tabs must be in the same
  // order.
  await TabsMove.waitUntilSynchronized(tab.windowId);

  // Firefox itself activates the initially restored tab with delay,
  // so we need to activate the first tab of the restored tabs again.
  mToBeActivatedRestoredTabId = restoredTabs.find(TabsStore.ensureLivingItem)?.id;
  // failsafe: activateTab() must not be called for the already active tab,
  // because it waits for the activation which never happens.
  wait(100).then(() => onRestoredTabActivated({ tabId: Tab.getActiveTab(tab.windowId)?.id }));
}
