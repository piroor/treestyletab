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

//import EventListenerManager from '/extlib/EventListenerManager.js';
import CrossContextMessaging from '/extlib/cross-context-messaging-bg.js';

import {
  log as internalLogger,
  configs,
  tryRevokeObjectURL,
  stack,
} from '/common/common.js';
import * as ApiTabs from '/common/api-tabs.js';
import * as Constants from '/common/constants.js';
import * as SidebarConnection from '/common/sidebar-connection.js';
import * as TabsStore from '/common/tabs-store.js';

import { Tab } from '/common/TreeItem.js';

import * as NativeTabGroups from './native-tab-groups.js';
import * as TabsMove from './tabs-move.js';
import * as Tree from './tree.js';

function log(...args) {
  internalLogger('background/tabs-open', ...args);
}

const SEARCH_PREFIX_MATCHER = /^(ext\+treestyletab:search:|about:treestyletab-search\?)/;

async function loadURI(uri, options = {}) {
  if (!options.windowId && !options.tab)
    throw new Error('missing loading target window or tab');
  try {
    let tabId;
    if (options.tab) {
      tabId = options.tab.id;
    }
    else {
      let tabs = await browser.tabs.query({
        windowId: options.windowId,
        active:   true
      }).catch(ApiTabs.createErrorHandler());
      if (tabs.length == 0)
        tabs = await browser.tabs.query({
          windowId: options.windowId,
        }).catch(ApiTabs.createErrorHandler());
      tabId = tabs[0].id;
    }
    let searchQuery = null;
    if (SEARCH_PREFIX_MATCHER.test(uri)) {
      const query = uri.replace(SEARCH_PREFIX_MATCHER, '');
      if (browser.search &&
          typeof browser.search.search == 'function')
        searchQuery = query;
      else
        uri = configs.defaultSearchEngine.replace(/%s/gi, query);
    }
    if (searchQuery) {
      await browser.search.search({
        query: searchQuery,
        tabId
      }).catch(ApiTabs.createErrorHandler(ApiTabs.handleMissingTabError));
    }
    else {
      await browser.tabs.update(tabId, {
        url: sanitizeURL(uri),
      }).catch(ApiTabs.createErrorHandler(ApiTabs.handleMissingTabError));
    }
  }
  catch(e) {
    ApiTabs.handleMissingTabError(e);
  }
}

export async function openNewTab(options = {}) {
  return openURIInTab(options.url || options.uri || null, {
    ...options,
    isNewTabCommandTab: true
  });
}

export async function openURIInTab(uri, options = {}) {
  const tabs = await openURIsInTabs([uri], options);
  return tabs[0];
}

const FORBIDDEN_URL_MATCHER = /^(about|chrome|resource|file):/;
const ALLOWED_URL_MATCHER = /^about:blank(\?|$)/;

// Failures to open tabs are printed even without the debug mode, because what
// was requested is not done. So URLs and titles of tabs in private windows must
// not be printed, including ones in reasons given by Firefox. A URL can contain
// spaces, so all following it is removed.
function reportFailureToOpenTab(error, params, { windowId, isPrivate }) {
  const details = isPrivate ?
    `in the window ${windowId}: ${String(error).replace(/[a-z][a-z0-9+.-]*:(?=\S).*/is, '(URL)')}` :
    `${JSON.stringify(params)}: ${error}`;
  console.error(`openURIsInTabs: failed to open a tab ${details}`);
  error.isFailureToOpenTab = true;
  return error;
}

// For callers which have nothing more to do on failures, already reported.
export function handleFailureToOpenTabs(error) {
  if (!error.isFailureToOpenTab)
    throw error;
}

