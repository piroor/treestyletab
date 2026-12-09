/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
'use strict';

import {
  log as internalLogger,
  configs,
  stack,
} from './common.js';
import * as Constants from './constants.js';

// eslint-disable-next-line no-unused-vars
function log(...args) {
  internalLogger('common/tabs', ...args);
}


let mTargetWindow;

export function setCurrentWindowId(targetWindow) {
  return mTargetWindow = targetWindow;
}

export function getCurrentWindowId() {
  return mTargetWindow;
}


//===================================================================
// Tab Tracking
//===================================================================

export const windows        = new Map();
export const tabs           = new Map();
export const tabGroups      = new Map();
export const tabsByUniqueId = new Map();

export function clear() {
  tabs.clear();
  tabsByUniqueId.clear();
}

// need to be exported for debugging
/** @public */
export const queryLogs = [];

const MAX_LOGS = 100000;

const MATCHING_ATTRIBUTES = `
active
attention
audible
autoDiscardable
cookieStoreId
discarded
favIconUrl
hidden
highlighted
id
incognito
index
isArticle
isInReaderMode
pinned
sessionId
splitViewId
status
successorId
title
url
`.trim().split(/\s+/);
const MATCHING_ATTRIBUTES_SET = new Set(MATCHING_ATTRIBUTES);

export function queryAll(query) {
  if (configs.loggingQueries) {
    queryLogs.push(query);
    queryLogs.splice(0, Math.max(0, queryLogs.length - MAX_LOGS));
    if (query.tabs?.name)
      query.indexedTabs = query.tabs.name;
  }
  fixupQuery(query);
  const startAt = Date.now();
  if (query.windowId || query.ordered) {
    let tabs = [];
    for (const win of windows.values()) {
      if (query.windowId && !matched(win.id, query.windowId))
        continue;
      const source = sourceForQuery(query, win);
      tabs = tabs.concat(query.iterator ? getMatchedTabsIterator(source, query) : extractMatchedTabs(source, query));
    }
    query.elapsed = Date.now() - startAt;
    if (query.iterator) {
      return (function* () {
        for (const tabsIterator of tabs) {
          for (const tab of tabsIterator) {
            yield tab;
          }
        }
      })();
    }
    else {
      return tabs;
    }
  }
  else {
    const source = { tabs: (query.tabs || tabs).values(), offset: 0 };
    const matchedTabs = query.iterator ? getMatchedTabsIterator(source, query) : extractMatchedTabs(source, query);
    query.elapsed = Date.now() - startAt;
    return matchedTabs;
  }
}

// For ordered queries, this returns the order of the window (a list of tab ids,
// as "ids"), a map to resolve them ("tabsById") and the range of the order to be
// iterated, instead of a generator like win.getOrderedTabs(), because iterating
// a generator for each query is much more expensive than iterating an array.
// The order is not copied because most queries stop at the first few ids.
// So callers must not change win.order while they are consuming the iterator
// of a query. For unordered queries, this returns an iterator of tabs as "tabs".
function sourceForQuery(query, win) {
  let offset = 0;
  if (!query.ordered)
    return { tabs: query.tabs?.values() || win.tabs.values(), offset };
  let fromId;
  let toId = query.toId;
  if (typeof query.index == 'number') {
    fromId = win.order[query.index];
    offset = query.index;
  }
  if (typeof query.fromIndex == 'number') {
    fromId = win.order[query.fromIndex];
    offset = query.fromIndex;
  }
  if (typeof query.toIndex == 'number') {
    toId = win.order[query.toIndex];
  }
  if (typeof fromId != 'number') {
    fromId = query.fromId;
    offset = query.fromId ? win.order.indexOf(query.fromId) : 0;
  }
  const [begin, end, step] = win.getOrderRange(fromId, toId, !!(query.last || query.reversed));
  return {
    ids:      win.order,
    tabsById: query.tabs || win.tabs,
    offset,
    range:    { begin, end, step },
  };
}

const JUDGED_SKIP            = 0;
const JUDGED_MATCHED         = 1;
const JUDGED_MATCHED_AND_END = 2;

