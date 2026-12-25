/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
'use strict';

import EventListenerManager from '/extlib/EventListenerManager.js';

import {
  log as internalLogger,
  wait,
  configs,
  shouldApplyAnimation,
  mapAndFilter,
  nextFrame,
  stack,
} from '/common/common.js';

import * as ApiTabs from '/common/api-tabs.js';
import * as Constants from '/common/constants.js';
import { internFavIcon } from '/common/favicon-pool.js';
import * as TabsInternalOperation from '/common/tabs-internal-operation.js';
import * as TabsStore from '/common/tabs-store.js';
import * as TabsUpdate from '/common/tabs-update.js';
import * as TSTAPI from '/common/tst-api.js';

import { Tab, TabGroup, TreeItem } from '/common/TreeItem.js';
import Window from '/common/Window.js';

import * as BackgroundConnection from './background-connection.js';
import * as CollapseExpand from './collapse-expand.js';

import { kTREE_ITEM_SUBSTANCE_ELEMENT_NAME } from './components/TreeItemSubstanceElement.js';
import {
  kTREE_ITEM_ELEMENT_NAME,
  TabInvalidationTarget,
  TabUpdateTarget,
} from './components/TreeItemElement.js';

function log(...args) {
  internalLogger('sidebar/sidebar-items', ...args);
}

let mPromisedInitializedResolver;
let mPromisedInitialized = new Promise((resolve, _reject) => {
  mPromisedInitializedResolver = resolve;
});

export const pinnedContainer = document.querySelector('#pinned-tabs-container');
export const normalContainer = document.querySelector('#normal-tabs-container');

//export const onPinnedTabsChanged = new EventListenerManager();
export const onNormalTabsChanged = new EventListenerManager();
//export const onTabsRendered   = new EventListenerManager();
//export const onTabsUnrendered = new EventListenerManager();
export const onSyncFailed = new EventListenerManager();
export const onReuseTreeItemElement = new EventListenerManager();

export function init() {
  document.querySelector('#sync-throbber').addEventListener('animationiteration', synchronizeThrobberAnimation);

  document.documentElement.setAttribute(Constants.kLABEL_OVERFLOW, configs.labelOverflowStyle);

  mPromisedInitializedResolver();
  mPromisedInitialized = mPromisedInitializedResolver = null;
}

function getItemContainerElement(item) {
  return document.querySelector(`.tabs.${item.pinned ? 'pinned' : 'normal'}`);
}

export function getItemFromDOMNode(node, options = {}) {
  if (typeof options != 'object')
    options = {};
  if (!node)
    return null;
  if (!(node instanceof Element))
    node = node.parentNode;
  const raw = node?.closest(kTREE_ITEM_SUBSTANCE_ELEMENT_NAME)?.raw;
  if (options.force ||
      raw?.type == TreeItem.TYPE_GROUP_COLLAPSED_MEMBERS_COUNTER) {
    return raw;
  }
  return TabsStore.ensureLivingItem(raw);
}


export async function reserveToUpdateLoadingState() {
  if (mPromisedInitialized)
    await mPromisedInitialized;
  if (reserveToUpdateLoadingState.waiting)
    clearTimeout(reserveToUpdateLoadingState.waiting);
  reserveToUpdateLoadingState.waiting = setTimeout(() => {
    delete reserveToUpdateLoadingState.waiting;
    updateLoadingState();
  }, 0);
}

function updateLoadingState() {
  const classList = document.documentElement.classList;
  const windowId  = TabsStore.getCurrentWindowId();
  classList.toggle(Constants.kTABBAR_STATE_HAVE_LOADING_TAB, Tab.hasLoadingTab(windowId));
  classList.toggle(Constants.kTABBAR_STATE_HAVE_UNSYNCHRONIZED_THROBBER, Tab.hasNeedToBeSynchronizedTab(windowId));
}

async function synchronizeThrobberAnimation() {
  let processedCount = 0;
  for (const tab of Tab.getNeedToBeSynchronizedTabs(TabsStore.getCurrentWindowId(), { iterator: true })) {
    tab.$TST.removeState(Constants.kTAB_STATE_THROBBER_UNSYNCHRONIZED);
    TabsStore.removeUnsynchronizedTab(tab);
    processedCount++;
  }
  if (processedCount == 0)
    return;

  const classList = document.documentElement.classList;
  classList.remove(Constants.kTABBAR_STATE_HAVE_UNSYNCHRONIZED_THROBBER);

  classList.add(Constants.kTABBAR_STATE_THROBBER_SYNCHRONIZING);
  window.requestAnimationFrame(() => {
    classList.remove(Constants.kTABBAR_STATE_THROBBER_SYNCHRONIZING);
  });
}



export function updateAll() {
  updateLoadingState();
  synchronizeThrobberAnimation();
  // We need to update from bottom to top, because
  // TabUpdateTarget.DescendantsHighlighted refers results of descendants.
  for (const tab of Tab.getAllTabs(TabsStore.getCurrentWindowId(), { iterator: true, reverse: true })) {
    tab.$TST.invalidateElement(TabInvalidationTarget.Twisty | TabInvalidationTarget.CloseBox | TabInvalidationTarget.Tooltip);
    tab.$TST.updateElement(TabUpdateTarget.Counter | TabUpdateTarget.DescendantsHighlighted);
    if (!tab.$TST.collapsed)
      tab.$TST.element?.updateOverflow();
  }
}



export function reserveToSyncTabsOrder() {
  if (configs.delayToRetrySyncTabsOrder <= 0) {
    syncTabsOrder();
    return;
  }
  if (reserveToSyncTabsOrder.timer)
    clearTimeout(reserveToSyncTabsOrder.timer);
  reserveToSyncTabsOrder.timer = setTimeout(() => {
    delete reserveToSyncTabsOrder.timer;
    syncTabsOrder();
  }, configs.delayToRetrySyncTabsOrder);
}
reserveToSyncTabsOrder.retryCount = 0;

async function syncTabsOrder() {
  log('syncTabsOrder');
  const windowId      = TabsStore.getCurrentWindowId();
  const [internalOrder, nativeOrder] = await Promise.all([
    browser.runtime.sendMessage({
      type: Constants.kCOMMAND_PULL_TABS_ORDER,
      windowId
    }).catch(ApiTabs.createErrorHandler()),
    browser.tabs.query({ windowId }).then(tabs => tabs.map(tab => tab.id))
  ]);

  const trackedWindow = TabsStore.windows.get(windowId);
  const actualOrder   = trackedWindow.order;

  log('syncTabsOrder: ', { internalOrder, nativeOrder, actualOrder });

  if (internalOrder.join('\n') == actualOrder.join('\n') &&
      internalOrder.join('\n') == nativeOrder.join('\n')) {
    reserveToSyncTabsOrder.retryCount = 0;
    return; // no need to sync
  }

  const expectedTabs = internalOrder.slice(0).sort().join('\n');
  const nativeTabs   = nativeOrder.slice(0).sort().join('\n');
  if (expectedTabs != nativeTabs) {
    if (reserveToSyncTabsOrder.retryCount > 10) {
      console.error(new Error(`Fatal error: native tabs are not same to the tabs tracked by the background process, for the window ${windowId}. Reloading all...`));
      reserveToSyncTabsOrder.retryCount = 0;
      browser.runtime.sendMessage({
        type: Constants.kCOMMAND_RELOAD,
        all:  true
      }).catch(ApiTabs.createErrorSuppressor());
      return;
    }
    log(`syncTabsOrder: retry / Native tabs are not same to the tabs tracked by the background process, but this can happen when synchronization and tab removing are done in parallel. Retry count = ${reserveToSyncTabsOrder.retryCount}`);
    reserveToSyncTabsOrder.retryCount++;
    return reserveToSyncTabsOrder();
  }

  const actualTabs = actualOrder.slice(0).sort().join('\n');
  if (expectedTabs != actualTabs) {
    log(`syncTabsOrder: retry / Native tabs are not same to the tabs tracked by the background process, but this can happen on synchronization and tab removing are. Retry count = ${reserveToSyncTabsOrder.retryCount}`);
    if (reserveToSyncTabsOrder.retryCount > 10) {
      console.error(new Error(`Error: tracked tabs are not same to pulled tabs, for the window ${windowId}. Rebuilding...`));
      reserveToSyncTabsOrder.retryCount = 0;
      return onSyncFailed.dispatch();
    }
    log(`syncTabsOrder: retry / Native tabs are not same to tab elements, but this can happen on synchronization and tab removing are. Retry count = ${reserveToSyncTabsOrder.retryCount}`);
    reserveToSyncTabsOrder.retryCount++;
    return reserveToSyncTabsOrder();
  }

  reserveToSyncTabsOrder.retryCount = 0;
  trackedWindow.order = internalOrder;
  let count = 0;
  for (const tab of trackedWindow.getOrderedTabs()) {
    tab.index = count++;
    tab.reindexedBy = `syncTabsOrder (${tab.index})`;
    tab.$TST.invalidateCache();
  }

  onNormalTabsChanged.dispatch();
}

