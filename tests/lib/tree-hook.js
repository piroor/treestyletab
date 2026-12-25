/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Test only module for tests of tabs and trees: commands to operate and to
// observe tabs. Test procedures themselves are written in the Node side.
import { configs } from '/common/common.js';
import * as Constants from '/common/constants.js';
import * as TabsUpdate from '/common/tabs-update.js';
import * as TSTAPI from '/common/tst-api.js';
import { Tab, TabGroup } from '/common/TreeItem.js';
import { inspectElement, dragElement, dragAndDrop } from './test-dom-operations.js';
import * as Tree from './tree.js';
import * as TreeTransaction from './tree-transaction.js';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

const NO_RESET_CONFIG_KEYS = new Set([
  'debug',
  'logFor',
  'style', // prevent reloading of the background page
  'useCachedTree', // prevent reloading of the background page
]);

let lastEventAt = 0;
for (const event of ['onCreated', 'onRemoved', 'onMoved', 'onUpdated', 'onActivated', 'onAttached', 'onDetached']) {
  browser.tabs[event].addListener(() => { lastEventAt = Date.now(); });
}

let lastConfigChangeAt = 0;
browser.storage.onChanged.addListener(changes => {
  if (Object.keys(changes).some(key => !key.startsWith('test')))
    lastConfigChangeAt = Date.now();
});

async function getTabs(windowId) {
  const tabs = await browser.tabs.query(windowId ? { windowId } : {});
  return tabs.map(({ id, windowId, index, active, highlighted, hidden, discarded, pinned, openerTabId, cookieStoreId, splitViewId, groupId, status, url }) => {
    const tracked = Tab.get(id);
    return {
      id, windowId, index, active, highlighted, hidden, discarded, pinned, openerTabId, cookieStoreId, splitViewId, groupId, status,
      url:                 url.slice(0, 120),
      parentId:            tracked?.$TST.parent?.id || null,
      states:              tracked ? Array.from(tracked.$TST.states).sort().join(' ') : '',
      muted:               !!tracked?.$TST.muted,
      maybeMuted:          !!tracked?.$TST.maybeMuted,
      nearestLoadedTab:    tracked?.$TST.nearestLoadedTab?.id || null,
      nearestLoadedInTree: tracked?.$TST.nearestLoadedTabInTree?.id || null,
    };
  });
}

// Waits until there is no change of tabs and the tree in the "quiet" period.
async function settle({ quiet = 300, timeout = 5000 } = {}) {
  const startAt = Date.now();
  let lastState;
  let changedAt = startAt;
  while (Date.now() - startAt < timeout) {
    const state = JSON.stringify(await getTabs().catch(_error => null));
    if (state !== lastState) {
      lastState = state;
      changedAt = Date.now();
    }
    if (Date.now() - Math.max(changedAt, lastEventAt) >= quiet)
      return true;
    await wait(25);
  }
  return false;
}

// Delayed tasks longer than this are ignored by idle(): failsafes and
// expirations of TST, which would not run while a test observes it.
const MAX_TRACKED_DELAY = 1600;

let lastGroupEventAt = 0;
for (const event of ['onCreated', 'onRemoved', 'onMoved', 'onUpdated']) {
  browser.tabGroups[event].addListener(() => { lastGroupEventAt = Date.now(); });
}

// Waits until TST has nothing to do: no delayed task remains, and nothing is
// changed in the "quiet" period. It is used instead of a fixed time to wait
// before checking that nothing is broken afterwards.
async function idle({ quiet = 300, timeout = 10000 } = {}) {
  const startAt = Date.now();
  let lastState;
  let changedAt = startAt;
  while (true) {
    const state = JSON.stringify(await getTabs().catch(_error => null));
    if (state !== lastState) {
      lastState = state;
      changedAt = Date.now();
    }
    const trackers = browser.extension.getViews().map(view => view.testTimers).filter(tracker => !!tracker);
    if (trackers.length == 0)
      throw new Error('delayed tasks are not tracked');
    const pending = trackers.flatMap(tracker => tracker.pending(MAX_TRACKED_DELAY));
    const activeAt = Math.max(changedAt, lastEventAt, lastGroupEventAt, ...trackers.map(tracker => tracker.lastFiredAt));
    if (pending.length == 0 && Date.now() - activeAt >= quiet)
      return;
    if (Date.now() - startAt >= timeout)
      throw new Error(`TST doesn't become idle, pending: ${pending.join(', ') || '(none)'}`);
    // not to be tracked as a task of TST
    await new Promise(resolve => window.testTimers.original.setTimeout(resolve, 25));
  }
}

async function openRelay() {
  const url = browser.runtime.getURL('/background/test-relay.html');
  await browser.tabs.create({ url, active: false });
  for (let i = 0; i < 200; i++) {
    await wait(50);
    if ((await browser.tabs.query({})).some(tab => tab.title == 'test relay ready'))
      return;
  }
  throw new Error('cannot open the relay page');
}

