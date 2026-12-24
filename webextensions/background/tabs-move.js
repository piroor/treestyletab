/* ***** BEGIN LICENSE BLOCK ***** 
 * Version: MPL 1.1
 *
 * The contents of this file are subject to the Mozilla Public License Version
 * 1.1 (the "License"); you may not use this file except in compliance with
 * the License. You may obtain a copy of the License at
 * http://www.mozilla.org/MPL/
 *
 * Software distributed under the License is distributed on an "AS IS" basis,
 * WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License
 * for the specific language governing rights and limitations under the
 * License.
 *
 * The Original Code is the Tree Style Tab.
 *
 * The Initial Developer of the Original Code is YUKI "Piro" Hiroshi.
 * Portions created by the Initial Developer are Copyright (C) 2011-2026
 * the Initial Developer. All Rights Reserved.
 *
 * Contributor(s): YUKI "Piro" Hiroshi <piro.outsider.reflex@gmail.com>
 *                 wanabe <https://github.com/wanabe>
 *                 Tetsuharu OHZEKI <https://github.com/saneyuki>
 *                 Xidorn Quan <https://github.com/upsuper> (Firefox 40+ support)
 *                 lv7777 (https://github.com/lv7777)
 *
 * ***** END LICENSE BLOCK ******/
'use strict';

import {
  log as internalLogger,
  wait,
  toLines,
  configs,
  stack,
} from '/common/common.js';
import * as ApiTabs from '/common/api-tabs.js';
import * as Constants from '/common/constants.js';
import { SequenceMatcher } from '/extlib/diff.js';
import EventListenerManager from '/extlib/EventListenerManager.js';
import * as SidebarConnection from '/common/sidebar-connection.js';
import * as TabsStore from '/common/tabs-store.js';

import { Tab, TreeItem } from '/common/TreeItem.js';

function log(...args) {
  internalLogger('background/tabs-move', ...args);
}
function logApiTabs(...args) {
  internalLogger('common/api-tabs', ...args);
}


// Moves applied only to the internal order yet. They are expected to be notified
// by tabs.onMoved only when Firefox moves those tabs before they are
// synchronized to native tabs.
const mUnsynchronizedMoves = new Map(); // Map<windowId, {tabId, index}[]>

function rememberUnsynchronizedMove(windowId, tabId, index) {
  const moves = mUnsynchronizedMoves.get(windowId);
  if (moves)
    moves.push({ tabId, index });
  else
    mUnsynchronizedMoves.set(windowId, [{ tabId, index }]);
}

// The synchronization expects its own moves, so ones expected for the moves it
// applies must not be left: otherwise a later move by others is treated as an
// internal one.
function forgetUnsynchronizedMoves(win) {
  for (const { tabId, index } of mUnsynchronizedMoves.get(win.id) || []) {
    win.untrackInternalMoving(tabId, index);
    win.untrackAlreadyMoved(tabId, index);
  }
  mUnsynchronizedMoves.delete(win.id);
}


// ========================================================
// primitive methods for internal use

export async function moveTabsBefore(tabs, referenceTab, options = {}) {
  log('moveTabsBefore: ', tabs, referenceTab, options);
  if (!tabs.length ||
      !TabsStore.ensureLivingItem(referenceTab))
    return [];

  if (referenceTab.$TST.isAllPlacedBeforeSelf(tabs)) {
    log('moveTabsBefore:no need to move');
    return [];
  }
  return moveTabsInternallyBefore(tabs, referenceTab, options);
}
export async function moveTabBefore(tab, referenceTab, options = {}) {
  return moveTabsBefore([tab], referenceTab, options).then(moved => moved.length > 0);
}

