// Registers a sub panel and a context menu item to TST, and logs notifications.
'use strict';

const TST_ID = 'treestyletab@piro.sakura.ne.jp';

async function register() {
  await browser.runtime.sendMessage(TST_ID, {
    type:           'register-self',
    name:           'manual test',
    listeningTypes: ['contextMenu-shown'],
    subPanel:       { title: 'manual test', url: browser.runtime.getURL('panel.html') },
  });
  await browser.runtime.sendMessage(TST_ID, {
    type:   'contextMenu-create',
    params: { id: 'manual-item', title: 'item of the sub panel', contexts: ['tab'], viewTypes: ['sidebar'] },
  });
}

browser.runtime.onMessageExternal.addListener((message, sender) => {
  if (sender.id != TST_ID)
    return;
  if (message.type == 'ready') {
    register();
    return;
  }
  console.log(message.type, message);
});

// the sub panel cannot get information of the window by itself
browser.runtime.onMessage.addListener(message => {
  if (message.type != 'get-context')
    return;
  return browser.tabs.query({ currentWindow: true, active: true })
    .then(([tab]) => ({ windowId: tab.windowId, tabId: tab.id }));
});

register().catch(console.error);