let mTrackedCount = 0;
let mRecordedCalls = [];
let mHidden = false;
let mStopRecording = null;
let mFailedMoveCount = 0;

const mStubRestorers = [];

// Replaces an API method while "stub" doesn't call the given "restore".
function stubAPI(method, stub) {
  const [namespace, name] = method.split('.');
  const original = browser[namespace][name];
  const restore = () => { browser[namespace][name] = original; };
  browser[namespace][name] = (...args) => stub(args, {
    original: () => original.apply(browser[namespace], args),
    restore,
  });
  mStubRestorers.push(restore);
  return restore;
}

async function closeTab(tabId) {
  await browser.tabs.remove(tabId);
  while (Tab.get(tabId)) {
    await wait(25);
  }
}

// Runs a task once, after a drop and before it is processed. "waitForTabs" given
// to the task waits for the tabs related to the drop to be tracked.
function interruptDragDrop(task) {
  const waitUntilTracked = Tab.waitUntilTracked;
  Tab.waitUntilTracked = async (...args) => {
    if (!new Error().stack.includes('performTreeItemsDragDropWithMessage'))
      return waitUntilTracked.apply(Tab, args);
    Tab.waitUntilTracked = waitUntilTracked;
    return task(() => waitUntilTracked.apply(Tab, args));
  };
}

let mClosedWhileRestoring;
let mDragDropErrors = [];
const mUnhandledErrors = [];
window.addEventListener('unhandledrejection', event => {
  mDragDropErrors.push(String(event.reason));
  mUnhandledErrors.push(String(event.reason));
});
let mConsoleErrors = [];
let mStopRecordingErrors = null;

// a tree transaction kept open until it is finished by a test
let mHeldTransaction = null;

// the actual sidebar of the window, or a sidebar page opened in another window
const sidebarViewOf = windowId => browser.extension.getViews({ type: 'sidebar', windowId })[0] ||
  browser.extension.getViews().find(view =>
    view.location.pathname.startsWith('/sidebar/') &&
    new URLSearchParams(view.location.search).get('windowId') == windowId);