function getItemElementId(item) {
  return `${item.$TST.type}-${item.id}`;
}

const mRenderedItemIds = new Set();
const mUnrenderedItemIds = new Set();
let mItemElementsPool = [];

// Controls animation effects of items.
// Items should be animated only when it is in the viewport (intersectionRatio > 0).
// We need to suppress animations of off-screen items, otherwise we'll see animation
// effects again and again when they are land into the viewport.
const mItemIntersectionObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    entry.target.classList.toggle(Constants.kTAB_STATE_ANIMATION_READY, entry.intersectionRatio > 0);
  }
});

export function renderItem(item, { containerElement, insertBefore } = {}) {
  let modified = false;
  if (!item) {
    console.log('WARNING: Null item has requested to be rendered! ', stack());
    return modified;
  }
  if (!item.$TST) {
    console.log('WARNING: Already destroyed item has requested to be rendered! ', item.id, stack());
    return modified;
  }

  if (item.$TST.element &&
      item.$TST.element.localName != kTREE_ITEM_ELEMENT_NAME) {
    item.$TST.mainSplitViewTab?.$TST.element.clearSplit();
    unrenderItem(item);
  }

  let created = false;
  if (!item.$TST.element ||
      !item.$TST.element.parentNode) {
    const reuseFromPool = (mItemElementsPool.length > 0);
    const itemElement = reuseFromPool ?
      mItemElementsPool.pop() :
      document.createElement(kTREE_ITEM_ELEMENT_NAME);
    initalizeItemElement(item, itemElement);
    if (reuseFromPool) {
      itemElement.favIconUrl = null;
      onReuseTreeItemElement.dispatch(itemElement);
    }
    mItemIntersectionObserver.observe(itemElement);
    created = true;
  }

  const win = TabsStore.windows.get(item.windowId);
  const itemElement = item.$TST.element;
  containerElement = containerElement || (
    item.pinned ?
      win.pinnedContainerElement :
      win.containerElement
  );

  if (item.pinned) {
    // Pinned tabs are always rendered physically, so we use the next
    // same type item as the reference.
    insertBefore = item.$TST.nearestSameTypeRenderedTab;
  }
  let nextElement = insertBefore?.nodeType == Node.ELEMENT_NODE ?
    insertBefore :
    insertBefore?.$TST.element;
  if (insertBefore &&
      nextElement === undefined &&
      (containerElement == win.containerElement ||
       containerElement == win.pinnedContainerElement)) {
    const nextTab = item.$TST.nearestSameTypeRenderedTab;
    log(`render item element for ${item.id} (pinned=${item.pinned}) before ${nextTab?.id} (originally ${insertBefore?.id}), item, nextTab, insertBefore = `, item, nextTab, insertBefore);
    nextElement = nextTab?.$TST.element.parentNode == containerElement ?
      nextTab.$TST.element :
      null;
  }

  if (itemElement.parentNode != containerElement ||
      itemElement.nextSibling != nextElement) {
    containerElement.insertBefore(itemElement, nextElement);
    modified = true;
  }

  if (created) {
    if (!item.active && item.$TST.states.has(Constants.kTAB_STATE_ACTIVE)) {
      console.log('WARNING: Inactive item has invalid "active" state! ', item.id)
      item.$TST.removeState(Constants.kTAB_STATE_ACTIVE);
    }

    item.$TST.invalidateElement(TabInvalidationTarget.Twisty | TabInvalidationTarget.CloseBox | TabInvalidationTarget.Tooltip | TabInvalidationTarget.Overflow);
    item.$TST.updateElement(TabUpdateTarget.Counter | TabUpdateTarget.Overflow | TabUpdateTarget.TabProperties);
    item.$TST.applyStatesToElement();

    // To apply animation effect, we need to set and remove
    // the "collapsed" state again.
    if (shouldApplyAnimation() &&
        item.$TST.states.has(Constants.kTAB_STATE_EXPANDING) &&
        !item.$TST.states.has(Constants.kTAB_STATE_COLLAPSED)) {
      itemElement.classList.remove(Constants.kTAB_STATE_ANIMATION_READY);
      itemElement.classList.add(Constants.kTAB_STATE_COLLAPSED);
      window.requestAnimationFrame(() => {
        itemElement.classList.add(Constants.kTAB_STATE_ANIMATION_READY);
        itemElement.classList.remove(Constants.kTAB_STATE_COLLAPSED);
      });
    }
    else {
      // Suppress animation for off-screen rendered item.
      // It will made animation-ready by the IntersectionObserver asynchronously
      // when it lands into the viewport.
      itemElement.classList.remove(Constants.kTAB_STATE_ANIMATION_READY);
    }

    mRenderedItemIds.add(item.id);
    mUnrenderedItemIds.delete(item.id);
    reserveToNotifyItemsRendered();
  }

  updateSplitView(item);

  return modified;
}

function initalizeItemElement(item, itemElement) {
  item.$TST.bindElement(itemElement);
  item.$TST.setAttribute('id', getItemElementId(item));
  item.$TST.setAttribute('type', item.$TST.type);
  item.$TST.setAttribute(Constants.kAPI_WINDOW_ID, item.windowId || -1);
  switch (item.type) {
    case TreeItem.TYPE_GROUP:
      item.$TST.setAttribute(Constants.kAPI_NATIVE_TAB_GROUP_ID, item.id || -1);
      item.$TST.removeAttribute(Constants.kGROUP_ID);
      item.$TST.removeAttribute(Constants.kSPLIT_VIEW_ID);
      break;

    case TreeItem.TYPE_GROUP_COLLAPSED_MEMBERS_COUNTER:
      item.$TST.setAttribute(Constants.kAPI_NATIVE_TAB_GROUP_ID, item.id || -1);
      item.$TST.setAttribute(Constants.kGROUP_ID, item.id);
      item.$TST.removeAttribute(Constants.kSPLIT_VIEW_ID);
      break;

    default:
      item.$TST.setAttribute(Constants.kAPI_TAB_ID, item.id || -1);
      item.$TST.setAttribute(Constants.kGROUP_ID, item.groupId || -1);
      item.$TST.setAttribute(Constants.kSPLIT_VIEW_ID, item.splitViewId || -1);
      item.$TST.addState(Constants.kTAB_STATE_THROBBER_UNSYNCHRONIZED);
      TabsStore.addUnsynchronizedTab(item);
      break;
  }
}