async function moveTabsInternallyBefore(tabs, referenceTab, options = {}) {
  if (!tabs.length ||
      !TabsStore.ensureLivingItem(referenceTab))
    return [];

  const win = TabsStore.windows.get(tabs[0].windowId);

  log('moveTabsInternallyBefore: ', tabs, `${referenceTab.id}(index=${referenceTab.index})`, options);
  if (referenceTab.type == TreeItem.TYPE_GROUP) {
    referenceTab = referenceTab.$TST?.firstMember;
    if (!TabsStore.ensureLivingItem(referenceTab)) {
      log('missing reference tab');
      return [];
    }
    log(`  => reference tab: ${referenceTab.id}(index=${referenceTab.index})`);
  }

  const precedingReferenceTab = referenceTab.$TST.previousTab;
  if (referenceTab.pinned) {
    // unpinned tab cannot be moved before any pinned tab
    tabs = tabs.filter(tab => tab.pinned);
  }
  else if (precedingReferenceTab &&
           !precedingReferenceTab.pinned) {
    // pinned tab cannot be moved after any unpinned tab
    tabs = tabs.filter(tab => !tab.pinned);
  }
  if (!tabs.length)
    return [];

  const movedTabs = [];
  try {
    /*
      Tab elements are moved by tabs.onMoved automatically, but
      the operation is asynchronous. To help synchronous operations
      following to this operation, we need to move tabs immediately.
    */
    const tabGroups = new Set();
    for (const tab of tabs) {
      const oldPreviousTab = tab.$TST.unsafePreviousTab;
      const oldNextTab     = tab.$TST.unsafeNextTab;
      if (oldNextTab?.id == referenceTab.id) // no move case
        continue;
      const fromIndex = tab.index;
      if (referenceTab.index > tab.index)
        tab.index = referenceTab.index - 1;
      else
        tab.index = referenceTab.index;
      tabGroups.add(tab.$TST.nativeTabGroup);
      if (SidebarConnection.isInitialized()) { // only on the background page
        win.trackInternalMoving(tab.id, tab.index);
        win.trackAlreadyMoved(tab.id, tab.index);
        if (!options.doNotOptimize)
          rememberUnsynchronizedMove(win.id, tab.id, tab.index);
      }
      tab.reindexedBy = `moveTabsInternallyBefore (${tab.index})`;
      Tab.reindex(tab);
      movedTabs.push(tab);
      Tab.onTabInternallyMoved.dispatch(tab, {
        nextTab:     referenceTab,
        oldPreviousTab,
        oldNextTab,
        broadcasted: !!options.broadcasted
      });
      SidebarConnection.sendMessage({
        type:        Constants.kCOMMAND_NOTIFY_TAB_INTERNALLY_MOVED,
        windowId:    tab.windowId,
        tabId:       tab.id,
        fromIndex,
        toIndex:     tab.index,
        nextTabId:   referenceTab?.id,
        broadcasted: !!options.broadcasted
      });
      if (options.doNotOptimize) {
        try {
          await browser.tabs.move(tab.id, { index: tab.index });
        }
        catch(error) {
          win.clearInternalMoving(tab.id);
          win.clearAlreadyMoved(tab.id);
          throw error;
        }
      }
    }
    for (const group of tabGroups) {
      group?.$TST.reindex();
    }
    if (movedTabs.length == 0) {
      log(' => actually nothing moved');
    }
    else {
      log(
        'Tab nodes rearranged by moveTabsInternallyBefore:\n',
        (!configs.debug ? '' :
          () => toLines(Array.from(win.getOrderedTabs()),
                        tab => ` - ${tab.index}: ${tab.id}${tabs.includes(tab) ? '[MOVED]' : ''}`))
      );
    }
    if (SidebarConnection.isInitialized()) { // only on the background page
      if (options.delayedMove) { // Wait until opening animation is finished.
        await wait(configs.newTabAnimationDuration);
      }
      if (!options.doNotOptimize) {
        syncToNativeTabs(tabs);
      }
    }
  }
  catch(e) {
    ApiTabs.handleMissingTabError(e);
    log('moveTabsInternallyBefore failed: ', String(e));
  }
  return movedTabs;
}
export async function moveTabInternallyBefore(tab, referenceTab, options = {}) {
  return moveTabsInternallyBefore([tab], referenceTab, options);
}