// Returns the opened and tracked tab. On failures no tab is left, and counts of
// expected tabs are reverted unless the tab was created (then it is counted down
// by onNewTabTracked()).
async function createTrackedTab(params, { win, counters, searchQuery }) {
  // Tabs opened with different container can take time to be tracked,
  // then TabsStore.waitUntilTabsAreCreated() may be resolved before it is
  // tracked like as "the tab is already closed". So we wait until the
  // tab is correctly tracked.
  // But a tab closed before it is tracked never dispatches "onCreating",
  // so we need to watch also removal of tabs. It can be notified before
  // "tabs.create()" is resolved.
  const removedTabIds = new Set();
  let createdTab = null;
  let finishWaiting;
  const promisedNewTabTracked = new Promise((resolve, reject) => {
    const listener = (tab) => {
      finishWaiting();
      browser.tabs.get(tab.id)
        .then(resolve)
        .catch(ApiTabs.createErrorSuppressor(reject));
    };
    const onRemoved = tabId => {
      removedTabIds.add(tabId);
      if (tabId != createdTab?.id)
        return;
      finishWaiting();
      resolve();
    };
    finishWaiting = () => {
      Tab.onCreating.removeListener(listener);
      browser.tabs.onRemoved.removeListener(onRemoved);
    };
    Tab.onCreating.addListener(listener);
    browser.tabs.onRemoved.addListener(onRemoved);
  });
  try {
    createdTab = await browser.tabs.create(params);
  }
  catch(error) {
    finishWaiting();
    win.forgetExpectedTabs(1, counters);
    throw error;
  }
  const closedBeforeTracked = () => removedTabIds.has(createdTab.id);
  if (closedBeforeTracked()) {
    finishWaiting();
    throw new Error('tab is already closed');
  }
  const [, searched] = await Promise.allSettled([
    promisedNewTabTracked, // TabsStore.waitUntilTabsAreCreated(createdTab.id),
    searchQuery && browser.search.search({
      query: searchQuery,
      tabId: createdTab.id
    })
  ]);
  if (searched.status == 'rejected') {
    await browser.tabs.remove(createdTab.id).catch(ApiTabs.createErrorSuppressor(ApiTabs.handleMissingTabError));
    throw searched.reason;
  }
  const tab = Tab.get(createdTab.id);
  if (!tab || closedBeforeTracked())
    throw new Error('tab is already closed');
  return tab;
}