function updateSplitView(item) {
  const mainTab = item.$TST.mainSplitViewTab;
  const subTab  = (mainTab || item).$TST.subSplitViewTab;
  if (mainTab || subTab) {
    const mainElement = (mainTab || item).$TST.element;
    if (mainElement) {
      if (subTab.$TST?.element?.localName == kTREE_ITEM_ELEMENT_NAME)
        unrenderItem(subTab);
      mainElement.classList.add(Constants.kTAB_STATE_SPLIT_VIEW);
      mainElement.ensureSplit();
      if (!subTab.active && subTab.$TST.states.has(Constants.kTAB_STATE_ACTIVE)) {
        console.log('WARNING: Inactive sub split view item has invalid "active" state! ', subTab.id)
        subTab.$TST.removeState(Constants.kTAB_STATE_ACTIVE);
      }
      initalizeItemElement(subTab, mainElement.subSplitViewSubstanceElement);
      subTab.$TST.invalidateElement(TabInvalidationTarget.CloseBox | TabInvalidationTarget.Tooltip | TabInvalidationTarget.Overflow);
      subTab.$TST.updateElement(TabUpdateTarget.Overflow | TabUpdateTarget.Counter | TabUpdateTarget.TabProperties);
      subTab.$TST.applyStatesToElement();

      if (item.active || mainTab?.active || subTab.active)
        mainElement.classList.add(Constants.kTAB_STATE_HAS_ACTIVE_SUBSTANCE);

      mRenderedItemIds.add(subTab.id);
      mUnrenderedItemIds.delete(subTab.id);
      reserveToNotifyItemsRendered();
    }
  }
  else {
    unrenderItem(item.$TST.pairedSplitViewTab);
    const itemElement = item.$TST.element;
    if (itemElement?.localName == kTREE_ITEM_ELEMENT_NAME) {
      itemElement.classList.remove(Constants.kTAB_STATE_SPLIT_VIEW);
      itemElement.clearSplit();
    }
  }
}

function reserveToNotifyItemsRendered() {
  //const hasInternalListener = onTabsRendered.hasListener();
  const hasExternalListener = TSTAPI.hasListenerForMessageType(TSTAPI.kNOTIFY_TABS_RENDERED);
  if (/*!hasInternalListener && */!hasExternalListener) {
    mRenderedItemIds.clear();
    return;
  }

  if (reserveToNotifyItemsRendered.invoked)
    return;
  reserveToNotifyItemsRendered.invoked = true;
  window.requestAnimationFrame(() => {
    reserveToNotifyItemsRendered.invoked = false;

    const ids = [...mRenderedItemIds];
    mRenderedItemIds.clear();
    const tabs =  mapAndFilter(ids, id => Tab.get(id));
    if (tabs.length == 0) {
      return;
    }

    /*
    if (hasInternalListener)
      onTabsRendered.dispatch(tabs);
    */

    if (hasExternalListener) {
      let cache = {};
      TSTAPI.broadcastMessage({
        type: TSTAPI.kNOTIFY_TABS_RENDERED,
        tabs,
      }, { tabProperties: ['tabs'], cache }).catch(_error => {});
      cache = null;
    }
  });
}

let mClearPoolTimer = null;

export function unrenderItem(item) {
  if (!item?.$TST?.element)
    return false;

  mRenderedItemIds.delete(item.id);
  mUnrenderedItemIds.add(item.id);

  const itemElement = item.$TST.element;
  itemElement.cleanup();

  itemElement.classList.remove(Constants.kTAB_STATE_ANIMATION_READY);
  itemElement.classList.remove(Constants.kTAB_STATE_SPLIT_VIEW);
  mItemIntersectionObserver.unobserve(itemElement);

  if (item.type == TreeItem.TYPE_TAB) {
    item.$TST.removeState(Constants.kTAB_STATE_THROBBER_UNSYNCHRONIZED);
    TabsStore.removeUnsynchronizedTab(item);
  }

  //const hasInternalListener = onTabsUnrendered.hasListener();
  const hasExternalListener = TSTAPI.hasListenerForMessageType(TSTAPI.kNOTIFY_TABS_UNRENDERED);
  if (/*hasInternalListener || */hasExternalListener) {
    if (!unrenderItem.invoked) {
      unrenderItem.invoked = true;
      window.requestAnimationFrame(() => {
        unrenderItem.invoked = false;

        const ids = [...mUnrenderedItemIds];
        mUnrenderedItemIds.clear();
        const tabs = mapAndFilter(ids, id => Tab.get(id));

        /*
        if (hasInternalListener)
          onTabsUnrendered.dispatch(tabs);
        */

        if (hasExternalListener) {
          let cache = {};
          TSTAPI.broadcastMessage({
            type: TSTAPI.kNOTIFY_TABS_UNRENDERED,
            tabs,
          }, { tabProperties: ['tabs'], cache }).catch(_error => {});
          cache = null;
        }
      });
    }
  }
  else {
    mUnrenderedItemIds.clear();
  }

  if (!itemElement)
    return false;

  if (itemElement.parentNode)
    itemElement.remove();

  item.$TST.unbindElement();

  if (itemElement.localName == kTREE_ITEM_ELEMENT_NAME) {
    // We reuse already generated elements for better performance.
    // See also: https://github.com/piroor/treestyletab/issues/3477
    mItemElementsPool.push(itemElement);
    if (mClearPoolTimer)
      clearTimeout(mClearPoolTimer);
    mClearPoolTimer = setTimeout(() => {
      mItemElementsPool = [];
    }, configs.generatedTreeItemElementsPoolLifetimeMsec);
  }

  return true;
}

Window.onTracked.addListener(win => {
  const windowId = win.id;
  win = TabsStore.windows.get(windowId);

  let innerPinnedContainer = document.getElementById(`window-${windowId}-pinned`);
  if (!innerPinnedContainer) {
    innerPinnedContainer = document.createElement('ul');
    pinnedContainer.appendChild(innerPinnedContainer);
  }
  innerPinnedContainer.dataset.windowId = windowId;
  innerPinnedContainer.setAttribute('id', `window-${windowId}-pinned`);
  innerPinnedContainer.classList.add('tabs');
  innerPinnedContainer.classList.add('pinned');
  innerPinnedContainer.setAttribute('role', 'listbox');
  innerPinnedContainer.setAttribute('aria-multiselectable', 'true');
  innerPinnedContainer.$TST = win;
  win.bindPinnedContainerElement(innerPinnedContainer);

  let innerNormalContainer = document.getElementById(`window-${windowId}`);
  if (!innerNormalContainer) {
    innerNormalContainer = document.querySelector('#normal-tabs-container .virtual-scroll-container').appendChild(document.createElement('ul'));
  }
  innerNormalContainer.dataset.windowId = windowId;
  innerNormalContainer.setAttribute('id', `window-${windowId}`);
  innerNormalContainer.classList.add('tabs');
  innerNormalContainer.classList.add('normal');
  innerNormalContainer.setAttribute('role', 'listbox');
  innerNormalContainer.setAttribute('aria-multiselectable', 'true');
  innerNormalContainer.$TST = win;
  win.bindContainerElement(innerNormalContainer);
});


let mReservedUpdateActiveTab;

configs.$addObserver(async changedKey => {
  switch (changedKey) {
    case 'labelOverflowStyle':
      document.documentElement.setAttribute(Constants.kLABEL_OVERFLOW, configs.labelOverflowStyle);
      break;

    case 'renderHiddenTabs': {
      let hasNormalTab = false;
      for (const tab of Tab.getHiddenTabs(TabsStore.getCurrentWindowId(), { iterator: true })) {
        TabsStore.updateVirtualScrollRenderabilityIndexForTab(tab);
        if (!tab.pinned)
          hasNormalTab = true;
      }
      if (hasNormalTab)
        onNormalTabsChanged.dispatch();
    }; break;
  }
});


// Mechanism to override "index" of newly opened tabs by TST's detection logic

const mMovedNewTabResolvers = new Map();
const mPromisedMovedNewTabs = new Map();
const mAlreadyMovedNewTabs = new Set();

// Orders of the last changes of the tree applied to each tab
let mLastTreeTransactionOrder = 0;
const mChildrenChangedOrders = new WeakMap();
const mParentChangedOrders   = new WeakMap();

