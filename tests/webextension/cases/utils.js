/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
'use strict';

import {
  wait as commonWait,
  configs
} from '/common/common.js';
import { is /*, ok, ng*/ } from './assert.js';

import * as Constants from '/common/constants.js';
//import * as Tree from '/background/tree.js';
import { Tab } from '/common/TreeItem.js';

export async function prepareTabsInWindow(definition, windowId, expectedStructure) {
  let tabs = await createTabs(definition, { windowId });
  tabs = await refreshTabs(tabs);
  const actualTabs = new Set();
  const expected = expectedStructure.map(line => {
    return line.replace(/\b[a-z]+\b/gi, matched => {
      const tab = tabs[matched];
      if (!actualTabs.has(tab))
        actualTabs.add(tab);
      return tab.id;
    });
  });
  is(expected,
     treeStructure(Array.from(actualTabs)),
     'tabs must be initialized with specified structure');
  return tabs;
}

async function createTab(params = {}) {
  return browser.tabs.create(params);
}

export async function createTabs(definitions, commonParams = {}) {
  const oldAutoGroupNewTabs = configs.autoGroupNewTabs;
  if (oldAutoGroupNewTabs)
    await setConfigs({ autoGroupNewTabs: false });

  let tabs;
  let toBeActiveTabId;
  let treeChanged = false;
  await waitUntilAllTabChangesFinished(async () => {
    if (Array.isArray(definitions)) {
      tabs = Promise.all(definitions.map(async (definition, index) => {
        if (!definition.url)
          definition.url = `about:blank?${index}`;
        const params = { ...commonParams, ...definition };
        if (params.openerTabId)
          treeChanged = true;
        const tab = await createTab({
          ...params,
          active: false // prepare all tabs in background, otherwise they may be misordered!
        });
        if (definition.active)
          toBeActiveTabId = tab.id;
        return tab;
      }));
    }

    if (typeof definitions == 'object') {
      tabs = {};
      for (const name of Object.keys(definitions)) {
        const definition = definitions[name];
        if (definition.openerTabId in tabs)
          definition.openerTabId = tabs[definition.openerTabId].id;
        if (!definition.url)
          definition.url = `about:blank?${name}`;
        const params = { ...commonParams, ...definition };
        if (params.openerTabId)
          treeChanged = true;
        tabs[name] = await createTab({
          ...params,
          active: false // prepare all tabs in background, otherwise they may be misordered!
        });
        await settle({ quiet: 50 });
        if (definition.active)
          toBeActiveTabId = tabs[name].id;
      }
    }

    if (!tabs)
      throw new Error('Invalid tab definitions: ', definitions);
  }, {
    open: Array.isArray(definitions) ? definitions.length : typeof definitions == 'object' ? Object.keys(definitions).length : 0,
  })

  if (toBeActiveTabId)
    await browser.tabs.update(toBeActiveTabId, { active: true });

  if (treeChanged) // wait until tree information is applied
    await settle();

  if (oldAutoGroupNewTabs)
    await setConfigs({ autoGroupNewTabs: oldAutoGroupNewTabs });

  return tabs;
}

export async function refreshTabs(tabs) {
  if (Array.isArray(tabs)) {
    tabs = await browser.runtime.sendMessage({
      type:   Constants.kCOMMAND_PULL_TABS,
      tabIds: tabs.map(tab => tab.id)
    });
    return tabs.map(tab => Tab.import(tab));
  }

  if (typeof tabs == 'object') {
    const refreshedTabsArray = await browser.runtime.sendMessage({
      type:   Constants.kCOMMAND_PULL_TABS,
      tabIds: Object.values(tabs).map(tab => tab.id)
    });
    const refreshedTabs = {};
    const idToName = {};
    for (const name of Object.keys(tabs)) {
      idToName[tabs[name].id] = name;
    }
    for (const tab of refreshedTabsArray) {
      if (!tab)
        continue;
      refreshedTabs[idToName[tab.id]] = Tab.import(tab);
    }
    console.log('refreshedTabs: ', Object.entries(refreshedTabs).map(([name, tab]) => `${name}(${tab.id})`));
    return refreshedTabs;
  }

  throw new Error('Invalid tab collection: ', tabs);
}

export function treeStructure(tabs) {
  const tabsById = {};
  for (const tab of tabs) {
    if (!tab)
      continue;
    tabsById[tab.id] = tab;
  }
  const outputNestedRelation = (tab) => {
    if (!tab)
      return '?';
    if (tab.openerTabId &&
        tab.openerTabId != browser.tabs.TAB_ID_NONE &&
        tab.openerTabId != Constants.kPARENT_ID_CLEARED_BY_TST)
      return `${outputNestedRelation(tabsById[tab.openerTabId])} => ${tab.id}`;
    else if (tab.$TST && tab.$TST.parentId && tab.$TST.parentId != tab.id)
      return `${outputNestedRelation(tabsById[tab.$TST.parentId])} => ${tab.id}`;
    return `${tab.id}`;
  };
  return tabs.slice(0).sort((a, b) => a.index - b.index).map(outputNestedRelation);
}