export async function moveTabsAfter(tabs, referenceTab, options = {}) {
  log('moveTabsAfter: ', tabs, referenceTab, options);
  if (!tabs.length ||
      !TabsStore.ensureLivingItem(referenceTab))
    return [];

  if (referenceTab.$TST.isAllPlacedAfterSelf(tabs)) {
    log('moveTabsAfter:no need to move');
    return [];
  }
  return moveTabsInternallyAfter(tabs, referenceTab, options);
}
export async function moveTabAfter(tab, referenceTab, options = {}) {
  return moveTabsAfter([tab], referenceTab, options).then(moved => moved.length > 0);
}

async function moveTabsInternallyAfter(tabs, referenceTab, options = {}) {
  if (!tabs.length ||
      !TabsStore.ensureLivingItem(referenceTab))
    return [];

  const win = TabsStore.windows.get(tabs[0].windowId);

  log('moveTabsInternallyAfter: ', tabs, `${referenceTab.id}(index=${referenceTab.index})`, options);
  if (referenceTab.type == TreeItem.TYPE_GROUP) {
    if (!referenceTab.collapsed) {
      log('  => move before the first member tab of the reference group');
      return moveTabsInternallyBefore(tabs, referenceTab.$TST?.firstMember, options = {});
    }
    referenceTab = referenceTab.$TST?.lastMember;
    if (!TabsStore.ensureLivingItem(referenceTab)) {
      log('missing reference tab');
      return [];
    }
    log(`  => reference tab: ${referenceTab.id}(index=${referenceTab.index})`);
  }

  const followingReferenceTab = referenceTab.$TST.nextTab;
  if (followingReferenceTab &&
      followingReferenceTab.pinned) {
    // unpinned tab cannot be moved before any pinned tab
    tabs = tabs.filter(tab => tab.pinned);
  }
  else if (!referenceTab.pinned) {
    // pinned tab cannot be moved after any unpinned tab
    tabs = tabs.filter(tab => !tab.pinned);
  }
  if (!tabs.length)
    return [];

  const movedTabs = [];
  try {
    /*
      Tab elements are moved by tabs.onMoved automatically, but
      the operation is asynchronous. To help synchronous operations
      following to this operation, we need to move tabs immediately.
    */
    let nextTab = referenceTab.$TST.unsafeNextTab;
    while (nextTab && tabs.find(tab => tab.id == nextTab.id)) {
      nextTab = nextTab.$TST.unsafeNextTab;
    }
    const tabGroups = new Set();
    for (const tab of tabs) {
      const oldPreviousTab = tab.$TST.unsafePreviousTab;
      const oldNextTab     = tab.$TST.unsafeNextTab;
      if ((!oldNextTab && !nextTab) ||
          (oldNextTab && nextTab && oldNextTab.id == nextTab.id)) // no move case
        continue;
      const fromIndex = tab.index;
      if (nextTab) {
        if (nextTab.index > tab.index)
          tab.index = nextTab.index - 1;
        else
          tab.index = nextTab.index;
      }
      else {
        tab.index = win.tabs.size - 1
      }
      tabGroups.add(tab.$TST.nativeTabGroup);
      if (SidebarConnection.isInitialized()) { // only on the background page
        win.trackInternalMoving(tab.id, tab.index);
        win.trackAlreadyMoved(tab.id, tab.index);
        if (!options.doNotOptimize)
          rememberUnsynchronizedMove(win.id, tab.id, tab.index);
      }
      tab.reindexedBy = `moveTabsInternallyAfter (${tab.index})`;
      Tab.reindex(tab);
      movedTabs.push(tab);
      Tab.onTabInternallyMoved.dispatch(tab, {
        nextTab,
        oldPreviousTab,
        oldNextTab,
        broadcasted: !!options.broadcasted
      });
      SidebarConnection.sendMessage({
        type:        Constants.kCOMMAND_NOTIFY_TAB_INTERNALLY_MOVED,
        windowId:    tab.windowId,
        tabId:       tab.id,
        fromIndex,
        toIndex:     tab.index,
        nextTabId:   nextTab?.id,
        broadcasted: !!options.broadcasted
      });
      if (options.doNotOptimize) {
        try {
          await browser.tabs.move(tab.id, { index: tab.index });
        }
        catch(error) {
          win.clearInternalMoving(tab.id);
          win.clearAlreadyMoved(tab.id);
          throw error;
        }
      }
    }
    for (const group of tabGroups) {
      group?.$TST.reindex();
    }
    if (movedTabs.length == 0) {
      log(' => actually nothing moved');
    }
    else {
      log(
        'Tab nodes rearranged by moveTabsInternallyAfter:\n',
        (!configs.debug ? '' :
          () => toLines(Array.from(win.getOrderedTabs()),
                        tab => ` - ${tab.index}: ${tab.id}${tabs.includes(tab) ? '[MOVED]' : ''}`))
      );
    }
    if (SidebarConnection.isInitialized()) { // only on the background page
      if (options.delayedMove) { // Wait until opening animation is finished.
        await wait(configs.newTabAnimationDuration);
      }
      if (!options.doNotOptimize) {
        syncToNativeTabs(tabs);
      }
    }
  }
  catch(e) {
    ApiTabs.handleMissingTabError(e);
    log('moveTabsInternallyAfter failed: ', String(e));
  }
  return movedTabs;
}
export async function moveTabInternallyAfter(tab, referenceTab, options = {}) {
  return moveTabsInternallyAfter([tab], referenceTab, options);
}