// Rejects only when no tab can be opened because of failures, otherwise resolves
// with opened tabs. With "allowFailures" it resolves with a list of items
// corresponding to "uris", null for failed ones.
export async function openURIsInTabs(uris, { windowId, insertBefore, insertAfter, cookieStoreId, isOrphan, active, inBackground, discarded, groupId, opener, parent, fixPositions, isNewTabCommandTab, bypassTabControl, positionedBySelf, allowFailures } = {}) {
  log('openURIsInTabs: ', { uris, windowId, insertBefore, insertAfter, cookieStoreId, isOrphan, active, inBackground, discarded, groupId, opener, parent, fixPositions });
  if (!windowId)
    throw new Error('missing loading target window\n' + stack());

  parent = parent?.$TST.mainSplitViewTab || parent;

  const tabs = [];
  const results = new Array(uris.length).fill(null); // in the order of "uris"
  const failures = [];
  // Don't return the result of Tab.doAndGetNewTabs because their order can
  // be inverted due to browser.tabs.insertAfterCurrent=true
  const actuallyOpenedTabIds = new Set(await Tab.doAndGetNewTabs(async () => {
    await Tab.waitUntilTrackedAll(windowId);
    await TabsMove.waitUntilSynchronized(windowId);
    const startIndex = Tab.calculateNewTabIndex({ insertAfter, insertBefore });
    log('startIndex: ', startIndex);
    const win = TabsStore.windows.get(windowId);
    if (!win)
      // It is unknown whether the missing window was private or not.
      throw reportFailureToOpenTab(new Error(`missing window ${windowId}`), { uris }, { windowId, isPrivate: true });
    const isPrivate = win.tabs.values().next().value?.incognito !== false;
    const counters = [];
    if (positionedBySelf ||
        insertBefore ||
        insertAfter ||
        uris.some(uri => uri && typeof uri == 'object' && 'index' in uri))
      counters.push('toBeOpenedTabsWithPositions');
    if (cookieStoreId)
      counters.push('toBeOpenedTabsWithCookieStoreId');
    if (isOrphan)
      counters.push('toBeOpenedOrphanTabs');
    if (isNewTabCommandTab)
      counters.push('toBeOpenedNewTabCommandTab');
    if (bypassTabControl)
      counters.push('bypassTabControlCount');
    for (const counter of counters) {
      win[counter] += uris.length;
    }
    await Promise.all(uris.map(async (uri, index) => {
      const params = {
        windowId,
        active: index == 0 && (active || (inBackground === false)),
      };
      let groupIdForTab = groupId;
      if (uri && typeof uri == 'object') { // tabs.create() compatible
        if ('active' in uri)
          params.active = uri.active;
        if ('cookieStoreId' in uri)
          params.cookieStoreId = uri.cookieStoreId;
        if ('discarded' in uri)
          params.discarded = uri.discarded;
        if ('groupId' in uri)
          groupIdForTab = uri.groupId;
        if ('index' in uri)
          params.index = uri.index;
        if ('openerTabId' in uri)
          params.openerTabId = uri.openerTabId;
        if ('openInReaderMode' in uri)
          params.openInReaderMode = uri.openInReaderMode;
        if ('pinned' in uri)
          params.pinned = uri.pinned;
        if ('selected' in uri)
          params.active = uri.selected;
        if ('title' in uri)
          params.title = uri.title;
        uri = uri.uri || uri.url;
      }
      let searchQuery = null;
      if (uri) {
        if (SEARCH_PREFIX_MATCHER.test(uri)) {
          const query = uri.replace(SEARCH_PREFIX_MATCHER, '');
          if (browser.search &&
              typeof browser.search.search == 'function') {
            searchQuery = query;
            // The new tab page provided by another addon can be loaded after the
            // search is started, and it cancels the search.
            params.url = 'about:blank';
          }
          else
            params.url = configs.defaultSearchEngine.replace(/%s/gi, query);
        }
        else {
          params.url = uri;
        }
      }
      if (discarded &&
          !params.active &&
          !('discarded' in params))
        params.discarded = true;
      if (params.url == 'about:newtab')
        delete params.url
      if (params.url)
        params.url = sanitizeURL(params.url);
      if (!('url' in params /* about:newtab case */) ||
          /^about:/.test(params.url))
        params.discarded = false; // discarded tab cannot be opened with any about: URL
      if (!params.discarded) // title cannot be set for non-discarded tabs
        params.title = null;
      if (opener && !params.openerTabId)
        params.openerTabId = opener.id;
      if (startIndex > -1 && !('index' in params))
        params.index = startIndex + index;
      if (cookieStoreId && !params.cookieStoreId)
        params.cookieStoreId = cookieStoreId;
      let tab;
      try {
        tab = await createTrackedTab(params, { win, counters, searchQuery });
      }
      catch(error) {
        failures.push(reportFailureToOpenTab(error, params, { windowId, isPrivate }));
        return;
      }
      log('created tab: ', tab);
      if (!opener &&
          parent &&
          !isOrphan)
        await Tree.attachTabTo(tab, parent, {
          insertBefore: insertBefore,
          insertAfter:  insertAfter,
          forceExpand:  params.active,
          broadcast:    true
        });
      else if (insertBefore)
        await TabsMove.moveTabInternallyBefore(tab, insertBefore, {
          broadcast: true
        });
      else if (insertAfter)
        await TabsMove.moveTabInternallyAfter(tab, insertAfter, {
          broadcast: true
        });
      if (groupIdForTab && groupIdForTab != -1)
        NativeTabGroups.addTabsToGroup([tab], groupIdForTab);
      log('tab is opened.');
      await tab.$TST.opened;
      tabs.push(tab);
      results[index] = tab;
      tryRevokeObjectURL(tab.url);
    }));
  }, windowId));
  const openedTabs = tabs.filter(tab => actuallyOpenedTabIds.has(tab));
  if (failures.length > 0) {
    if (openedTabs.length == 0 && !allowFailures)
      throw failures[0];
    // Indices given to tabs.create() were calculated with the failed ones, so
    // opened ones can be misordered.
    const succeededTabs = results.filter(TabsStore.ensureLivingItem);
    if ((insertBefore || insertAfter) &&
        succeededTabs.length > 1)
      await TabsMove.moveTabsAfter(succeededTabs.slice(1), succeededTabs[0], { broadcast: true });
  }

  if (fixPositions &&
      openedTabs.every((tab, index) => (index == 0) || (openedTabs[index - 1].index - tab.index) == 1)) {
    // tabs are opened with reversed order due to browser.tabs.insertAfterCurrent=true
    let lastTab;
    for (const tab of openedTabs.slice(0).reverse()) {
      if (lastTab)
        TabsMove.moveTabInternallyBefore(tab, lastTab);
      lastTab = tab;
    }
    await TabsMove.waitUntilSynchronized(windowId);
  }
  if (allowFailures)
    return results.map(tab => actuallyOpenedTabIds.has(tab) ? tab : null);
  return openedTabs;
}