// This is shared by extractMatchedTabs() and getMatchedTabsIterator() to keep
// them consistent. It is called for each tab, so it returns a constant and keeps
// the state of the walk in the given object, without allocating anything.
function judgeTab(tab, query, walk) {
  if (!tab ||
      !tabs.has(tab.id) ||
      (!query.skipMatching &&
       !matchedWithQuery(tab, query)))
    return JUDGED_SKIP;

  if (!walk.firstTime)
    walk.logicalIndex++;
  walk.firstTime = false;
  if ('logicalIndex' in query &&
      !matched(walk.logicalIndex, query.logicalIndex))
    return JUDGED_SKIP;

  return (query.first || query.last) ? JUDGED_MATCHED_AND_END : JUDGED_MATCHED;
}

function extractMatchedTabs(source, query) {
  const matchedTabs = [];
  const walk = { firstTime: true, logicalIndex: source.offset || 0 };
  if (source.ids) {
    const { ids, tabsById, range: { begin, end, step } } = source;
    for (let i = begin; i != end; i += step) {
      const tab = tabsById.get(ids[i]);
      const judged = judgeTab(tab, query, walk);
      if (judged == JUDGED_SKIP)
        continue;
      matchedTabs.push(tab);
      if (judged == JUDGED_MATCHED_AND_END)
        break;
    }
  }
  else {
    for (const tab of source.tabs) {
      const judged = judgeTab(tab, query, walk);
      if (judged == JUDGED_SKIP)
        continue;
      matchedTabs.push(tab);
      if (judged == JUDGED_MATCHED_AND_END)
        break;
    }
  }
  return matchedTabs;
}

// Only the few lines to walk the source are the same as extractMatchedTabs()
// because a generator cannot yield from a shared helper without the cost of
// another generator for each tab. The logic for each tab is shared by judgeTab().
function* getMatchedTabsIterator(source, query) {
  const walk = { firstTime: true, logicalIndex: source.offset || 0 };
  if (source.ids) {
    const { ids, tabsById, range: { begin, end, step } } = source;
    for (let i = begin; i != end; i += step) {
      const tab = tabsById.get(ids[i]);
      const judged = judgeTab(tab, query, walk);
      if (judged == JUDGED_SKIP)
        continue;
      yield tab;
      if (judged == JUDGED_MATCHED_AND_END)
        break;
    }
  }
  else {
    for (const tab of source.tabs) {
      const judged = judgeTab(tab, query, walk);
      if (judged == JUDGED_SKIP)
        continue;
      yield tab;
      if (judged == JUDGED_MATCHED_AND_END)
        break;
    }
  }
}

// This is called for each tab, so conditions which are cheap and reject many
// tabs should be checked at first.
function matchedWithQuery(tab, query) {
  if (!tab.$TST)
    return false;

  const tabStates = tab.$TST.states;
  if ('states' in query && tabStates) {
    const queryStates = query.states;
    for (let i = 0, maxi = queryStates.length; i < maxi; i += 2) {
      const state   = queryStates[i];
      const pattern = queryStates[i + 1];
      if (!matched(tabStates.has(state), pattern))
        return false;
    }
  }
  for (const { attribute, pattern, inverted } of query.attributeConditions) {
    if (matched(tab[attribute], pattern) == inverted)
      return false;
  }
  const tabAttributes = tab.$TST.attributes;
  if ('attributes' in query && tabAttributes) {
    const queryAttributes = query.attributes;
    for (let i = 0, maxi = queryAttributes.length; i < maxi; i += 2) {
      const attribute = queryAttributes[i];
      const pattern   = queryAttributes[i + 1];
      if (!matched(tabAttributes[attribute], pattern))
        return false;
    }
  }

  if (query.living &&
      !ensureLivingItem(tab))
    return false;
  if (query.normal &&
      (tab.hidden ||
       tabStates.has(Constants.kTAB_STATE_SHOWING) ||
       tab.pinned))
    return false;
  if (query.pinned &&
      (tab.hidden ||
       tabStates.has(Constants.kTAB_STATE_SHOWING) ||
       !tab.pinned))
    return false;
  if (query.visible &&
      ((tabStates.has(Constants.kTAB_STATE_COLLAPSED) &&
        !tabStates.has(Constants.kTAB_STATE_EXPANDING)) ||
       tab.hidden ||
       tabStates.has(Constants.kTAB_STATE_SHOWING)))
    return false;
  if (query.hidden &&
      !tab.hidden)
    return false;
  if (query.controllable &&
      (tab.hidden ||
       tabStates.has(Constants.kTAB_STATE_SHOWING)))
    return false;
  if ('hasChild' in query &&
      query.hasChild != tab.$TST.hasChild)
    return false;
  if ('hasParent' in query &&
      query.hasParent != tab.$TST.hasParent)
    return false;
  if ('childOf' in query &&
      tab.$TST.parentId != query.childOf)
    return false;
  if ('descendantOf' in query &&
      !tab.$TST.ancestorIds.includes(query.descendantOf))
    return false;
  if (query.groupId &&
      tab.groupId != query.groupId)
    return false;

  return true;
}