// ========================================================
// Synchronize order of tab elements to browser's tabs

const mPreviousSync = new Map(); // the last started synchronization
const mDelayedSync  = new Map(); // the reserved synchronization: { promise, resolve, timer }

// Some moves can never be applied to native tabs, for example ones of tabs
// pinned or unpinned before they are synchronized. So we give up after retries.
const MAX_SYNC_RETRIES = 5;
const mSyncRetryCounts = new WeakMap(); // Map<Window, count>

// Notified with tabs which could not be placed as TST wanted, after the
// internal order is reverted to the native one.
export const onSynchronizationGivenUp = new EventListenerManager();

export async function waitUntilSynchronized(windowId) {
  const previous = mPreviousSync.get(windowId);
  if (previous)
    return previous.then(() => waitUntilSynchronized(windowId));
  return Promise.resolve(mDelayedSync.get(windowId)?.promise).then(() => {
    const previous = mPreviousSync.get(windowId);
    if (previous)
      return waitUntilSynchronized(windowId);
  });
}

function syncToNativeTabs(tabs, { retry } = {}) {
  const windowId = tabs[0].windowId;
  if (!retry) // a new move has been requested
    mSyncRetryCounts.delete(TabsStore.windows.get(windowId));
  //log(`syncToNativeTabs(${windowId})`);
  let reserved = mDelayedSync.get(windowId);
  if (reserved) {
    clearTimeout(reserved.timer);
  }
  else {
    // Waiters already have this promise, so it must be kept while the
    // synchronization is postponed.
    reserved = {};
    reserved.promise = new Promise((resolve, _reject) => {
      reserved.resolve = resolve;
    });
    mDelayedSync.set(windowId, reserved);
  }
  reserved.timer = setTimeout(() => {
    mDelayedSync.delete(windowId);
    const sync = (mPreviousSync.get(windowId) || Promise.resolve())
      .then(() => syncToNativeTabsInternal(windowId))
      .catch(error => {
        // A failure must not stop later synchronizations nor leave waiters.
        console.log(`syncToNativeTabs(${windowId}): failed to synchronize, ${error}`, stack(error.stack));
      })
      .then(() => {
        if (mPreviousSync.get(windowId) == sync)
          mPreviousSync.delete(windowId);
        reserved.resolve();
      });
    mPreviousSync.set(windowId, sync);
  }, 250);
  return reserved.promise;
}
// Returns tabs expected to be notified as moved by "tabs.move(moveTabIds,
// { index: toIndex })", with their new indices, and applies the moves to "ids"
// (the current order of tabs) and "splitViewIds".
//
// This follows Firefox (tabs.move() and gBrowser.moveTabTo()). It moves tabs one
// by one: the first one to "toIndex", and each of others just after the previous
// one, or to the index of the previous one if it was before that, because
// removing it shifts the previous one. A tab already at the index is not
// notified as moved.
// A split view is moved as a whole, and is reversed at first if the request
// means so: the members are given in the reversed order, or only one of them is
// given to the position of the other. It is unsplit if other tabs are given
// between the members. When it is moved forward, it is placed after the tab
// which is after the index, or after the split view including that tab. A tab
// cannot be placed between members of another split view.
export function applyNativeMoves(ids, moveTabIds, toIndex, splitViewIds) {
  const expectedMoves = [];
  const membersOf = id => {
    const splitViewId = splitViewIds.get(id);
    return splitViewId > -1 ?
      ids.filter(other => splitViewIds.get(other) == splitViewId) :
      [id];
  };
  let restIds = [...moveTabIds];
  let previousIndex = -1;
  while (restIds.length > 0) {
    const movedId = restIds.shift();
    const currentIndex = ids.indexOf(movedId);
    const index = previousIndex < 0 ?
      (toIndex < 0 ? ids.length - 1 : Math.min(ids.length - 1, toIndex)) :
      currentIndex <= previousIndex ? previousIndex :
        previousIndex + 1;
    let members = membersOf(movedId);
    if (members.length > 1) {
      const partnerId = members.find(id => id != movedId);
      let reversed = false;
      if (partnerId == restIds[0]) {
        reversed = members[0] == partnerId;
      }
      else if (restIds.includes(partnerId)) { // unsplit
        splitViewIds.delete(movedId);
        splitViewIds.delete(partnerId);
        members = [movedId];
      }
      else {
        reversed = ids.indexOf(partnerId) == index;
      }
      if (reversed) {
        const leftIndex = Math.min(currentIndex, ids.indexOf(partnerId));
        members.reverse();
        ids.splice(leftIndex, members.length, ...members);
        // Firefox notifies the swap as a move of the right one.
        expectedMoves.push({ id: members[0], index: leftIndex, movedId });
      }
    }
    if (ids.indexOf(movedId) != index) {
      const oldIndices = members.map(id => ids.indexOf(id));
      const movingForward = index > oldIndices[0];
      const neighborId = ids[movingForward ? index + members.length - 1 : index];
      if (!members.includes(neighborId)) {
        const neighbors = neighborId === undefined ? [] : membersOf(neighborId);
        ids.splice(oldIndices[0], members.length);
        const newIndex = neighbors.length == 0 ? ids.length :
          movingForward ? ids.indexOf(neighbors[neighbors.length - 1]) + 1 :
            ids.indexOf(neighbors[0]);
        ids.splice(newIndex, 0, ...members);
        for (const [offset, id] of members.entries()) {
          if (oldIndices[offset] != newIndex + offset)
            expectedMoves.push({ id, index: newIndex + offset, movedId });
        }
      }
    }
    previousIndex = ids.indexOf(members[members.length - 1]);
    restIds = restIds.filter(id => !members.includes(id));
  }
  return expectedMoves;
}