function sanitizeURL(url) {
  if (ALLOWED_URL_MATCHER.test(url))
    return url;

  // tabs.create() doesn't accept about:reader URLs so we fallback them to regular URLs.
  if (/^about:reader\?/.test(url))
    return (new URL(url)).searchParams.get('url') || 'about:blank';

  if (FORBIDDEN_URL_MATCHER.test(url)) {
    //onForbiddenURLRequested.dispatch(url);
    return `about:blank?forbidden-url=${url}`;
  }

  return url;
}

export function isOpenable(url) {
  return !url || url == sanitizeURL(url);
}


function onMessage(message, openerTab) {
  switch (message.type) {
    case Constants.kCOMMAND_LOAD_URI:
      loadURI(message.uri, {
        tab: Tab.get(message.tabId)
      });
      break;

    case Constants.kCOMMAND_OPEN_TAB:
      if (!message.parentId && openerTab)
        message.parentId = openerTab.id;
      if (!message.windowId && openerTab)
        message.windowId = openerTab.windowId;
      Tab.waitUntilTracked([
        message.parentId,
        message.insertBeforeId,
        message.insertAfterId
      ]).then(() => {
        return openURIsInTabs(message.uris || [message.uri], {
          windowId:     message.windowId,
          parent:       Tab.get(message.parentId),
          insertBefore: Tab.get(message.insertBeforeId),
          insertAfter:  Tab.get(message.insertAfterId),
          active:       !!message.active,
          discarded:    message.discarded,
        });
      }).catch(handleFailureToOpenTabs);
      break;

    case Constants.kCOMMAND_NEW_TABS:
      Tab.waitUntilTracked([
        message.openerId,
        message.parentId,
        message.insertBeforeId,
        message.insertAfterId
      ]).then(() => {
        log('new tabs requested: ', message);
        return openURIsInTabs(message.uris, {
          windowId:     message.windowId,
          opener:       Tab.get(message.openerId),
          parent:       Tab.get(message.parentId),
          insertBefore: Tab.get(message.insertBeforeId),
          insertAfter:  Tab.get(message.insertAfterId),
          active:       message.active,
          discarded:    message.discarded,
          groupId:      message.groupId,
        });
      }).catch(handleFailureToOpenTabs);
      break;
  }
}

SidebarConnection.onMessage.addListener((windowId, message) => {
  onMessage(message);
});

browser.runtime.onMessage.addListener((message, sender) => {
  if (!message ||
      typeof message.type != 'string' ||
      !message.type.startsWith('treestyletab:'))
    return;

  onMessage(message, sender.tab);
});

CrossContextMessaging.onMessage((message, sender) => {
  return onMessage(message, sender);
});