export async function waitUntilNewTabIsMoved(tabId) {
  if (mAlreadyMovedNewTabs.has(tabId))
    return true;
  if (mPromisedMovedNewTabs.has(tabId))
    return mPromisedMovedNewTabs.get(tabId);
  const timer = setTimeout(() => {
    if (mMovedNewTabResolvers.has(tabId))
      mMovedNewTabResolvers.get(tabId)();
  }, Math.max(0, configs.tabBunchesDetectionTimeout));
  const promise = new Promise((resolve, _reject) => {
    mMovedNewTabResolvers.set(tabId, resolve);
  }).then(newIndex => {
    mMovedNewTabResolvers.delete(tabId);
    mPromisedMovedNewTabs.delete(tabId);
    clearTimeout(timer);
    return newIndex;
  });
  mPromisedMovedNewTabs.set(tabId, promise);
  return promise;
}

function maybeNewTabIsMoved(tabId) {
  if (mMovedNewTabResolvers.has(tabId)) {
    mMovedNewTabResolvers.get(tabId)();
  }
  else {
    mAlreadyMovedNewTabs.add(tabId);
    setTimeout(() => {
      mAlreadyMovedNewTabs.delete(tabId);
    }, Math.min(10 * 1000, configs.tabBunchesDetectionTimeout));
  }
}


const mDelayedBurstEnd = new Map();

const mPendingUpdates = new Map();

function setupPendingUpdate(update) {
  const pendingUpdate = mPendingUpdates.get(update.tabId) || { tabId: update.tabId };

  update.addedStates       = new Set(update.addedStates || []);
  update.removedStates     = new Set(update.removedStates || []);
  update.removedAttributes = new Set(update.removedAttributes || []);
  update.addedAttributes   = update.addedAttributes || {};
  update.updatedProperties = update.updatedProperties || {};

  pendingUpdate.updatedProperties = {
    ...(pendingUpdate.updatedProperties || {}),
    ...update.updatedProperties
  };

  if (update.removedAttributes.size > 0) {
    pendingUpdate.removedAttributes = update.removedAttributes.union(pendingUpdate.removedAttributes || new Set());
    if (pendingUpdate.addedAttributes)
      for (const attribute of update.removedAttributes) {
        delete pendingUpdate.addedAttributes[attribute];
      }
  }

  if (Object.keys(update.addedAttributes).length > 0) {
    pendingUpdate.addedAttributes = {
      ...(pendingUpdate.addedAttributes || {}),
      ...update.addedAttributes
    };
    if (pendingUpdate.removedAttributes)
      for (const attribute of Object.keys(update.removedAttributes)) {
        pendingUpdate.removedAttributes.delete(attribute);
      }
  }

  if (update.removedStates.size > 0) {
    pendingUpdate.removedStates = update.removedStates.union(pendingUpdate.removedStates || new Set());
    if (pendingUpdate.addedStates)
      for (const state of update.removedStates) {
        pendingUpdate.addedStates.delete(state);
      }
  }

  if (update.addedStates.size > 0) {
    pendingUpdate.addedStates = update.addedStates.union(pendingUpdate.addedStates || new Set());
    if (pendingUpdate.removedStates)
      for (const state of update.addedStates) {
        pendingUpdate.removedStates.delete(state);
      }
  }

  pendingUpdate.soundStateChanged = pendingUpdate.soundStateChanged || update.soundStateChanged;

  mPendingUpdates.set(update.tabId, pendingUpdate);
}

function tryApplyUpdate(update) {
  const tab = Tab.get(update.tabId);
  if (!tab)
    return;

  const highlightedChanged = update.updatedProperties && 'highlighted' in update.updatedProperties;

  if (update.updatedProperties) {
    const oldGroupId = tab.groupId;
    const oldSplitViewId = tab.splitViewId;
    for (const [key, value] of Object.entries(update.updatedProperties)) {
      if (Tab.UNSYNCHRONIZABLE_PROPERTIES.has(key))
        continue;
      tab[key] = value;
    }

    if ('groupId' in update.updatedProperties &&
        update.updatedProperties.groupId != oldGroupId) {
      tab.$TST.onNativeGroupModified(oldGroupId);
      tab.$TST.updateElement(TabUpdateTarget.TabProperties);
    }

    if ('splitViewId' in update.updatedProperties &&
        update.updatedProperties.splitViewId != oldSplitViewId) {
      tab.$TST.onSplitViewModified(oldSplitViewId);
    }
  }

  if (update.addedAttributes) {
    for (const key of Object.keys(update.addedAttributes)) {
      tab.$TST.setAttribute(key, update.addedAttributes[key]);
    }
  }

  if (update.removedAttributes) {
    for (const key of update.removedAttributes) {
      tab.$TST.removeAttribute(key,);
    }
  }

  if (update.soundStateChanged) {
    const parent = tab.$TST.parent;
    if (parent)
      parent.$TST.inheritSoundStateFromChildren();
  }

  if (update.sharingStateChanged) {
    const parent = tab.$TST.parent;
    if (parent)
      parent.$TST.inheritSharingStateFromChildren();
  }

  tab.$TST.invalidateElement(TabInvalidationTarget.SoundButton | TabInvalidationTarget.Tooltip);

  if (highlightedChanged) {
    tab.$TST.invalidateElement(TabInvalidationTarget.CloseBox);
    for (const ancestor of tab.$TST.ancestors) {
      ancestor.$TST.updateElement(TabUpdateTarget.DescendantsHighlighted);
    }
    if (mReservedUpdateActiveTab)
      clearTimeout(mReservedUpdateActiveTab);
    mReservedUpdateActiveTab = setTimeout(() => {
      mReservedUpdateActiveTab = null;
      const activeTab = Tab.getActiveTab(tab.windowId);
      activeTab.$TST.invalidateElement(TabInvalidationTarget.SoundButton | TabInvalidationTarget.CloseBox);
    }, 50);
  }
}

async function activateRealActiveTab(windowId) {
  const tabs = await browser.tabs.query({ active: true, windowId });
  if (tabs.length <= 0)
    throw new Error(`FATAL ERROR: No active tab in the window ${windowId}`);
  const id = tabs[0].id;
  await Tab.waitUntilTracked(id);
  const tab = Tab.get(id);
  if (!tab)
    throw new Error(`FATAL ERROR: Active tab ${id} in the window ${windowId} is not tracked`);
  TabsInternalOperation.setTabActive(tab);
}

Tab.onActivated.addListener(tab => {
  getItemContainerElement(tab)?.setAttribute('aria-activedescendant', getItemElementId(tab));
  if (tab.groupId != -1) {
    reserveToRefreshNativeTabGroup(tab.groupId);
  }
});

Tab.onUnactivated.addListener(tab => {
  getItemContainerElement(tab)?.removeAttribute('aria-activedescendant');
  if (tab.groupId != -1) {
    reserveToRefreshNativeTabGroup(tab.groupId);
  }
});

const mReindexedTabIds = new Set();

function reserveToUpdateTabsIndex() {
  if (reserveToUpdateTabsIndex.invoked)
    return;
  reserveToUpdateTabsIndex.invoked = true;
  window.requestAnimationFrame(() => {
    reserveToUpdateTabsIndex.invoked = false;

    const ids = [...mReindexedTabIds];
    mReindexedTabIds.clear();
    for (const id of ids) {
      const tab = Tab.get(id);
      if (!tab)
        continue;
      tab.$TST.applyAttributesToElement();
    }
  });
}

function reserveToRefreshNativeTabGroup(id) {
  if (reserveToRefreshNativeTabGroup.invoked.has(id))
    return;
  reserveToRefreshNativeTabGroup.invoked.add(id);
  window.requestAnimationFrame(() => {
    reserveToRefreshNativeTabGroup.invoked.delete(id);

    const group = TabGroup.get(id);
    if (!group) {
      return;
    }
    group.$TST.updateElement(TabUpdateTarget.TabProperties);
    for (const tab of group.$TST.members) {
      CollapseExpand.setCollapsed(tab, {
        collapsed: tab.$TST.collapsedByParent,
      });
      tab.$TST.updateElement(TabUpdateTarget.TabProperties);
    }
  });
}
reserveToRefreshNativeTabGroup.invoked = new Set();

Tab.onNativeGroupModified.addListener(async tab => {
  CollapseExpand.setCollapsed(tab, {
    collapsed: await tab.$TST.promisedCollapsedByParent,
  });
  tab.$TST.updateElement(TabUpdateTarget.TabProperties);
});