// Returns the number of tabs moved at once by the first move of
// "tabs.move(moveTabIds)": a split view is moved as a whole, unless it is unsplit
// (see applyNativeMoves()). The index to move tabs forward must be decreased by
// this, because Firefox places a split view after the tab following the index.
function countTabsMovedWithFirstOne(ids, moveTabIds, splitViewIds) {
  const [firstId, secondId] = moveTabIds;
  const splitViewId = splitViewIds.get(firstId);
  const partnerId = splitViewId > -1 ?
    ids.find(id => id != firstId && splitViewIds.get(id) == splitViewId) :
    undefined;
  return partnerId !== undefined && (partnerId == secondId || !moveTabIds.includes(partnerId)) ? 2 : 1;
}

async function syncToNativeTabsInternal(windowId) {
  if (Tab.needToWaitTracked(windowId))
    await Tab.waitUntilTrackedAll(windowId);
  if (Tab.needToWaitMoved(windowId))
    await Tab.waitUntilMovedAll(windowId);

  const win = TabsStore.windows.get(windowId);
  if (!win) // already destroyed
    return;

  // Tabs may be removed while waiting.
  const internalOrder   = TabsStore.windows.get(windowId).order;
  const nativeTabs = await browser.tabs.query({ windowId }).catch(ApiTabs.createErrorHandler());
  const nativeTabsOrder = nativeTabs.map(tab => tab.id);
  const splitViewIds = new Map(nativeTabs.map(tab => [tab.id, tab.splitViewId]));
  // All moves applied to the internal order until now are synchronized by this.
  // Ones requested from now on are left for the next synchronization.
  forgetUnsynchronizedMoves(win);
  log(`syncToNativeTabs(${windowId}): rearrange `, { internalOrder: internalOrder.join(','), nativeTabsOrder: nativeTabsOrder.join(',') });

  log(`syncToNativeTabs(${windowId}): step1, internalOrder => nativeTabsOrder`);
  const tabIdsForUpdatedIndices = Array.from(nativeTabsOrder);

  const moveOperations = (new SequenceMatcher(nativeTabsOrder, internalOrder)).operations();
  const retryCount = mSyncRetryCounts.get(win) || 0;
  // A move requested from now on removes this, to be counted from the beginning.
  mSyncRetryCounts.set(win, retryCount);
  if (retryCount > MAX_SYNC_RETRIES) {
    const nativeTabIds = new Set(nativeTabsOrder);
    const unplacedTabIds = moveOperations
      .filter(([tag]) => tag == 'insert' || tag == 'replace')
      .flatMap(([_tag, _fromStart, _fromEnd, toStart, toEnd]) => internalOrder.slice(toStart, toEnd))
      .filter(id => nativeTabIds.has(id));
    if (unplacedTabIds.length > 0) {
      giveUpToSynchronize(win, { unplacedTabIds, nativeTabsOrder });
      return;
    }
  }
  const movedTabs = new Set();
  for (const operation of moveOperations) {
    const [tag, fromStart, fromEnd, toStart, toEnd] = operation;
    log(`syncToNativeTabs(${windowId}): operation `, { tag, fromStart, fromEnd, toStart, toEnd });
    switch (tag) {
      case 'equal':
      case 'delete':
        break;

      case 'insert':
      case 'replace':
        let moveTabIds = internalOrder.slice(toStart, toEnd);
        const referenceId = nativeTabsOrder[fromStart] || null;
        let toIndex = -1;
        let fromIndices = moveTabIds.map(id => tabIdsForUpdatedIndices.indexOf(id));
        if (referenceId) {
          toIndex = tabIdsForUpdatedIndices.indexOf(referenceId);
        }
        if (toIndex < 0)
          toIndex = internalOrder.length;
        // ignore already removed tabs!
        moveTabIds = moveTabIds.filter((id, index) => fromIndices[index] > -1);
        if (moveTabIds.length == 0)
          continue;
        fromIndices = fromIndices.filter(index => index > -1);
        const fromIndex = fromIndices[0];
        if (fromIndex < toIndex)
          toIndex -= countTabsMovedWithFirstOne(tabIdsForUpdatedIndices, moveTabIds, splitViewIds);
        log(`syncToNativeTabs(${windowId}): step1, move ${moveTabIds.join(',')} before ${referenceId} / from = ${fromIndex}, to = ${toIndex}`);
        const expectedMoves = applyNativeMoves(tabIdsForUpdatedIndices, moveTabIds, toIndex, splitViewIds);
        for (const { id, index } of expectedMoves) {
          win.trackInternalMoving(id, index);
          win.trackAlreadyMoved(id, index);
        }
        for (const movedId of moveTabIds) {
          movedTabs.add(movedId);
        }
        logApiTabs(`tabs-move:syncToNativeTabs(${windowId}): step1, browser.tabs.move() `, moveTabIds, {
          windowId,
          index: toIndex
        });
        let reallyMovedTabIds = new Set();
        try {
          const reallyMovedTabs = await browser.tabs.move(moveTabIds, {
            windowId,
            index: toIndex
          }).catch(ApiTabs.createErrorHandler(e => {
            log(`syncToNativeTabs(${windowId}): step1, failed to move: `, String(e), stack(e.stack));
            throw e;
          }));
          reallyMovedTabIds = new Set(reallyMovedTabs.map(tab => tab.id));
        }
        catch(error) {
          console.error(error);
        }
        const failedIds = new Set(moveTabIds.filter(id => !reallyMovedTabIds.has(id)));
        for (const id of failedIds) {
          log(`syncToNativeTabs(${windowId}): failed to move tab ${id}: maybe unplacable position (regular tabs in pinned tabs/pinned tabs in regular tabs), or any other reason`);
          win.clearInternalMoving(id);
          win.clearAlreadyMoved(id);
        }
        // also the other members of split views moved with them
        for (const { id, movedId } of expectedMoves) {
          if (!failedIds.has(movedId))
            continue;
          win.clearInternalMoving(id);
          win.clearAlreadyMoved(id);
        }
        break;
    }
  }
  log(`syncToNativeTabs(${windowId}): step1, rearrange completed.`);

  if (movedTabs.size > 0) {
    // tabs.onMoved produced by this operation can break the order of tabs
    // in the sidebar, so we need to synchronize complete order of tabs after
    // all.
    SidebarConnection.sendMessage({
      type: Constants.kCOMMAND_SYNC_TABS_ORDER,
      windowId
    });

    // Multiple times asynchronous tab move is unstable, so we retry again
    // for safety until all tabs are completely synchronized.
    if (mSyncRetryCounts.has(win))
      mSyncRetryCounts.set(win, retryCount + 1);
    syncToNativeTabs([{ windowId }], { retry: true });
  }
  else {
    mSyncRetryCounts.delete(win);
  }
}