function matched(value, pattern) {
  if (pattern instanceof RegExp &&
      !pattern.test(String(value)))
    return false;
  if (pattern instanceof Set &&
      !pattern.has(value))
    return false;
  if (Array.isArray(pattern) &&
      !pattern.includes(value))
    return false;
  if (typeof pattern == 'function' &&
      !pattern(value))
    return false;
  if (typeof pattern == 'boolean' &&
      !!value !== pattern)
    return false;
  if (typeof pattern == 'string' &&
      String(value || '') != pattern)
    return false;
  if (typeof pattern == 'number' &&
      value != pattern)
    return false;
  return true;
}

export function query(query) {
  if (configs.loggingQueries) {
    queryLogs.push(query);
    queryLogs.splice(0, Math.max(0, queryLogs.length - MAX_LOGS));
    if (query.tabs?.name)
      query.indexedTabs = query.tabs.name;
  }
  fixupQuery(query);
  if (query.last)
    query.ordered = true;
  else
    query.first = true;
  const startAt = Date.now();
  let tabs = [];
  if (query.windowId || query.ordered) {
    for (const win of windows.values()) {
      if (query.windowId && !matched(win.id, query.windowId))
        continue;
      tabs = tabs.concat(extractMatchedTabs(sourceForQuery(query, win), query));
      if (tabs.length > 0)
        break;
    }
  }
  else {
    tabs = extractMatchedTabs({ tabs: (query.tabs || tabs).values(), offset: 0 }, query);
  }
  query.elapsed = Date.now() - startAt;
  return tabs.length > 0 ? tabs[0] : null ;
}

function fixupQuery(query) {
  // Collect conditions about properties of tabs only once for a query, instead
  // of looking up all of the properties for each tab.
  query.attributeConditions = [];
  for (const key in query) {
    const inverted = key.startsWith('!');
    const attribute = inverted ? key.slice(1) : key;
    if (MATCHING_ATTRIBUTES_SET.has(attribute))
      query.attributeConditions.push({ attribute, pattern: query[key], inverted });
  }

  if (query.fromId ||
      query.toId ||
      typeof query.index == 'number' ||
      typeof query.fromIndex == 'number' ||
      typeof query.logicalIndex == 'number')
    query.ordered = true;
  if ((query.normal ||
       query.visible ||
       query.controllable ||
       query.pinned) &&
      !('living' in query))
    query.living = true;
}


//===================================================================
// Indexes for optimization
//===================================================================

export const activeTabInWindow       = new Map();
export const activeTabsInWindow      = new Map();
export const bundledActiveTabsInWindow = new Map();
export const livingTabsInWindow      = new Map();
export const controllableTabsInWindow = new Map();
export const removingTabsInWindow    = new Map();
export const removedTabIds = new Set();
export const visibleTabsInWindow     = new Map();
export const expandedTabsInWindow    = new Map();
export const selectedTabsInWindow    = new Map();
export const highlightedTabsInWindow = new Map();
export const pinnedTabsInWindow      = new Map();
export const unpinnedTabsInWindow    = new Map();
export const rootTabsInWindow        = new Map();
export const groupTabsInWindow       = new Map();
export const toBeExpandedTabsInWindow = new Map();
export const subtreeCollapsableTabsInWindow = new Map();
export const draggingTabsInWindow    = new Map();
export const duplicatingTabsInWindow = new Map();
export const toBeGroupedTabsInWindow = new Map();
export const nativelyGroupedTabsInWindow = new Map();
export const splitViewTabsInWindow   = new Map();
export const loadingTabsInWindow     = new Map();
export const unsynchronizedTabsInWindow = new Map();
export const virtualScrollRenderableTabsInWindow  = new Map();
export const scrollPositionCalculationTargetTabsInWindow = new Map();
export const canBecomeStickyTabsInWindow = new Map();