Tab.onSplitViewModified.addListener(tab => {
  if (!tab.$TST.element) {
    return;
  }

  if (tab.$TST.element.localName != kTREE_ITEM_ELEMENT_NAME &&
      tab.$TST.subSplitViewTab) {
    unrenderItem(tab);
  }

  updateSplitView(tab);
});


const BUFFER_KEY_PREFIX = 'sidebar-tab-';

// Clean up sidebar-local state maps for the removed tab.
function cleanupForRemovedTab(tab) {
  tab.$TST.parent = null;
  const burstEnd = mDelayedBurstEnd.get(tab.id);
  if (burstEnd)
    clearTimeout(burstEnd);
  mDelayedBurstEnd.delete(tab.id);
  CollapseExpand.clearState(tab.id);
  BackgroundConnection.clearBufferedMessagesForKey(`${BUFFER_KEY_PREFIX}${tab.id}`);
  // remove from "highlighted tabs" cache immediately, to prevent misdetection for "multiple highlighted".
  TabsStore.removeHighlightedTab(tab);
  TabsStore.removeGroupTab(tab);
  TabsStore.rememberRemovedTabId(tab.id); // reserved
  TabsStore.updateVirtualScrollRenderabilityIndexForTab(tab);
  reserveToUpdateLoadingState();
}


const mRemovedTabIdsNotifiedBeforeTracked = new Set();
const mWaitingTasksOnSameTick = new Map();

