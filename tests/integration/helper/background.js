/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Registers a sub panel and a context menu item to TST.
'use strict';

const TST_ID = 'treestyletab@piro.sakura.ne.jp';

async function register() {
  await browser.runtime.sendMessage(TST_ID, {
    type:     'register-self',
    name:     'integration test',
    subPanel: { title: 'integration test', url: browser.runtime.getURL('panel.html') },
  });
  await browser.runtime.sendMessage(TST_ID, {
    type:   'contextMenu-create',
    params: { id: 'integration-item', title: 'item of the sub panel', contexts: ['tab'], viewTypes: ['sidebar'] },
  });
}

browser.runtime.onMessageExternal.addListener((message, sender) => {
  if (sender.id == TST_ID && message.type == 'ready')
    register();
});

// the sub panel cannot get information of the window by itself
browser.runtime.onMessage.addListener(message => {
  if (message.type != 'get-context')
    return;
  return browser.tabs.query({ currentWindow: true, active: true })
    .then(([tab]) => ({ windowId: tab.windowId, tabId: tab.id }));
});

register().catch(console.error);