export const commands = {
  // Attaches a tab in a transaction, and keeps it open like a slow operation.
  async startTreeTransaction({ childId, parentId }) {
    let finish;
    const gate = new Promise((resolve, reject) => finish = error => error ? reject(error) : resolve());
    const done = TreeTransaction.run(async () => {
      await Tree.attachTabTo(Tab.get(childId), Tab.get(parentId), { dontMove: true, broadcast: true });
      await gate;
    }).catch(error => error.message);
    mHeldTransaction = { finish, done };
  },
  // Finishes the transaction, with an error if "fail" is true.
  async finishTreeTransaction({ fail }) {
    const { finish, done } = mHeldTransaction;
    mHeldTransaction = null;
    finish(fail ? new Error('failure for a test') : null);
    await done;
  },
  // same as "reopen in container" of the context menu
  async reopenInContainer({ tabIds, cookieStoreId }) {
    const Commands = await import('./commands.js');
    const tabs = await Commands.reopenInContainer(tabIds.map(id => Tab.get(id)), cookieStoreId);
    return tabs.map(tab => tab.id);
  },
  // same as the last step of duplicating or reopening tabs
  async behaveAutoAttachedTabs({ tabIds, baseTabIds, behavior }) {
    await Tree.behaveAutoAttachedTabs(tabIds.map(id => Tab.get(id)), {
      baseTabs:  baseTabIds.map(id => Tab.get(id)),
      behavior,
      broadcast: true,
    });
  },
  async moveToEnd({ tabIds }) {
    const Commands = await import('./commands.js');
    await Commands.moveTabsToEnd(tabIds.map(id => Tab.get(id)));
  },
  async structureOf({ tabIds, keepParentOfRootTabs }) {
    const TreeBehavior = await import('/common/tree-behavior.js');
    return TreeBehavior.getTreeStructureFromTabs(tabIds.map(id => Tab.get(id)), { keepParentOfRootTabs }).map(item => item.parent);
  },
  // same as "move tabs to new window" of the context menu
  async openTabsInWindow({ tabIds }) {
    const Commands = await import('./commands.js');
    return Commands.openTabsInWindow(tabIds.map(id => Tab.get(id)));
  },
  // same as "add tabs to new group" of the context menu
  async addTabsToGroup({ tabIds }) {
    const NativeTabGroups = await import('./native-tab-groups.js');
    await NativeTabGroups.addTabsToGroup(tabIds.map(id => Tab.get(id)), {});
  },
  // same as "group tabs" of the context menu
  async groupTabs({ tabIds }) {
    const TabsGroup = await import('./tabs-group.js');
    return (await TabsGroup.groupTabs(tabIds.map(id => Tab.get(id)), { broadcast: true }))?.id;
  },
  // same as "close tree" of the context menu
  async closeTree({ tabIds }) {
    const Commands = await import('./commands.js');
    await Commands.closeTree(tabIds.map(id => Tab.get(id)));
  },
  // Closes each group of tabs like TST does, without waiting for preceding
  // ones. Tabs of "keep" are not closed, like by their "beforeunload" listeners.
  async removeTabs({ groups, keep = [] }) {
    const TabsInternalOperation = await import('/common/tabs-internal-operation.js');
    if (keep.length > 0)
      stubAPI('tabs.remove', async (args, { original, restore }) => {
        restore();
        args[0] = [].concat(args[0]).filter(id => !keep.includes(id));
        return original();
      });
    await Promise.all(groups.map(ids => TabsInternalOperation.removeTabs(ids.map(id => Tab.get(id)))));
  },
  // whether TST still treats the tab as going to be closed
  async closingFlags({ tabId }) {
    const TabsStore = await import('/common/tabs-store.js');
    const tab = Tab.get(tabId);
    return {
      state:    tab.$TST.states.has(Constants.kTAB_STATE_TO_BE_REMOVED),
      internal: TabsStore.windows.get(tab.windowId).internalClosingTabs.has(tabId),
    };
  },
  // same as the "reloadTree" shortcut
  async reloadTree({ tabIds }) {
    const Commands = await import('./commands.js');
    Commands.reloadTree(tabIds.map(id => Tab.get(id)));
  },
  // Moves a tab like TST does: the native order is synchronized with delay.
  // "thenUpdate" updates the tab before the synchronization.
  async moveBeforeByTST({ tabId, referenceTabId, thenUpdate }) {
    const TabsMove = await import('./tabs-move.js');
    await TabsMove.moveTabInternallyBefore(Tab.get(tabId), Tab.get(referenceTabId), { broadcast: true });
    if (thenUpdate)
      await browser.tabs.update(tabId, thenUpdate);
  },
  // Moves tabs by TST one after another. "moves" are pairs of a tab and the tab to
  // be placed after it. With "whileSynchronizing" the moves after the first one
  // are done while the first one is synchronized to native tabs.
  // "immediateFrom" is the number of the first move synchronized immediately.
  async movesByTST({ moves, doNotOptimize, immediateFrom = doNotOptimize ? 0 : Infinity, whileSynchronizing }) {
    const TabsMove = await import('./tabs-move.js');
    if (whileSynchronizing)
      stubAPI('tabs.move', async (_args, { original, restore }) => {
        restore();
        await wait(1000);
        return original();
      });
    for (const [index, [tabId, referenceTabId]] of moves.entries()) {
      if (whileSynchronizing && index > 0)
        await wait(600);
      await TabsMove.moveTabInternallyBefore(Tab.get(tabId), Tab.get(referenceTabId), { broadcast: true, doNotOptimize: index >= immediateFrom });
    }
  },

  // Makes all moves by the synchronization fail, and requests another move by
  // TST while the "during"th one is processed.
  async failMovesWithNewMove({ during, tabId, referenceTabId }) {
    mFailedMoveCount = 0;
    stubAPI('tabs.move', async (_args, { original }) => {
      if (!new Error().stack.includes('tabs-move.js'))
        return original();
      if (++mFailedMoveCount == during)
        await commands.moveBeforeByTST({ tabId, referenceTabId });
      throw new Error('failure for a test');
    });
  },
  // TST recreates closed tabs when the sessions API does not know all of them.
  async hideClosedSessions({ except = [], exceptWindowId } = {}) {
    stubAPI('sessions.getRecentlyClosed', async (_args, { original, restore }) => {
      if (!new Error().stack.includes('tree-structure.js'))
        return original();
      restore();
      return (await original()).filter(session => except.includes(session.tab?.url) || session.tab?.windowId == exceptWindowId);
    });
  },

  // Like Firefox skipping moves which cannot be done, without any error.
  async ignoreTabMoves() {
    stubAPI('tabs.move', async () => []);
  },
  async failedMovesCount() {
    return mFailedMoveCount;
  },

  // Moves tabs together by TST.
  async moveTogetherByTST({ tabIds, referenceTabId, after }) {
    const TabsMove = await import('./tabs-move.js');
    const tabs = tabIds.map(id => Tab.get(id));
    const move = after ? TabsMove.moveTabsAfter : TabsMove.moveTabsBefore;
    await move(tabs, Tab.get(referenceTabId), { broadcast: true });
  },
  // tabs TST is still expecting to be notified as moved by itself
  async expectedMoves({ windowId }) {
    const TabsStore = await import('/common/tabs-store.js');
    const win = TabsStore.windows.get(windowId);
    return {
      moving:  Array.from(win.internalMovingTabs.keys()),
      already: Array.from(win.alreadyMovedTabs.keys()),
    };
  },
  // TST opens a tab while the order is not synchronized yet, and a tab is moved
  // again before the synchronization. "firstMove" and "secondMove" are pairs of
  // a tab and the tab to be placed after it.
  async openWhileSynchronizing({ windowId, firstMove, secondMove, insertBeforeId }) {
    const TabsOpen = await import('./tabs-open.js');
    const move = ([tabId, referenceTabId]) => commands.moveBeforeByTST({ tabId, referenceTabId });
    await move(firstMove);
    const opened = TabsOpen.openURIsInTabs(['about:blank?opened'], { windowId, insertBefore: Tab.get(insertBeforeId) })
      .then(() => true, error => String(error));
    await wait(80);
    if (secondMove)
      await move(secondMove);
    return Promise.race([opened, wait(8000).then(() => 'timeout')]);
  },
  // returns "timeout" if the opening is never finished
  async openInTabs({ windowId, uris, insertBeforeId, insertAfterId, timeout = 8000 }) {
    const TabsOpen = await import('./tabs-open.js');
    return Promise.race([
      TabsOpen.openURIsInTabs(uris, { windowId, insertBefore: insertBeforeId && Tab.get(insertBeforeId), insertAfter: insertAfterId && Tab.get(insertAfterId) })
        .then(tabs => ({ ids: tabs.map(tab => tab.id) }), error => ({ error: String(error) })),
      wait(timeout).then(() => ({ timeout: true })),
    ]);
  },
  // like another addon closing a tab just after it is created
  async removeNextCreatedTab() {
    const listener = tab => {
      browser.tabs.onCreated.removeListener(listener);
      browser.tabs.remove(tab.id);
    };
    browser.tabs.onCreated.addListener(listener);
  },
  // TST opens a tab while a tab is created by another one at the same time.
  // "delay" is the time from the request to TST to the other creation.
  async openByTSTAndOthers({ windowId, insertBeforeId, openerTabId, delay }) {
    const TabsOpen = await import('./tabs-open.js');
    const byTST = TabsOpen.openURIsInTabs(['about:blank?tst'], { windowId, insertBefore: Tab.get(insertBeforeId) });
    if (delay >= 0)
      await wait(delay);
    await Promise.all([byTST, browser.tabs.create({ windowId, url: 'about:blank?other', openerTabId, active: false })]);
  },
  // counts of tabs expected to be opened or moved by TST
  async pendingTabs({ windowId }) {
    const TabsStore = await import('/common/tabs-store.js');
    const win = TabsStore.windows.get(windowId);
    return {
      positioned:     win.toBeOpenedTabsWithPositions,
      orphan:         win.toBeOpenedOrphanTabs,
      duplicating:    win.duplicatingTabsCount,
      duplicatingIds: win.duplicatingSourceTabIds.length,
      attached:       win.toBeAttachedTabs.size,
      detached:       win.toBeDetachedTabs.size,
    };
  },
  async environment() {
    await configs.$loaded;
    await openRelay(); // in the initial window, which is never closed by tests
    return {
      constants: Object.fromEntries(Object.entries({ ...Constants, ...TSTAPI })
        .filter(([key, value]) => (/^k[A-Z]/.test(key) && /^(number|string)$/.test(typeof value)) || key == 'kSHORTHAND_URIS')),
      timings: {
        tabBunchesDetectionTimeout:          configs.$default.tabBunchesDetectionTimeout,
        tabBunchesDetectionDelayOnNewWindow: configs.$default.tabBunchesDetectionDelayOnNewWindow,
      },
      origin: window.location.origin,
    };
  },
  // Applies values, and default values to others if "reset" is true.
  async configure({ values, reset }) {
    // Stubs never called by a test must not affect following tests. They are
    // restored in reverse order, because a method can be stubbed twice.
    while (reset && mStubRestorers.length > 0) {
      mStubRestorers.pop()();
    }
    const expected = reset ?
      Object.fromEntries(Object.entries({ ...configs.$default, ...values })
        .filter(([key]) => !NO_RESET_CONFIG_KEYS.has(key))) :
      values;
    const differs = key => JSON.stringify(configs[key]) != JSON.stringify(expected[key]);
    for (const key of Object.keys(expected).filter(differs)) {
      configs[key] = JSON.parse(JSON.stringify(expected[key]));
    }
    // wait until changes are notified and observers react to them
    lastConfigChangeAt = Date.now();
    while (Date.now() - lastConfigChangeAt < 50) {
      await wait(10);
    }
    // Only specified values are checked, because TST itself updates some others.
    const reverted = Object.keys(values).filter(differs);
    if (reverted.length > 0)
      throw new Error(`configs are reverted: ${reverted}`);
  },
  async getConfig({ key }) {
    return configs[key];
  },
  // calls a WebExtensions API like "tabs.create"
  async api({ method, args }) {
    const [namespace, name] = method.split('.');
    const result = await browser[namespace][name](...args);
    return result === undefined ? null :
      method == 'bookmarks.create' ? { id: result.id } :
        method == 'tabs.group' ? result :
          method == 'windows.create' ? { id: result.id } :
            method == 'windows.get' ? { incognito: result.incognito } :
              method == 'tabGroups.get' ? { collapsed: result.collapsed } :
                method == 'tabs.create' || method == 'tabs.get' ? { id: result.id, url: result.url, index: result.index } :
                  method == 'sessions.getRecentlyClosed' ? result.map(({ tab }) => ({ url: tab?.url, sessionId: tab?.sessionId })) :
                    null;
  },
  // calls APIs without delays of communications with the Node process
  async apis({ calls, parallel }) {
    const call = ({ method, args }) => commands.api({ method, args });
    if (parallel)
      return Promise.all(calls.map(call));
    const results = [];
    for (const params of calls) {
      results.push(await call(params));
    }
    return results;
  },
  // opens tabs one by one, with openers specified with ids or names of tabs
  // opened by this command
  async openTabs({ definitions }) {
    const ids = {};
    for (const { name, opener, params } of definitions) {
      if (opener)
        params.openerTabId = typeof opener == 'number' ? opener : ids[opener];
      ids[name] = (await browser.tabs.create(params)).id;
      await settle({ quiet: 50 });
    }
    return ids;
  },
  async tabs({ windowId }) {
    return getTabs(windowId);
  },
  async settle(options) {
    return settle(options);
  },
  async idle(options) {
    return idle(options);
  },
  // applies a tree structure to tabs, some of which are closed after the caller
  // got them, like tabs closed while TST is waiting for something
  async applyTreeStructureWithClosedTabs({ tabIds, structure, closedIds }) {
    const tabs = tabIds.map(id => Tab.get(id));
    await browser.tabs.remove(closedIds);
    while (closedIds.some(id => Tab.get(id))) {
      await wait(25);
    }
    await Tree.applyTreeStructureToTabs(tabs, structure);
  },
  // makes TST forget a tab, and starts to count how many times it is tracked again
  async untrackTab({ tabId }) {
    Tab.untrack(tabId);
    mTrackedCount = 0;
    Tab.onCreating.addListener(tab => {
      if (tab.id == tabId)
        mTrackedCount++;
    });
  },
  async trackedCount() {
    return mTrackedCount;
  },
  // Closes a tab around the first matching call of an API method, like a tab
  // closed by the user while TST is waiting for the method. "firstArg" and
  // "changedKey" choose the call, and "closeNth" chooses a tab from "tabIds"
  // given to the method instead of "closeId". Without both of them, the tab given
  // to the method is closed. "closeResult" closes the tab returned by the method.
  async closeTabOnAPICall({ method, closeId, closeNth, after, firstArg, changedKey, closeResult }) {
    stubAPI(method, async (args, { original, restore }) => {
      if ((firstArg !== undefined && args[0] !== firstArg) ||
          (changedKey && !(changedKey in (args[1] || {}))))
        return original();
      restore();
      if (closeResult) {
        const result = await original();
        await closeTab(result.id);
        return result;
      }
      const tabId = closeId || (closeNth === undefined ? args[0] : args[0].tabIds[closeNth]);
      if (!after) {
        await closeTab(tabId);
        return original();
      }
      const result = await original();
      await closeTab(tabId);
      return result;
    });
  },
  // Makes calls of an API method for a tab fail, like ones for a tab which
  // Firefox cannot operate. An array can be given to "firstArg" to make calls
  // for multiple tabs fail, and the first call fails without it. "message" is
  // for errors other than the one for lost tabs. Only calls with "secondArg" as
  // the second argument, or ones from the file "calledFrom", fail if they are
  // given.
  // "urlIncludes" is for methods receiving an object with "url" as the first
  // argument.
  async failAPICall({ method, firstArg, secondArg, urlIncludes, calledFrom, message, times = 1 }) {
    const remaining = new Set([].concat(firstArg));
    stubAPI(method, async (args, { original, restore }) => {
      if ((secondArg !== undefined && args[1] !== secondArg) ||
          (calledFrom && !new Error().stack.includes(calledFrom)) ||
          (urlIncludes && !args[0]?.url?.includes(urlIncludes)) ||
          (firstArg !== undefined && !remaining.delete(args[0])))
        return original();
      if (firstArg === undefined ? --times <= 0 : remaining.size == 0)
        restore();
      throw new Error(message || `Invalid tab ID: ${args[0]}`);
    });
  },
  // Reproduces moments in which the group and its members are inconsistent,
  // between a drop and its processing. "untracked": the group is already
  // forgotten but tabs still have its ID. "emptied": all members are closed but
  // the group is still tracked.
  async breakGroupOnDragDrop({ groupId, state }) {
    mDragDropErrors = [];
    interruptDragDrop(async waitForTabs => {
      await waitForTabs();
      const tabIds = (await browser.tabs.query({ groupId })).map(tab => tab.id);
      if (state == 'untracked') {
        await browser.tabs.ungroup(tabIds);
        while (TabGroup.get(groupId)) {
          await wait(25);
        }
        for (const id of tabIds) {
          Tab.get(id).$TST.raw.groupId = groupId;
        }
        return;
      }
      const untrack = TabGroup.untrack;
      TabGroup.untrack = () => {};
      await browser.tabs.remove(tabIds);
      while (tabIds.some(id => Tab.get(id))) {
        await wait(25);
      }
      setTimeout(() => {
        TabGroup.untrack = untrack;
        untrack.call(TabGroup, groupId);
      }, 500);
    });
  },
  // Ungroups or closes members of a group after a drop, before it is processed,
  // or on the first call of the API "during" while it is processed. Errors
  // raised after that are recorded for dragDropErrors().
  async removeGroupOnDragDrop({ groupId, close, during }) {
    mDragDropErrors = [];
    const remove = async () => {
      const tabIds = (await browser.tabs.query({ groupId })).map(tab => tab.id);
      await (close ? browser.tabs.remove(tabIds) : browser.tabs.ungroup(tabIds));
      while (TabGroup.get(groupId)) {
        await wait(25);
      }
    };
    if (during) {
      stubAPI(during, async (args, { original, restore }) => {
        restore();
        await remove();
        return original();
      });
      return;
    }
    interruptDragDrop(async waitForTabs => {
      await remove();
      return waitForTabs();
    });
  },
  // Closes a tab after a drop, before it is processed.
  async closeTabBeforeDrop({ tabId }) {
    interruptDragDrop(async waitForTabs => {
      await waitForTabs();
      await closeTab(tabId);
    });
  },
  // counts of tabs expected to be created by TST, see onNewTabTracked()
  async openCounters({ windowId }) {
    const TabsStore = await import('/common/tabs-store.js');
    const win = TabsStore.windows.get(windowId);
    return [
      win.bypassTabControlCount,
      win.toBeOpenedNewTabCommandTab,
      win.toBeOpenedTabsWithPositions,
      win.toBeOpenedTabsWithCookieStoreId,
      win.toBeOpenedOrphanTabs,
    ];
  },
  async newTabAs({ baseTabId, as, cookieStoreId }) {
    const Commands = await import('./commands.js');
    await Commands.openNewTabAs({ baseTab: Tab.get(baseTabId), as, cookieStoreId });
    await wait(1000);
  },
  async groupByTST({ tabIds }) {
    const TabsGroup = await import('./tabs-group.js');
    return TabsGroup.groupTabs(tabIds.map(id => Tab.get(id)), { broadcast: true })
      .then(tab => ({ id: tab?.id }), error => ({ error: String(error) }));
  },
  async openAllBookmarks({ urls }) {
    const Commands = await import('./commands.js');
    const folder = await browser.bookmarks.create({ title: 'open failure test' });
    for (const [index, url] of urls.entries()) {
      await browser.bookmarks.create({ parentId: folder.id, title: `${index == 0 ? '' : '> '}${index}`, url });
    }
    await Commands.openAllBookmarksWithStructure(folder.id, { discarded: false, grouped: false });
    await wait(3000);
    await browser.bookmarks.removeTree(folder.id);
  },
  // Gives information of tabs to the tracking of new tabs with delay, so it is
  // already outdated if TST changes tabs while waiting.
  async delayInformationOfNewTabs() {
    stubAPI('tabs.get', async (_args, { original }) => {
      const delayed = new Error().stack.includes('api-tabs-listener.js');
      const tab = await original();
      if (delayed)
        await wait(500);
      return tab;
    });
  },
  // to make TST recreate closed tabs by itself
  async hideRecentlyClosed() {
    stubAPI('sessions.getRecentlyClosed', async (_args, { restore }) => {
      restore();
      return [];
    });
  },
  // records messages printed to the error console by the background page
  async recordConsoleErrors() {
    mStopRecordingErrors?.();
    mConsoleErrors = [];
    mUnhandledErrors.length = 0;
    const original = console.error;
    console.error = (...args) => {
      mConsoleErrors.push(args.map(String).join(' '));
      original.apply(console, args);
    };
    mStopRecordingErrors = () => { console.error = original; };
  },
  async consoleErrors() {
    return mConsoleErrors;
  },
  async unhandledErrors() {
    return mUnhandledErrors;
  },
  // Notifies a change of the tree to the sidebar with a tab already closed, and
  // another change just after that.
  async attachAfterChangeWithClosedTab({ parentId, childIds, newChildId }) {
    const SidebarConnection = await import('/common/sidebar-connection.js');
    const { windowId } = Tab.get(parentId);
    const closedTab = await browser.tabs.create({ windowId, active: false });
    await browser.tabs.remove(closedTab.id);
    await wait(500);
    SidebarConnection.sendMessage({
      type:     Constants.kCOMMAND_APPLY_TREE_TRANSACTION,
      windowId,
      // a tab unknown to the sidebar
      tabIds:   [parentId, closedTab.id + 100000],
      children: { [parentId]: childIds },
      detached: [],
    });
    await Tree.attachTabTo(Tab.get(newChildId), Tab.get(parentId), { broadcast: true });
  },
  // levels of tabs in the sidebar by their ids, or null if they are not rendered yet
  async sidebarLevels({ windowId }) {
    const elements = sidebarViewOf(windowId)?.document.querySelectorAll('tab-item[id^="tab-"]');
    return elements?.length > 0 ?
      Object.fromEntries(Array.from(elements, element =>
        [element.getAttribute('id').split('-').pop(), Number(element.getAttribute(Constants.kLEVEL)) || 0])) :
      null;
  },
  // IDs of tabs in the order of the sidebar page
  async sidebarOrder({ windowId }) {
    return Array.from(sidebarViewOf(windowId).document.querySelectorAll('tab-item[id^="tab-"]'),
                      element => Number(element.getAttribute('id').split('-').pop()));
  },
  async dragDropErrors() {
    return mDragDropErrors;
  },
  // Closes a tab while TST restores others of the closed set. With "restored by
  // the user", it is the one already restored, when TST starts to restore
  // others. Otherwise it is the first one restored by TST, before the second one
  // is restored. Errors raised after that are recorded for dragDropErrors().
  async closeWhileRestoring({ closed }) {
    mDragDropErrors = [];
    mClosedWhileRestoring = null;
    let count = 0;
    // Restored tabs don't have their URLs for a while, so they are identified
    // by sessions to be restored.
    const names = new Map((await browser.sessions.getRecentlyClosed()).map(({ tab }) => [tab?.sessionId, tab?.url.split('?')[1]]));
    const [lastClosedSessionId] = names.keys();
    let restoredByUser;
    const close = async (tabId, sessionId) => {
      mClosedWhileRestoring = names.get(sessionId);
      await closeTab(tabId);
    };
    stubAPI('sessions.restore', async (args, { original, restore }) => {
      if (!args.length) { // restored by the test
        restoredByUser = original();
        return restoredByUser;
      }
      if (count++ == 0) {
        if (closed == 'restored by the user') {
          await close((await restoredByUser).tab.id, lastClosedSessionId);
          return original();
        }
        if (closed == 'restored by TST, while its unique id is read') {
          stubAPI('sessions.getTabValue', async ([tabId, key], { original, restore }) => {
            if (key != Constants.kPERSISTENT_ID)
              return original();
            restore();
            await wait(500); // for TST to start waiting for the id
            await close(tabId, args[0]);
            return original();
          });
          return original();
        }
        const result = await original();
        if (closed == 'restored by TST, at once') // before TST reads its unique id
          await close(result.tab.id, args[0]);
        else
          setTimeout(() => close(result.tab.id, args[0]), 500);
        return result;
      }
      // Unique ids of other tabs must not be read before the one to be closed.
      if (closed != 'restored by TST, while its unique id is read')
        restore();
      await wait(2000);
      return original();
    });
  },
  async closedWhileRestoring() {
    return mClosedWhileRestoring;
  },
  // Tracks a tab forgotten by untrackTab again as a tab of its old window,
  // while TST is processing the tab moved to another window.
  async retrackTabOnAttached({ tabId }) {
    const oldTab = await browser.tabs.get(tabId);
    stubAPI('windows.get', async (args, { original, restore }) => {
      restore();
      const result = await original();
      Tab.track(oldTab);
      return result;
    });
  },
  // makes a tab unavailable at the first time of processing of its movement
  // across windows, like a popup window not exposed to the API yet
  async hideTabOnAttached({ tabId }) {
    mHidden = false;
    stubAPI('tabs.get', async (args, { original, restore }) => {
      if (args[0] !== tabId ||
          !new Error().stack.includes('onAttachedInternal'))
        return original();
      mHidden = true;
      restore();
      stubAPI('windows.get', async (_args, { restore }) => {
        restore();
        throw new Error('hidden window for a test');
      });
      throw new Error(`Invalid tab ID: ${tabId}`);
    });
  },
  async isTabHidden() {
    return mHidden;
  },
  // moves tabs while the reference tab is closed already
  async moveTabsWithClosedReference({ tabIds, windowId, insertBeforeId, insertAfterId }) {
    const [insertBefore, insertAfter] = [insertBeforeId, insertAfterId].map(id => id && Tab.get(id));
    await closeTab(insertBeforeId);
    const moved = await Tree.moveTabs(tabIds.map(id => Tab.get(id)), {
      destinationWindowId: windowId,
      insertBefore,
      insertAfter,
      broadcast:           true,
    });
    return moved.map(tab => tab.id);
  },
  // Moves or duplicates tabs to a window, or to a new window without "windowId".
  async moveTabs({ tabIds, windowId, duplicate }) {
    const tabs = tabIds.map(id => Tab.get(id));
    try {
      const moved = windowId ?
        await Tree.moveTabs(tabs, {
          destinationWindowId: windowId,
          duplicate,
          broadcast:           true,
        }) :
        await Tree.openNewWindowFromTabs(tabs, { duplicate, broadcast: true });
      return { ids: moved.map(tab => tab.id) };
    }
    catch(error) {
      return { error: error.message };
    }
  },
  // states TST keeps about tabs expected to be opened or moved by itself
  async pendingTabs({ windowId }) {
    const TabsStore = await import('/common/tabs-store.js');
    const win = TabsStore.windows.get(windowId);
    return {
      positioned:     win.toBeOpenedTabsWithPositions,
      orphan:         win.toBeOpenedOrphanTabs,
      duplicating:    win.duplicatingTabsCount,
      duplicatingIds: win.duplicatingSourceTabIds.length,
      attached:       win.toBeAttachedTabs.size,
      detached:       win.toBeDetachedTabs.size,
    };
  },
  // records arguments of calls of an API method
  async recordAPICalls({ method }) {
    mStopRecording?.();
    mRecordedCalls = [];
    mStopRecording = stubAPI(method, (args, { original }) => {
      mRecordedCalls.push(args);
      return original();
    });
  },
  async recordedAPICalls() {
    return mRecordedCalls;
  },
  // the order of tabs tracked by TST, which must be same to the real one
  async internalOrder({ windowId }) {
    const TabsStore = await import('/common/tabs-store.js');
    return Array.from(TabsStore.windows.get(windowId).order);
  },
  // tabs TST is still treating as being moved by itself
  async internalMovingTabs() {
    const TabsStore = await import('/common/tabs-store.js');
    return Array.from(TabsStore.windows.values()).flatMap(win => [
      ...win.internallyMovingTabsForUpdatedNativeTabGroups,
      ...win.internalMovingTabs.keys(),
    ]);
  },
  // inspects an element in a sidebar page, and dispatches events to it
  async sidebarDom({ windowId, selector, shadow, events }) {
    const view = sidebarViewOf(windowId);
    if (!view)
      throw new Error('no sidebar page');
    return inspectElement(view, { selector, shadow, events });
  },
  // Destroys an in-content panel while it is still being shown, and returns
  // errors raised after that.
  async destroyPanelWhileShowing({ params }) {
    const { default: TabPreviewPanel } = await import('/resources/module/TabPreviewPanel.js');
    const errors = [];
    const onError = event => errors.push(event.message);
    window.addEventListener('error', onError);
    const root = document.body.appendChild(document.createElement('div'));
    try {
      const panel = new TabPreviewPanel(root);
      const shown = panel.handleMessage({
        type:      `treestyletab:${panel.type}:show`,
        targetId:  1,
        timestamp: Date.now(),
        ...params,
        ...(params.delay ? { waitInitialShowUntil: Date.now() + params.delay } : {}),
      }).catch(error => errors.push(error.message));
      if (!params.delay)
        await shown;
      panel.destroy();
      await shown;
      await wait(1000);
      return errors;
    }
    finally {
      window.removeEventListener('error', onError);
      root.remove();
    }
  },
  // Starts dragging of an element in the sidebar with a synthesized event,
  // because drag sessions cannot be started by emulated mouse operations.
  // Returns data set to the drag session.
  async sidebarDrag({ windowId, selector, shadow, init }) {
    const view = sidebarViewOf(windowId);
    return dragElement(view, { selector, shadow, init });
  },
  // "dragFrom" starts a drag session at first and drops its data: the data can be
  // too large to be passed to the Node process and back via storage.sync.
  async sidebarDragAndDrop({ windowId, dragFrom, fromOtherProfile, ...params }) {
    if (dragFrom)
      params.data = await commands.sidebarDrag(dragFrom);
    // like a drag session started in a sidebar of another profile
    if (fromOtherProfile)
      params.data = Object.fromEntries(Object.entries(params.data)
        .map(([type, value]) => [type, value.replace(/"instanceId":("[^"]*"|[^,}]+)/g, '"instanceId":"other"')]));
    const view = sidebarViewOf(windowId);
    return dragAndDrop(view, params);
  },
  // reloads a sidebar page opened in a window
  async reloadSidebarPage({ windowId }) {
    const view = browser.extension.getViews().find(view =>
      view.location.pathname.startsWith('/sidebar/') &&
      new URLSearchParams(view.location.search).get('windowId') == windowId);
    if (!view)
      throw new Error('no sidebar page');
    setTimeout(() => view.location.reload(), 0);
  },
  // Applies a new favicon to a tab as if it was notified by Firefox.
  async setFavIconUrl({ tabId, favIconUrl }) {
    const tab = Tab.get(tabId);
    tab.favIconUrl = favIconUrl;
    TabsUpdate.updateTab(tab, { favIconUrl });
  },
  async reload() {
    setTimeout(() => browser.runtime.reload(), 500);
  },
  // sends a message to TST from another page
  async sendMessage({ message, sanitizedTab, wait: shouldWait = true }) {
    if (sanitizedTab)
      message.tab = Tab.get(sanitizedTab).$TST.sanitized;
    const sent = browser.runtime.sendMessage({ type: 'test:relay', message });
    if (!shouldWait) {
      sent.catch(console.error);
      return null;
    }
    return (await sent) ?? null;
  },
};