BackgroundConnection.onMessage.addListener(async message => {
  switch (message.type) {
    case Constants.kCOMMAND_SYNC_TABS_ORDER:
      reserveToSyncTabsOrder();
      break;

    case Constants.kCOMMAND_BROADCAST_TAB_STATE: {
      if (!message.tabIds.length)
        break;
      if (message.tabIds.some(id => !Tab.get(id))) {
        await Tab.waitUntilTracked(message.tabIds);
      }
      const add    = message.add || [];
      const remove = message.remove || [];
      log('apply broadcasted tab state ', message.tabIds, {
        add:    add.join(','),
        remove: remove.join(',')
      });
      const modified = new Set([...add, ...remove]);
      let stickyStateChanged = false;
      for (const id of message.tabIds) {
        const tab = Tab.get(id);
        if (!tab)
          continue;
        for (const state of add) {
          tab.$TST.addState(state, { toTab: true });
        }
        for (const state of remove) {
          tab.$TST.removeState(state, { toTab: true });
        }
        if (modified.has(Constants.kTAB_STATE_AUDIBLE) ||
            modified.has(Constants.kTAB_STATE_SOUND_PLAYING) ||
            modified.has(Constants.kTAB_STATE_MUTED) ||
            modified.has(Constants.kTAB_STATE_AUTOPLAY_BLOCKED)) {
          tab.$TST.invalidateElement(TabInvalidationTarget.SoundButton);
        }
        if (modified.has(Constants.kTAB_STATE_STICKY))
          stickyStateChanged = true;
      }
      if (stickyStateChanged ||
          [...TreeItem.autoStickyStates.values()].some(states => states.intersection(modified).size > 0))
        onNormalTabsChanged.dispatch();
    }; break;

    case Constants.kCOMMAND_BROADCAST_TAB_TOOLTIP_TEXT: {
      if (!message.tabIds.length)
        break;
      if (message.tabIds.some(id => !Tab.get(id))) {
        await Tab.waitUntilTracked(message.tabIds);
      }
      log('apply broadcasted tab tooltip text ', message.changes);
      for (const change of message.changes) {
        const tab = Tab.get(change.tabId);
        if (!tab)
          continue;
        // Texts of both priorities are registered by different owners, because
        // one owner can have only one text.
        for (const [priority, text] of [['high', change.high], ['low', change.low]]) {
          const ownerId = `${browser.runtime.id}:${priority}`;
          if (typeof text == 'string')
            tab.$TST.registerTooltipText(ownerId, text, priority == 'high');
          else
            tab.$TST.unregisterTooltipText(ownerId);
        }
        tab.$TST.invalidateElement(TabInvalidationTarget.Tooltip);
      }
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_CREATING: {
      const nativeTab = message.tab;
      nativeTab.reindexedBy = `creating (${nativeTab.index})`;

      if (mRemovedTabIdsNotifiedBeforeTracked.has(nativeTab.id)) {
        log(`ignore kCOMMAND_NOTIFY_TAB_CREATING for already closed tab: ${nativeTab.id}`);
        return;
      }

      // The "index" property of the tab was already updated by the background process
      // with other newly opened tabs. However, such other tabs are not tracked on
      // this sidebar namespace yet. Thus we need to correct the index of the tab
      // to be inserted to already tracked tabs.
      // For example:
      //  - tabs in the background page: [a,b,X,Y,Z,c,d]
      //  - tabs in the sidebar page:    [a,b,c,d]
      //  - notified tab:                Z (as index=4) (X and Y will be notified later)
      // then the new tab Z must be treated as index=2 and the result must become
      // [a,b,Z,c,d] instead of [a,b,c,d,Z]. How should we calculate the index with
      // less amount?
      const win = TabsStore.windows.get(message.windowId);
      let index = 0;
      for (const id of message.order) {
        if (win.tabs.has(id)) {
          nativeTab.index = ++index;
          nativeTab.reindexedBy = `creating/fixed (${nativeTab.index})`;
        }
        if (id == message.tabId)
          break;
      }

      const tab = Tab.track(nativeTab);
      TabsUpdate.updateTab(tab, tab, { forceApply: true });

      for (const tab of Tab.getAllTabs(message.windowId, { fromId: nativeTab.id })) {
        mReindexedTabIds.add(tab.id);
      }
      reserveToUpdateTabsIndex();

      TabsStore.addLoadingTab(tab);
      TabsStore.updateVirtualScrollRenderabilityIndexForTab(tab);
      if (shouldApplyAnimation() &&
          !tab.$TST.mainSplitViewTab /* opened by "Open Link in Split View" case */) {
        CollapseExpand.setCollapsed(tab, {
          collapsed: true,
          justNow:   true
        });
      }
      else {
        reserveToUpdateLoadingState();
      }
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_CREATED: {
      if (message.active) {
        BackgroundConnection.handleBufferedMessage({
          type:     Constants.kCOMMAND_NOTIFY_TAB_ACTIVATED,
          tabId:    message.tabId,
          windowId: message.windowId
        }, `${BUFFER_KEY_PREFIX}window-${message.windowId}`);
      }
      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const tab = Tab.get(message.tabId);
      if (!tab) {
        log(`ignore kCOMMAND_NOTIFY_TAB_CREATED for already closed tab: ${message.tabId}`);
        return;
      }
      tab.$TST.removeState(Constants.kTAB_STATE_ANIMATION_READY);
      tab.$TST.resolveOpened();
      if (message.maybeMoved)
        await waitUntilNewTabIsMoved(message.tabId);
      if (tab.pinned ||
          tab.$TST.mainSplitViewTab /* opened by "Open Link in Split View" case */) {
        renderItem(tab);
        //onPinnedTabsChanged.dispatch(tab);
      }
      else {
        onNormalTabsChanged.dispatch(tab);
      }
      reserveToUpdateLoadingState();
      if (tab.active) {
        if (shouldApplyAnimation()) {
          await wait(0); // nextFrame() is too fast!
          if (!message.collapsed && tab.$TST.collapsed) {
            CollapseExpand.setCollapsed(tab, {
              collapsed: false,
            });
            reserveToUpdateLoadingState();
          }
        }
        const lastMessage = BackgroundConnection.fetchBufferedMessage(Constants.kCOMMAND_NOTIFY_TAB_ACTIVATED, `${BUFFER_KEY_PREFIX}window-${message.windowId}`);
        if (!lastMessage)
          break;
        if (!Tab.get(lastMessage.tabId)) {
          await Tab.waitUntilTracked(lastMessage.tabId);
        }
        const activeTab = Tab.get(lastMessage.tabId);
        TabsInternalOperation.setTabActive(activeTab);
      }
      else {
        const needToWaitForTreeExpansion = (
          !message.collapsed &&
          tab.$TST.collapsed &&
          !Tab.getActiveTab(tab.windowId).pinned
        );
        if (shouldApplyAnimation(true) ||
            needToWaitForTreeExpansion) {
          wait(10).then(() => { // wait until the tab is moved by TST itself
            const parent = tab.$TST.parent;
            if (parent?.$TST.subtreeCollapsed) // possibly collapsed by other trigger intentionally
              return;
            if (!message.collapsed && tab.$TST.collapsed) {
              const activeTab = Tab.getActiveTab(tab.windowId);
              CollapseExpand.setCollapsed(tab, {
                collapsed: false,
                anchor:    activeTab?.$TST.canBecomeSticky ? null : activeTab,
                last:      true
              });
            }
            reserveToUpdateLoadingState();
          });
        }
      }
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_RESTORED: {
      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const tab = Tab.get(message.tabId);
      if (!tab)
        return;
      tab.$TST.addState(Constants.kTAB_STATE_RESTORED);
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_ACTIVATED: {
      if (BackgroundConnection.handleBufferedMessage(message, `${BUFFER_KEY_PREFIX}window-${message.windowId}`))
        return;
      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const lastMessage = BackgroundConnection.fetchBufferedMessage(message.type, `${BUFFER_KEY_PREFIX}window-${message.windowId}`);
      if (!lastMessage)
        return;
      const tab = Tab.get(lastMessage.tabId);
      if (!tab)
        return;
      TabsInternalOperation.setTabActive(tab);
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_UPDATED: {
      // We don't use BackgroundConnection.handleBufferedMessage/BackgroundConnection.fetchBufferedMessage for this type message because update type messages need to be merged more intelligently.
      const hasPendingUpdate = mPendingUpdates.has(message.tabId);

      // Updates may be notified before the tab element is actually created,
      // so we should apply updates ASAP. We can update already tracked tab
      // while "creating" is notified and waiting for "created".
      // See also: https://github.com/piroor/treestyletab/issues/2275
      tryApplyUpdate(message);
      setupPendingUpdate(message);

      // Already pending update will be processed later, so we don't need
      // process this update.
      if (hasPendingUpdate)
        return;

      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const tab = Tab.get(message.tabId);
      if (!tab)
        return;

      const update = mPendingUpdates.get(message.tabId) || message;
      mPendingUpdates.delete(update.tabId);

      tryApplyUpdate(update);

      TabsStore.updateIndexesForTab(tab);
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_MOVED: {
      // Tab move messages are notified as an array at a time,
      // but Tab.waitUntilTracked() may break their order.
      // So we do a hack to wait messages as a group received at a time.
      maybeNewTabIsMoved(message.tabId);
      if (!Tab.get(message.tabId) ||
          (message.nextTabId && !Tab.get(message.nextTabId))) {
        const promises = mWaitingTasksOnSameTick.get(message.type) || [];
        promises.push(Tab.waitUntilTracked([message.tabId, message.nextTabId]));
        mWaitingTasksOnSameTick.set(message.type, promises);
        await nextFrame();
        mWaitingTasksOnSameTick.delete(message.type);
        await Promise.all(promises);
      }

      const tab     = Tab.get(message.tabId);
      if (!tab ||
          tab.index == message.toIndex)
        return;
      if (mPromisedInitialized)
        await mPromisedInitialized;
      if (tab.$TST.parent)
        tab.$TST.parent.$TST.invalidateElement(TabInvalidationTarget.Tooltip);

      tab.$TST.addState(Constants.kTAB_STATE_MOVING);

      let shouldAnimate = false;
      if (shouldApplyAnimation() &&
          !tab.pinned &&
          !tab.$TST.opening &&
          !tab.$TST.collapsed) {
        shouldAnimate = true;
        CollapseExpand.setCollapsed(tab, {
          collapsed: true,
          justNow:   true
        });
      }

      tab.index = message.toIndex;
      tab.reindexedBy = `moved (${tab.index})`;
      const win = TabsStore.windows.get(message.windowId);
      win.trackTab(tab);

      for (const tab of Tab.getAllTabs(
        message.windowId,
        {
          fromIndex: Math.min(message.fromIndex, message.toIndex),
          toIndex:   Math.max(message.fromIndex, message.toIndex),
          iterator:  true,
        }
      )) {
        mReindexedTabIds.add(tab.id);
      }
      reserveToUpdateTabsIndex();

      if (tab.splitViewId && tab.splitViewId != -1) {
        tab.$TST.onSplitViewModified();
      }

      if (tab.pinned) {
        renderItem(tab);
        //onPinnedTabsChanged.dispatch(tab);
      }
      else {
        onNormalTabsChanged.dispatch(tab);
      }
      tab.$TST.applyAttributesToElement();

      if (shouldAnimate) {
        CollapseExpand.setCollapsed(tab, {
          collapsed: false
        });
        await wait(configs.collapseDuration);
      }
      tab.$TST.removeState(Constants.kTAB_STATE_MOVING);
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_INTERNALLY_MOVED: {
      // Tab move also should be stabilized with BackgroundConnection.handleBufferedMessage/BackgroundConnection.fetchBufferedMessage but the buffering mechanism is not designed for messages which need to be applied sequentially...
      maybeNewTabIsMoved(message.tabId);
      if (!Tab.get(message.tabId) ||
          (message.nextTabId && !Tab.get(message.nextTabId))) {
        await Tab.waitUntilTracked(message.nextTabId ? [message.tabId, message.nextTabId] : message.tabId);
      }
      const tab         = Tab.get(message.tabId);
      if (!tab ||
          tab.index == message.toIndex)
        return;
      tab.index = message.toIndex;
      tab.reindexedBy = `internally moved (${tab.index})`;
      Tab.reindex(tab);

      for (const tab of Tab.getAllTabs(
        message.windowId,
        {
          fromIndex: Math.min(message.fromIndex, message.toIndex),
          toIndex:   Math.max(message.fromIndex, message.toIndex),
          iterator:  true,
        }
      )) {
        mReindexedTabIds.add(tab.id);
      }
      reserveToUpdateTabsIndex();

      if (tab.pinned) {
        renderItem(tab);
        //onPinnedTabsChanged.dispatch(tab);
      }
      else {
        onNormalTabsChanged.dispatch(tab);
      }
      tab.$TST.applyAttributesToElement();
      if (!message.broadcasted) {
        // Tab element movement triggered by sidebar itself can break order of
        // tabs synchronized from the background, so for safety we trigger
        // synchronization.
        reserveToSyncTabsOrder();
      }
    }; break;

    case Constants.kCOMMAND_UPDATE_LOADING_STATE: {
      if (BackgroundConnection.handleBufferedMessage(message, `${BUFFER_KEY_PREFIX}${message.tabId}`))
        return;
      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const tab = Tab.get(message.tabId);
      const lastMessage = BackgroundConnection.fetchBufferedMessage(message.type, `${BUFFER_KEY_PREFIX}${message.tabId}`);
      if (tab &&
          lastMessage) {
        if (lastMessage.status == 'loading') {
          tab.$TST.removeState(Constants.kTAB_STATE_BURSTING);
          TabsStore.addLoadingTab(tab);
          tab.$TST.addState(Constants.kTAB_STATE_THROBBER_UNSYNCHRONIZED);
          TabsStore.addUnsynchronizedTab(tab);
        }
        else {
          if (lastMessage.reallyChanged) {
            tab.$TST.element?.ensureBurster();
            tab.$TST.addState(Constants.kTAB_STATE_BURSTING);
            const prevBurstEnd = mDelayedBurstEnd.get(tab.id);
            if (prevBurstEnd)
              clearTimeout(prevBurstEnd);
            mDelayedBurstEnd.set(tab.id, setTimeout(() => {
              mDelayedBurstEnd.delete(tab.id);
              tab.$TST.removeState(Constants.kTAB_STATE_BURSTING);
              if (!tab.active)
                tab.$TST.addState(Constants.kTAB_STATE_NOT_ACTIVATED_SINCE_LOAD);
            }, configs.burstDuration));
          }
          tab.$TST.removeState(Constants.kTAB_STATE_THROBBER_UNSYNCHRONIZED);
          TabsStore.removeUnsynchronizedTab(tab);
          TabsStore.removeLoadingTab(tab);
        }
      }
      reserveToUpdateLoadingState();
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_REMOVING: {
      const tab = Tab.get(message.tabId);
      if (!tab) {
        log(`ignore kCOMMAND_NOTIFY_TAB_REMOVING for already closed tab: ${message.tabId}`);
        mRemovedTabIdsNotifiedBeforeTracked.add(message.tabId);
        wait(10000).then(() => {
          mRemovedTabIdsNotifiedBeforeTracked.delete(message.tabId);
        });
        return;
      }
      TabsStore.addRemovingTab(tab);
      cleanupForRemovedTab(tab);
      if (tab.active) {
        // This should not, but sometimes happens on some edge cases for example:
        // https://github.com/piroor/treestyletab/issues/2385
        activateRealActiveTab(message.windowId);
      }
      if (!tab.$TST.collapsed &&
          shouldApplyAnimation()) {
        tab.$TST.addState(Constants.kTAB_STATE_REMOVING); // addState()'s result from the background page may not be notified yet, so we set this state manually here
        CollapseExpand.setCollapsed(tab, {
          collapsed: true
        });
        /*
        if (tab.pinned)
          onPinnedTabsChanged.dispatch(tab);
        else
        */
        if (!tab.pinned)
          onNormalTabsChanged.dispatch(tab);
      }
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_REMOVED: {
      const tab = Tab.get(message.tabId);
      // Don't untrack tab here because we need to keep it rendered for removing animation.
      //TabsStore.windows.get(message.windowId).detachTab(message.tabId);
      if (!tab) {
        log(`ignore kCOMMAND_NOTIFY_TAB_REMOVED for already closed tab: ${message.tabId}`);
        return;
      }
      if (tab.active) {
        // This should not, but sometimes happens on some edge cases for example:
        // https://github.com/piroor/treestyletab/issues/2385
        activateRealActiveTab(message.windowId);
      }
      if (shouldApplyAnimation())
        await wait(configs.collapseDuration);
      Tab.untrack(message.tabId);
      unrenderItem(tab);
      /*
      if (tab.pinned)
        onPinnedTabsChanged.dispatch(tab);
      else
      */
      if (!tab.pinned)
        onNormalTabsChanged.dispatch(tab);
    }; break;

    case Constants.kCOMMAND_NOTIFY_TREE_ITEM_LABEL_UPDATED: {
      if (BackgroundConnection.handleBufferedMessage(message, `${BUFFER_KEY_PREFIX}${message.tabId}`))
        return;
      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const tab = Tab.get(message.tabId);
      const lastMessage = BackgroundConnection.fetchBufferedMessage(message.type, `${BUFFER_KEY_PREFIX}${message.tabId}`);
      if (!tab ||
          !lastMessage)
        return;
      tab.title = lastMessage.title;
      tab.$TST.label = lastMessage.label;
      if (tab.$TST.element)
        tab.$TST.element.label = lastMessage.label;
      tab.$TST.invalidateCache();
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_FAVICON_UPDATED: {
      if (BackgroundConnection.handleBufferedMessage(message, `${BUFFER_KEY_PREFIX}${message.tabId}`))
        return;
      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const tab = Tab.get(message.tabId);
      const lastMessage = BackgroundConnection.fetchBufferedMessage(message.type, `${BUFFER_KEY_PREFIX}${message.tabId}`);
      if (!tab ||
          !lastMessage)
        return;
      const favIconUrl = internFavIcon(lastMessage.favIconUrl);
      tab.favIconUrl = favIconUrl;
      tab.$TST.favIconUrl = favIconUrl;
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_SOUND_STATE_UPDATED: {
      if (BackgroundConnection.handleBufferedMessage(message, `${BUFFER_KEY_PREFIX}${message.tabId}`))
        return;
      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const tab = Tab.get(message.tabId);
      const lastMessage = BackgroundConnection.fetchBufferedMessage(message.type, `${BUFFER_KEY_PREFIX}${message.tabId}`);
      if (!tab ||
          !lastMessage)
        return;
      tab.$TST.toggleState(Constants.kTAB_STATE_HAS_SOUND_PLAYING_MEMBER, lastMessage.hasSoundPlayingMember);
      tab.$TST.toggleState(Constants.kTAB_STATE_HAS_MUTED_MEMBER, lastMessage.hasMutedMember);
      tab.$TST.toggleState(Constants.kTAB_STATE_HAS_AUTOPLAY_BLOCKED_MEMBER, lastMessage.hasAutoplayBlockedMember);
      tab.$TST.invalidateElement(TabInvalidationTarget.SoundButton);
    }; break;

    case Constants.kCOMMAND_NOTIFY_HIGHLIGHTED_TABS_CHANGED: {
      BackgroundConnection.handleBufferedMessage(message, `${BUFFER_KEY_PREFIX}window-${message.windowId}`);
      if (message.tabIds.some(id => !Tab.get(id))) {
        await Tab.waitUntilTracked(message.tabIds);
      }
      const lastMessage = BackgroundConnection.fetchBufferedMessage(message.type, `${BUFFER_KEY_PREFIX}window-${message.windowId}`);
      if (!lastMessage ||
          lastMessage.tabIds.join(',') != message.tabIds.join(','))
        return;
      TabsUpdate.updateTabsHighlighted(message);
      const win = TabsStore.windows.get(message.windowId);
      if (!win || !win.containerElement)
        return;
      document.documentElement.classList.toggle(Constants.kTABBAR_STATE_MULTIPLE_HIGHLIGHTED, message.tabIds.length > 1);
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_PINNED:
    case Constants.kCOMMAND_NOTIFY_TAB_UNPINNED: {
      if (BackgroundConnection.handleBufferedMessage({ type: 'pinned/unpinned', message }, `${BUFFER_KEY_PREFIX}${message.tabId}`))
        return;
      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const tab = Tab.get(message.tabId);
      const lastMessage = BackgroundConnection.fetchBufferedMessage('pinned/unpinned', `${BUFFER_KEY_PREFIX}${message.tabId}`);
      if (!tab ||
          !lastMessage)
        return;
      tab.$TST.invalidateCache();
      if (lastMessage.message.type == Constants.kCOMMAND_NOTIFY_TAB_PINNED) {
        tab.pinned = true;
        TabsStore.removeUnpinnedTab(tab);
        TabsStore.addPinnedTab(tab);
        renderItem(tab);
      }
      else {
        tab.pinned = false;
        TabsStore.removePinnedTab(tab);
        TabsStore.addUnpinnedTab(tab);
        unrenderItem(tab);
      }
      TabsStore.updateVirtualScrollRenderabilityIndexForTab(tab);
      //onPinnedTabsChanged.dispatch(tab.pinned && tab);
      onNormalTabsChanged.dispatch(!tab.pinned && tab);
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_HIDDEN:
    case Constants.kCOMMAND_NOTIFY_TAB_SHOWN: {
      if (BackgroundConnection.handleBufferedMessage({ type: 'shown/hidden', message }, `${BUFFER_KEY_PREFIX}${message.tabId}`))
        return;
      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const tab = Tab.get(message.tabId);
      const lastMessage = BackgroundConnection.fetchBufferedMessage('shown/hidden', `${BUFFER_KEY_PREFIX}${message.tabId}`);
      if (!tab ||
          !lastMessage)
        return;
      tab.$TST.invalidateCache();
      if (lastMessage.message.type == Constants.kCOMMAND_NOTIFY_TAB_HIDDEN) {
        tab.hidden = true;
        TabsStore.removeVisibleTab(tab);
        TabsStore.removeControllableTab(tab);
      }
      else {
        tab.hidden = false;
        if (!tab.$TST.collapsed)
          TabsStore.addVisibleTab(tab);
        TabsStore.addControllableTab(tab);
      }
      TabsStore.updateVirtualScrollRenderabilityIndexForTab(tab);
      /*
      if (tab.pinned)
        onPinnedTabsChanged.dispatch(tab);
      else
      */
      if (!tab.pinned)
        onNormalTabsChanged.dispatch(tab);
    }; break;

    case Constants.kCOMMAND_NOTIFY_SUBTREE_COLLAPSED_STATE_CHANGING: {
      if (BackgroundConnection.handleBufferedMessage(message, `${BUFFER_KEY_PREFIX}${message.tabId}`))
        return;
      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const tab = Tab.get(message.tabId);
      const lastMessage = BackgroundConnection.fetchBufferedMessage(message.type, `${BUFFER_KEY_PREFIX}${message.tabId}`);
      if (!tab ||
          !lastMessage)
        return;
      const changingDescendants = tab.$TST.descendants.filter(descendant => descendant.collapsed != message.collapsed);
      if (message.collapsed) {
        for (const tab of changingDescendants) {
          TabsStore.removeScrollPositionCalculationTargetTab(tab);
        }
      }
      else {
        for (const tab of changingDescendants) {
          TabsStore.addScrollPositionCalculationTargetTab(tab);
        }
      }
    }; break;

    case Constants.kCOMMAND_NOTIFY_SUBTREE_COLLAPSED_STATE_CHANGED: {
      if (BackgroundConnection.handleBufferedMessage(message, `${BUFFER_KEY_PREFIX}${message.tabId}`))
        return;
      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const tab = Tab.get(message.tabId);
      const lastMessage = BackgroundConnection.fetchBufferedMessage(message.type, `${BUFFER_KEY_PREFIX}${message.tabId}`);
      if (!tab ||
          !lastMessage)
        return;
      tab.$TST.invalidateCache();
      tab.$TST.invalidateElement(TabInvalidationTarget.CloseBox);
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_COLLAPSED_STATE_CHANGED: {
      if (BackgroundConnection.handleBufferedMessage(message, `${BUFFER_KEY_PREFIX}${message.tabId}`))
        return;
      if (message.collapsed) {
        BackgroundConnection.fetchBufferedMessage(message.type, `${BUFFER_KEY_PREFIX}${message.tabId}`);
        return;
      }
      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const tab = Tab.get(message.tabId);
      const lastMessage = BackgroundConnection.fetchBufferedMessage(message.type, `${BUFFER_KEY_PREFIX}${message.tabId}`);
      if (!tab ||
          !lastMessage ||
          lastMessage.collapsed)
        return;
      TabsStore.addVisibleTab(tab);
      TabsStore.addExpandedTab(tab);
      reserveToUpdateLoadingState();
      tab.$TST.invalidateCache();
      tab.$TST.invalidateElement(TabInvalidationTarget.Twisty | TabInvalidationTarget.CloseBox | TabInvalidationTarget.Tooltip);
      tab.$TST.element?.updateOverflow();
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_ATTACHED_TO_WINDOW: {
      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const tab = Tab.get(message.tabId);
      if (!tab)
        return;
      tab.$TST.invalidateCache();
      if (tab.active)
        TabsInternalOperation.setTabActive(tab); // to clear "active" state of other tabs
      if (tab.$TST.pairedSplitViewTab)
        tab.$TST.onSplitViewModified();
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_DETACHED_FROM_WINDOW: {
      // don't wait until tracked here, because detaching tab will become untracked!
      const tab = Tab.get(message.tabId);
      if (!tab)
        return;
      tab.$TST.invalidateElement(TabInvalidationTarget.Tooltip);
      cleanupForRemovedTab(tab);
      const win = TabsStore.windows.get(message.windowId);
      win.detachTab(message.tabId);
      Tab.untrack(message.tabId);
      unrenderItem(tab);
      /*
      if (tab.pinned)
      else
      */
      if (!tab.pinned)
        onNormalTabsChanged.dispatch(tab);
      // Allow to move tabs to this window again, after a timeout.
      // https://github.com/piroor/treestyletab/issues/2316
      wait(500).then(TabsStore.expireRemovedTabId.bind(null, tab.id));
    }; break;

    case Constants.kCOMMAND_NOTIFY_GROUP_TAB_DETECTED: {
      if (!Tab.get(message.tabId)) {
        await Tab.waitUntilTracked(message.tabId);
      }
      const tab = Tab.get(message.tabId);
      if (!tab)
        return;
      // When a group tab is restored but pending, TST cannot update title of the tab itself.
      // For failsafe now we update the title based on its URL.
      const url = new URL(tab.url);
      let title = url.searchParams.get('title');
      if (!title) {
        const parameters = tab.url.replace(/^[^\?]+/, '');
        title = parameters.match(/^\?([^&;]*)/);
        title = title && decodeURIComponent(title[1]);
      }
      title = title || browser.i18n.getMessage('groupTab_label_default');
      tab.title = title;
      wait(0).then(() => {
        TabsUpdate.updateTab(tab, { title });
      });
    }; break;

    case Constants.kCOMMAND_APPLY_TREE_TRANSACTION: {
      // While waiting for tabs, newer changes can be applied before this. They must
      // not be reverted.
      const order = ++mLastTreeTransactionOrder;
      if (message.tabIds.some(id => !Tab.get(id))) {
        await Tab.waitUntilTracked(message.tabIds);
      }

      // Set parent-child relationships
      for (const [parentIdStr, childIds] of Object.entries(message.children)) {
        const parent = Tab.get(Number(parentIdStr));
        if (!parent ||
            mChildrenChangedOrders.get(parent) > order)
          continue;
        mChildrenChangedOrders.set(parent, order);
        parent.$TST.children = childIds;  // setter auto-updates parent/child relationships
        for (const child of parent.$TST.children) {
          mParentChangedOrders.set(child, order);
        }
        parent.$TST.invalidateElement(
          TabInvalidationTarget.Twisty |
          TabInvalidationTarget.CloseBox |
          TabInvalidationTarget.Tooltip
        );
        for (const ancestor of [parent].concat(parent.$TST.ancestors)) {
          ancestor.$TST.updateElement(
            TabUpdateTarget.Counter | TabUpdateTarget.DescendantsHighlighted
          );
        }
      }

      // Handle detached tabs
      for (const tabId of (message.detached || [])) {
        const tab = Tab.get(tabId);
        if (!tab ||
            mParentChangedOrders.get(tab) > order)
          continue;
        mParentChangedOrders.set(tab, order);
        tab.$TST.parent = null;
      }

      // Derive levels from tree depth
      {
        const visited = new Set();
        for (const tabId of message.tabIds) {
          const tab = Tab.get(tabId);
          if (!tab || visited.has(tabId)) continue;
          tab.$TST.setAttribute(Constants.kLEVEL, tab.$TST.ancestors.length);
          visited.add(tabId);
          for (const desc of tab.$TST.descendants) {
            if (visited.has(desc.id)) continue;
            desc.$TST.setAttribute(Constants.kLEVEL, desc.$TST.ancestors.length);
            visited.add(desc.id);
          }
        }
      }
    } break;

    case Constants.kCOMMAND_BROADCAST_TAB_AUTO_STICKY_STATE:
      if (message.add)
        TreeItem.registerAutoStickyState(message.providerId, message.add);
      if (message.remove)
        TreeItem.unregisterAutoStickyState(message.providerId, message.remove);
      onNormalTabsChanged.dispatch();
      break;

    case Constants.kCOMMAND_NOTIFY_TAB_GROUP_CREATED:
      TabGroup.track(message.group)
      break;

    case Constants.kCOMMAND_NOTIFY_TAB_GROUP_UPDATED: {
      const group = TabGroup.get(message.group.id);
      if (!group) {
        return;
      }
      group.$TST.apply(message.group);
      reserveToRefreshNativeTabGroup(message.group.id);
    }; break;

    case Constants.kCOMMAND_NOTIFY_TAB_GROUP_REMOVED:
      TabGroup.untrack(message.group.id);
      break;
  }
});