function giveUpToSynchronize(win, { unplacedTabIds, nativeTabsOrder }) {
  // Printed even without the debug mode, because TST couldn't do what was
  // requested.
  console.error(`syncToNativeTabs(${win.id}): gave up to synchronize the order of tabs after ${MAX_SYNC_RETRIES} retries. unplaceable tabs: ${unplacedTabIds.join(',')}, internal order: ${win.order.join(',')}, native order: ${nativeTabsOrder.join(',')}`);
  mSyncRetryCounts.delete(win);

  const oldIndices = new Map(unplacedTabIds.map(id => [id, Tab.get(id)?.index]));
  const tabGroups = new Set();
  let index = 0;
  for (const id of nativeTabsOrder) {
    const tab = Tab.get(id);
    if (!tab)
      continue;
    if (tab.index != index) {
      tab.index = index;
      tab.reindexedBy = `giveUpToSynchronize (${tab.index})`;
      Tab.reindex(tab);
      tabGroups.add(tab.$TST.nativeTabGroup);
    }
    index++;
  }
  for (const group of tabGroups) {
    group?.$TST.reindex();
  }
  for (const id of unplacedTabIds) {
    win.clearInternalMoving(id);
    win.clearAlreadyMoved(id);
  }

  SidebarConnection.sendMessage({
    type:     Constants.kCOMMAND_SYNC_TABS_ORDER,
    windowId: win.id
  });

  for (const id of unplacedTabIds) {
    const tab = Tab.get(id);
    if (tab)
      onSynchronizationGivenUp.dispatch(tab, {
        fromIndex: oldIndices.get(id),
        toIndex:   tab.index
      });
  }
}