function createMapWithName(name) {
  const map = new Map();
  map.name = name;
  return map;
}

export function prepareIndexesForWindow(windowId) {
  activeTabsInWindow.set(windowId, new Set());
  bundledActiveTabsInWindow.set(windowId, createMapWithName(`bundled active tabs in window ${windowId}`));
  livingTabsInWindow.set(windowId, createMapWithName(`living tabs in window ${windowId}`));
  controllableTabsInWindow.set(windowId, createMapWithName(`controllable tabs in window ${windowId}`));
  removingTabsInWindow.set(windowId, createMapWithName(`removing tabs in window ${windowId}`));
  visibleTabsInWindow.set(windowId, createMapWithName(`visible tabs in window ${windowId}`));
  expandedTabsInWindow.set(windowId, createMapWithName(`expanded tabs in window ${windowId}`));
  selectedTabsInWindow.set(windowId, createMapWithName(`selected tabs in window ${windowId}`));
  highlightedTabsInWindow.set(windowId, createMapWithName(`highlighted tabs in window ${windowId}`));
  pinnedTabsInWindow.set(windowId, createMapWithName(`pinned tabs in window ${windowId}`));
  unpinnedTabsInWindow.set(windowId, createMapWithName(`unpinned tabs in window ${windowId}`));
  rootTabsInWindow.set(windowId, createMapWithName(`root tabs in window ${windowId}`));
  groupTabsInWindow.set(windowId, createMapWithName(`group tabs in window ${windowId}`));
  toBeExpandedTabsInWindow.set(windowId, createMapWithName(`to-be-expanded tabs in window ${windowId}`));
  subtreeCollapsableTabsInWindow.set(windowId, createMapWithName(`collapsable parent tabs in window ${windowId}`));
  draggingTabsInWindow.set(windowId, createMapWithName(`dragging tabs in window ${windowId}`));
  duplicatingTabsInWindow.set(windowId, createMapWithName(`duplicating tabs in window ${windowId}`));
  toBeGroupedTabsInWindow.set(windowId, createMapWithName(`to-be-grouped tabs in window ${windowId}`));
  nativelyGroupedTabsInWindow.set(windowId, createMapWithName(`natively grouped tabs in window ${windowId}`));
  splitViewTabsInWindow.set(windowId, createMapWithName(`split view tabs in window ${windowId}`));
  loadingTabsInWindow.set(windowId, createMapWithName(`loading tabs in window ${windowId}`));
  unsynchronizedTabsInWindow.set(windowId, createMapWithName(`unsynchronized tabs in window ${windowId}`));
  virtualScrollRenderableTabsInWindow.set(windowId, createMapWithName(`virtual scroll renderable tabs in window ${windowId}`));
  scrollPositionCalculationTargetTabsInWindow.set(windowId, createMapWithName(`scroll position calculation target tabs in window ${windowId}`));
  canBecomeStickyTabsInWindow.set(windowId, createMapWithName(`can become sticky tabs in window ${windowId}`));
}

export function unprepareIndexesForWindow(windowId) {
  activeTabInWindow.delete(windowId);
  activeTabsInWindow.delete(windowId);
  bundledActiveTabsInWindow.delete(windowId);
  livingTabsInWindow.delete(windowId);
  controllableTabsInWindow.delete(windowId);
  removingTabsInWindow.delete(windowId);
  visibleTabsInWindow.delete(windowId);
  expandedTabsInWindow.delete(windowId);
  selectedTabsInWindow.delete(windowId);
  highlightedTabsInWindow.delete(windowId);
  pinnedTabsInWindow.delete(windowId);
  unpinnedTabsInWindow.delete(windowId);
  rootTabsInWindow.delete(windowId);
  groupTabsInWindow.delete(windowId);
  toBeExpandedTabsInWindow.delete(windowId);
  subtreeCollapsableTabsInWindow.delete(windowId);
  draggingTabsInWindow.delete(windowId);
  duplicatingTabsInWindow.delete(windowId);
  toBeGroupedTabsInWindow.delete(windowId);
  nativelyGroupedTabsInWindow.delete(windowId);
  splitViewTabsInWindow.delete(windowId);
  loadingTabsInWindow.delete(windowId);
  unsynchronizedTabsInWindow.delete(windowId);
  virtualScrollRenderableTabsInWindow.delete(windowId);
  scrollPositionCalculationTargetTabsInWindow.delete(windowId);
  canBecomeStickyTabsInWindow.delete(windowId);
}

