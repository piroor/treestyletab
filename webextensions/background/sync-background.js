/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
'use strict';

import {
  configs,
  notify,
  wait,
} from '/common/common.js';
import * as Constants from '/common/constants.js';
import * as ContextualIdentities from '/common/contextual-identities.js';
import * as Sync from '/common/sync.js';
import * as TabsStore from '/common/tabs-store.js';

import { Tab } from '/common/TreeItem.js';

import * as Tree from './tree.js';

// Received tabs must not be opened in private windows or popup windows.
function canOpenReceivedTabs(win) {
  return win?.type == 'normal' && !win.incognito;
}

async function getWindowToOpenReceivedTabs() {
  let target = await browser.windows.getLastFocused().catch(_error => null);
  if (!canOpenReceivedTabs(target))
    target = (await browser.windows.getAll()).find(canOpenReceivedTabs);

  let initialTabIds = [];
  if (!target) {
    target = await browser.windows.create();
    initialTabIds = target.tabs.map(tab => tab.id);
  }

  for (let i = 0; i < 50 && !TabsStore.windows.get(target.id); i++) {
    await wait(100); // wait until the new window is tracked
  }
  return { win: TabsStore.windows.get(target.id), initialTabIds };
}

// The listener must return true if the message is processed, otherwise
// the message is kept in the queue to be retried later.
Sync.onMessage.addListener(async message => {
  const data = message.data;
  if (data.type != Constants.kSYNC_DATA_TYPE_TABS ||
      !Array.isArray(data.tabs) ||
      data.tabs.length == 0)
    return true; // nothing can be done for this message even if it is retried

  const multiple = data.tabs.length > 1 ? '_multiple' : '';
  notify({
    title: browser.i18n.getMessage(
      `receiveTabs_notification_title${multiple}`,
      [Sync.getDeviceName(message.from)]
    ),
    message: browser.i18n.getMessage(
      `receiveTabs_notification_message${multiple}`,
      data.tabs.length > 1 ?
        [data.tabs[0].url, data.tabs.length, data.tabs.length - 1] :
        [data.tabs[0].url]
    ),
    timeout: configs.syncReceivedTabsNotificationTimeout
  });

  const { win, initialTabIds } = await getWindowToOpenReceivedTabs();
  if (!win)
    return false;
  const initialIndex = win.tabs.size;
  win.toBeOpenedOrphanTabs += data.tabs.length;
  let index = 0;
  const tabs = [];
  for (const tab of data.tabs) {
    const createParams = {
      windowId: win.id,
      url:      tab.url,
      index:    initialIndex + index,
      active:   index == 0
    };
    const cookieStoreId = tab.containerName && ContextualIdentities.findIdByName(tab.containerName);
    if (cookieStoreId)
      createParams.cookieStoreId = cookieStoreId;
    let openedTab;
    try {
      openedTab = await browser.tabs.create(createParams);
    }
    catch(error) {
      console.error(error);
    }
    try {
      if (!openedTab)
        openedTab = await browser.tabs.create({
          ...createParams,
          url: `about:blank?${tab.url}`
        });
    }
    catch(error) {
      console.error(error);
    }
    if (!openedTab) {
      win.toBeOpenedOrphanTabs--;
      continue;
    }
    tabs.push(openedTab);
    index++;
  }

  if (tabs.length == 0)
    return false;

  if (initialTabIds.length > 0) // remove the blank tab of the newly opened window
    browser.tabs.remove(initialTabIds).catch(console.error);

  // Retrying a partially processed message will open duplicated tabs, so
  // we treat it as processed even if some operations are failed from here.
  if (tabs.length != data.tabs.length)
    return true;

  if (!Array.isArray(data.structure))
    return true;

  try {
    await wait(100); // wait for all tabs are tracked
    await Tree.applyTreeStructureToTabs(tabs.map(tab => Tab.get(tab.id)), data.structure, {
      broadcast: true
    });
  }
  catch(error) {
    console.log(error);
  }
  return true;
});