export async function setConfigs(values) {
  const uniqueValue = Date.now() + ':' + parseInt(Math.random() * 65000);
  // wait until updated configs are delivered to other namespaces
  return new Promise((resolve, _reject) => {
    const onMessage = (message, _sender) => {
      if (!message ||
          !message.type ||
          message.type != Constants.kCOMMAND_NOTIFY_TEST_KEY_CHANGED ||
          message.value != uniqueValue)
        return;
      browser.runtime.onMessage.removeListener(onMessage);
      resolve();
    };
    browser.runtime.onMessage.addListener(onMessage);

    for (const key of Object.keys(values)) {
      configs[key] = values[key];
    }
    configs.testKey = uniqueValue;
  });
}

export async function doAndGetNewTabs(task, queryToFindTabs) {
  if (!queryToFindTabs || Object.keys(queryToFindTabs).length == 0)
    throw new Error(`doAndGetNewTabs requires valid query to find tabs. given query: ${JSON.stringify(queryToFindTabs)}`);
  await settle({ quiet: 150 }); // wait until currently opened tabs are completely tracked
  const oldAllTabIds = new Set((await browser.tabs.query(queryToFindTabs)).map(tab => tab.id));
  await task();
  await settle({ quiet: 150 }); // wait until new tabs are tracked
  const allTabs = await browser.tabs.query(queryToFindTabs);
  const newTabs = allTabs.filter(tab => !oldAllTabIds.has(tab.id));
  return refreshTabs(newTabs);
}

export async function callAPI(message) {
  return browser.runtime.sendMessage({
    ...message,
    type: `treestyletab:api:${message.type}`
  });
}

let mLastEventAt = 0;

// Waits until expected tab events are notified (if specified), and the state
// of tabs becomes stable.
export async function waitUntilAllTabChangesFinished(operation, { open, close, move, timeout } = {}) {
  open ||= 0;
  close ||= 0;
  move ||= 0;
  timeout ||= 3000;

  let opened = 0;
  let closed = 0;
  let moved = 0;
  const onOpened = () => opened++;
  const onClosed = () => closed++;
  const onMoved = () => moved++;
  browser.tabs.onCreated.addListener(onOpened);
  browser.tabs.onRemoved.addListener(onClosed);
  browser.tabs.onMoved.addListener(onMoved);

  try {
    const startAt = Date.now();
    const returnValue = await Promise.race([
      Promise.resolve(typeof operation == 'function' ? operation() : undefined),
      wait(timeout),
    ]);
    const satisfied = () => opened >= open && closed >= close && moved >= move;
    // Give up earlier if nothing happens, even if expected events are not enough.
    while (!satisfied() &&
           Date.now() - startAt < timeout &&
           Date.now() - Math.max(startAt, mLastEventAt) < 1000) {
      await wait(25);
    }
    await settle();
    return returnValue;
  }
  finally {
    browser.tabs.onCreated.removeListener(onOpened);
    browser.tabs.onRemoved.removeListener(onClosed);
    browser.tabs.onMoved.removeListener(onMoved);
  }
}

const onAnyEvent = () => { mLastEventAt = Date.now(); };
for (const event of ['onCreated', 'onRemoved', 'onMoved', 'onUpdated', 'onActivated', 'onAttached', 'onDetached']) {
  browser.tabs[event].addListener(onAnyEvent);
}

async function snapshot() {
  const tabs = await browser.tabs.query({});
  const trackedTabs = await browser.runtime.sendMessage({
    type:   Constants.kCOMMAND_PULL_TABS,
    tabIds: tabs.map(tab => tab.id)
  });
  return JSON.stringify([
    tabs.map(({ id, windowId, index, active, hidden, discarded, pinned, openerTabId, status }) =>
      [id, windowId, index, active, hidden, discarded, pinned, openerTabId, status]),
    trackedTabs.map(tab => tab?.$TST),
  ]);
}

// Waits until there is no change of tabs and the tree in the "quiet" period.
export async function settle({ quiet = 300, timeout = 5000 } = {}) {
  const startAt = Date.now();
  let lastState;
  let changedAt = startAt;
  while (Date.now() - startAt < timeout) {
    const state = await snapshot().catch(_error => null);
    if (state !== lastState) {
      lastState = state;
      changedAt = Date.now();
    }
    if (Date.now() - Math.max(changedAt, mLastEventAt) >= quiet)
      return;
    await wait(25);
  }
  console.log('settle: timeout');
}

// Repeats "getter" until its result satisfies "condition", and returns the last
// result. Assertions should be done by the caller.
export async function waitFor(getter, condition, { timeout = 3000 } = {}) {
  const startAt = Date.now();
  while (true) {
    const result = await getter();
    if (condition(result) || Date.now() - startAt >= timeout)
      return result;
    await wait(25);
  }
}

export async function wait(timeout) {
  return commonWait(timeout);
}