export function getTabsMap(tabsStore, windowId = null) {
  return windowId ?
    tabsStore.get(windowId) :
    new Map([...tabsStore.values()].map(tabs => [...tabs.entries()]).flat());
}

export function updateIndexesForTab(tab) {
  addLivingTab(tab);

  if (!tab.hidden)
    addControllableTab(tab);
  else
    removeControllableTab(tab);

  if (tab.$TST.collapsed)
    removeExpandedTab(tab);
  else
    addExpandedTab(tab);

  if (tab.hidden || tab.$TST.collapsed)
    removeVisibleTab(tab);
  else
    addVisibleTab(tab);

  if (tab.$TST.states.has(Constants.kTAB_STATE_SELECTED))
    addSelectedTab(tab);
  else
    removeSelectedTab(tab);

  if (tab.highlighted)
    addHighlightedTab(tab);
  else
    removeHighlightedTab(tab);

  if (tab.pinned) {
    removeUnpinnedTab(tab);
    addPinnedTab(tab);
  }
  else {
    removePinnedTab(tab);
    addUnpinnedTab(tab);
  }

  if (tab.$TST.isGroupTab)
    addGroupTab(tab);
  else
    removeGroupTab(tab);

  if (tab.$TST.duplicating)
    addDuplicatingTab(tab);
  else
    removeDuplicatingTab(tab);

  if (tab.$TST.getAttribute(Constants.kPERSISTENT_ORIGINAL_OPENER_TAB_ID) &&
      !tab.$TST.getAttribute(Constants.kPERSISTENT_ALREADY_GROUPED_FOR_PINNED_OPENER))
    addToBeGroupedTab(tab);
  else
    removeToBeGroupedTab(tab);

  if (tab.$TST.parent)
    removeRootTab(tab);
  else
    addRootTab(tab);

  if (tab.$TST.hasChild &&
      !tab.$TST.subtreeCollapsed &&
      !tab.$TST.collapsed)
    addSubtreeCollapsableTab(tab);
  else
    removeSubtreeCollapsableTab(tab);

  if (tab.status == 'loading')
    addLoadingTab(tab);
  else
    removeLoadingTab(tab);

  if (tab.$TST.states.has(Constants.kTAB_STATE_BUNDLED_ACTIVE))
    addBundledActiveTab(tab);
  else
    removeBundledActiveTab(tab);

  if (tab.groupId && tab.groupId != -1)
    addNativelyGroupedTab(tab);
  else
    removeNativelyGroupedTab(tab);

  if (tab.splitViewId && tab.splitViewId != -1)
    addSplitViewTab(tab);
  else
    removeSplitViewTab(tab);

  updateVirtualScrollRenderabilityIndexForTab(tab);

  if (tab.$TST.states.has(Constants.kTAB_STATE_COLLAPSED_DONE))
    removeScrollPositionCalculationTargetTab(tab);
  else
    addScrollPositionCalculationTargetTab(tab);

  if (tab.$TST.canBecomeSticky)
    addCanBecomeStickyTab(tab);
  else
    removeCanBecomeStickyTab(tab);
}

export function updateVirtualScrollRenderabilityIndexForTab(tab) {
  if (!tab)
    return;

  if (tab.pinned ||
      (tab.hidden &&
       ((tab.url == 'about:firefoxview' &&
         tab.cookieStoreId == 'firefox-default') ||
        !configs.renderHiddenTabs)) ||
      tab.$TST?.states.has(Constants.kTAB_STATE_COLLAPSED_DONE) ||
      (tabGroups.get(tab.groupId)?.$TST?.states.has(Constants.kTAB_STATE_COLLAPSED_DONE) &&
       !tab.active))
    removeVirtualScrollRenderableTab(tab);
  else
    addVirtualScrollRenderableTab(tab);
}

export function removeTabFromIndexes(tab) {
  removeBundledActiveTab(tab);
  removeLivingTab(tab);
  removeControllableTab(tab);
  removeRemovingTab(tab);
  //expireRemovedTabId(tab.id);
  removeVisibleTab(tab);
  removeExpandedTab(tab);
  removeSelectedTab(tab);
  removeHighlightedTab(tab);
  removePinnedTab(tab);
  removeUnpinnedTab(tab);
  removeRootTab(tab);
  removeGroupTab(tab);
  removeToBeExpandedTab(tab);
  removeSubtreeCollapsableTab(tab);
  removeDuplicatingTab(tab);
  removeDraggingTab(tab);
  removeToBeGroupedTab(tab);
  removeNativelyGroupedTab(tab);
  removeSplitViewTab(tab);
  removeLoadingTab(tab);
  removeUnsynchronizedTab(tab);
  //removeVirtualScrollRenderableTab(tab);
  removeScrollPositionCalculationTargetTab(tab);
  removeCanBecomeStickyTab(tab);
}

function addTabToIndex(tab, indexes, windowId = null) {
  if (!tab)
    throw new Error(`TabsStore.addTabToIndex gets non-tab parameter!: ${JSON.stringify(tab)} : ${stack()}`);
  const tabs = indexes.get(windowId || tab.windowId);
  if (tabs)
    tabs.set(tab.id, tab);
}

function removeTabFromIndex(tab, indexes, windowId = null) {
  if (!tab)
    throw new Error(`TabsStore.removeTabFromIndex gets non-tab parameter!: ${JSON.stringify(tab)} : ${stack()}`);
  const tabs = indexes.get(windowId || tab.windowId);
  if (tabs)
    tabs.delete(tab.id);
}

function addLivingTab(tab) {
  addTabToIndex(tab, livingTabsInWindow);
}
function removeLivingTab(tab) {
  removeTabFromIndex(tab, livingTabsInWindow);
}

export function addControllableTab(tab) {
  addTabToIndex(tab, controllableTabsInWindow);
}
export function removeControllableTab(tab) {
  removeTabFromIndex(tab, controllableTabsInWindow);
}

export function addRemovingTab(tab) {
  addTabToIndex(tab, removingTabsInWindow);
  removeTabFromIndexes(tab);
}
function removeRemovingTab(tab) {
  removeTabFromIndex(tab, removingTabsInWindow);
}

export function rememberRemovedTabId(tabId) {
  removedTabIds.add(tabId);
  setTimeout(expireRemovedTabId, 100000, tabId);
}
export function expireRemovedTabId(tabId) {
  removedTabIds.delete(tabId);
}

export function addVisibleTab(tab) {
  addTabToIndex(tab, visibleTabsInWindow);
}
export function removeVisibleTab(tab) {
  removeTabFromIndex(tab, visibleTabsInWindow);
}

export function addExpandedTab(tab) {
  addTabToIndex(tab, expandedTabsInWindow);
}
export function removeExpandedTab(tab) {
  removeTabFromIndex(tab, expandedTabsInWindow);
}

export function addSelectedTab(tab) {
  addTabToIndex(tab, selectedTabsInWindow);
}
export function removeSelectedTab(tab) {
  removeTabFromIndex(tab, selectedTabsInWindow);
}

export function addHighlightedTab(tab) {
  addTabToIndex(tab, highlightedTabsInWindow);
}
export function removeHighlightedTab(tab) {
  removeTabFromIndex(tab, highlightedTabsInWindow);
}

export function addPinnedTab(tab) {
  addTabToIndex(tab, pinnedTabsInWindow);
}
export function removePinnedTab(tab) {
  removeTabFromIndex(tab, pinnedTabsInWindow);
}

export function addUnpinnedTab(tab) {
  addTabToIndex(tab, unpinnedTabsInWindow);
}
export function removeUnpinnedTab(tab) {
  removeTabFromIndex(tab, unpinnedTabsInWindow);
}

export function addRootTab(tab) {
  addTabToIndex(tab, rootTabsInWindow);
}
export function removeRootTab(tab) {
  removeTabFromIndex(tab, rootTabsInWindow);
}

export function addGroupTab(tab) {
  addTabToIndex(tab, groupTabsInWindow);
}
export function removeGroupTab(tab) {
  removeTabFromIndex(tab, groupTabsInWindow);
}

export function addToBeExpandedTab(tab) {
  addTabToIndex(tab, toBeExpandedTabsInWindow);
}
export function removeToBeExpandedTab(tab) {
  removeTabFromIndex(tab, toBeExpandedTabsInWindow);
}

export function addSubtreeCollapsableTab(tab) {
  addTabToIndex(tab, subtreeCollapsableTabsInWindow);
}
export function removeSubtreeCollapsableTab(tab) {
  removeTabFromIndex(tab, subtreeCollapsableTabsInWindow);
}

export function addDuplicatingTab(tab) {
  addTabToIndex(tab, duplicatingTabsInWindow);
}
export function removeDuplicatingTab(tab) {
  removeTabFromIndex(tab, duplicatingTabsInWindow);
}

export function addDraggingTab(tab) {
  addTabToIndex(tab, draggingTabsInWindow);
}
export function removeDraggingTab(tab) {
  removeTabFromIndex(tab, draggingTabsInWindow);
}

export function addToBeGroupedTab(tab) {
  addTabToIndex(tab, toBeGroupedTabsInWindow);
}
export function removeToBeGroupedTab(tab) {
  removeTabFromIndex(tab, toBeGroupedTabsInWindow);
}

export function addNativelyGroupedTab(tab, windowId = null) {
  addTabToIndex(tab, nativelyGroupedTabsInWindow, windowId);
}
export function removeNativelyGroupedTab(tab, windowId = null) {
  removeTabFromIndex(tab, nativelyGroupedTabsInWindow, windowId);
}

export function addSplitViewTab(tab, windowId = null) {
  addTabToIndex(tab, splitViewTabsInWindow, windowId);
}
export function removeSplitViewTab(tab, windowId = null) {
  removeTabFromIndex(tab, splitViewTabsInWindow, windowId);
}

export function addLoadingTab(tab) {
  addTabToIndex(tab, loadingTabsInWindow);
}
export function removeLoadingTab(tab) {
  removeTabFromIndex(tab, loadingTabsInWindow);
}

export function addUnsynchronizedTab(tab) {
  addTabToIndex(tab, unsynchronizedTabsInWindow);
}
export function removeUnsynchronizedTab(tab) {
  removeTabFromIndex(tab, unsynchronizedTabsInWindow);
}

export function addBundledActiveTab(tab) {
  addTabToIndex(tab, bundledActiveTabsInWindow);
}
export function removeBundledActiveTab(tab) {
  removeTabFromIndex(tab, bundledActiveTabsInWindow);
}

function addVirtualScrollRenderableTab(tab) {
  addTabToIndex(tab, virtualScrollRenderableTabsInWindow);
}
export function removeVirtualScrollRenderableTab(tab) {
  removeTabFromIndex(tab, virtualScrollRenderableTabsInWindow);
}

export function addScrollPositionCalculationTargetTab(tab) {
  addTabToIndex(tab, scrollPositionCalculationTargetTabsInWindow);
}
export function removeScrollPositionCalculationTargetTab(tab) {
  removeTabFromIndex(tab, scrollPositionCalculationTargetTabsInWindow);
}

export function addCanBecomeStickyTab(tab) {
  addTabToIndex(tab, canBecomeStickyTabsInWindow);
}
export function removeCanBecomeStickyTab(tab) {
  removeTabFromIndex(tab, canBecomeStickyTabsInWindow);
}



//===================================================================
// Utilities
//===================================================================

export function assertValidTab(tab) {
  if (tab?.$TST)
    return;
  const error = new Error('FATAL ERROR: invalid tab is given');
  console.log(error.message, tab, stack(error.stack));
  throw error;
}

export function ensureLivingItem(tab) {
  const isNativeTabGroup = tab?.type == 'group';
  if (!tab ||
      !tab.id ||
      !tab.$TST ||
      (!isNativeTabGroup && !tabs.has(tab.id)) ||
      tab.$TST.removing ||
      !windows.get(tab.windowId) ||
      (isNativeTabGroup && !windows.get(tab.windowId).tabGroups.has(tab.id)))
    return null;
  return tab;
}


//===================================================================
// Logging
//===================================================================

browser.runtime.onMessage.addListener((message, _sender) => {
  if (!message ||
      typeof message != 'object' ||
      message.type != Constants.kCOMMAND_REQUEST_QUERY_LOGS)
    return;

  browser.runtime.sendMessage({
    type:     Constants.kCOMMAND_RESPONSE_QUERY_LOGS,
    logs:     JSON.parse(JSON.stringify(queryLogs)),
    windowId: mTargetWindow || 'background'
  });
});
