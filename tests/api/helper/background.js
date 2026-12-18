/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Test only addon, which works as another addon using APIs of TST. Commands are
// given via storage.sync, written by Marionette.
'use strict';

const TST_ID = 'treestyletab@piro.sakura.ne.jp';

let mNotifications = [];
let mReplies = {}; // message type => response for TST
let mPending = {}; // name => state of a request which is not responded yet

browser.runtime.onMessageExternal.addListener((message, sender) => {
  if (sender.id != TST_ID)
    return;
  mNotifications.push(message);
  const type = message.messages ? 'bulk' : message.type;
  if (type in mReplies)
    return Promise.resolve(mReplies[type]);
});

const send = message => browser.runtime.sendMessage(TST_ID, message).then(
  value => ({ value: value === undefined ? null : value, undefined: value === undefined }),
  error => ({ error: error.message })
);

// state of the sub panel, see panel.js
let mPanelLoadedCount = 0;
browser.runtime.onMessage.addListener(message => {
  if (message?.type == 'panel-loaded')
    mPanelLoadedCount++;
});

let mPage = null;
browser.runtime.onConnect.addListener(port => {
  mPage?.(port);
});

const commands = {
  panelURL() {
    return browser.runtime.getURL('panel.html');
  },
  panel() {
    return { loadedCount: mPanelLoadedCount };
  },
  send({ message }) {
    return send(message);
  },
  // sends a message without waiting the response
  sendDetached({ message, name }) {
    mPending[name] = { done: false };
    send(message).then(result => mPending[name] = { done: true, ...result });
  },
  pending({ name }) {
    return mPending[name];
  },
  // sends messages via runtime.connect()
  async post({ messages }) {
    const port = browser.runtime.connect(TST_ID, { name: 'test' });
    for (const message of messages) {
      port.postMessage(message);
    }
    commands.port = port; // keep the connection, TST unregisters the addon on disconnection
  },
  disconnect() {
    commands.port?.disconnect();
    commands.port = null;
  },
  // opens a page of this addon in a tab, and sends a message from it
  async sendFromTab({ windowId, message }) {
    const connected = new Promise(resolve => mPage = resolve);
    const tab = await browser.tabs.create({ windowId, url: browser.runtime.getURL('page.html'), active: false });
    const port = await connected;
    const result = await new Promise(resolve => {
      port.onMessage.addListener(resolve);
      port.postMessage(message);
    });
    return { tabId: tab.id, ...result };
  },
  reply({ replies }) {
    Object.assign(mReplies, replies);
  },
  notifications({ clear }) {
    const notifications = mNotifications;
    if (clear)
      mNotifications = [];
    return notifications;
  },
  async reset() {
    commands.disconnect();
    mPanelLoadedCount = 0;
    mReplies = {};
    mPending = {};
    for (const type of ['unblock-grouping', 'scroll-unlock', 'contextMenu-remove-all', 'clear-all-extra-contents']) {
      await send({ type });
    }
    mNotifications = [];
  },
};

browser.storage.onChanged.addListener(async (changes, areaName) => {
  const request = areaName == 'sync' && changes.testcmd?.newValue;
  if (!request)
    return;
  let value, error;
  try {
    value = await commands[request.command](request.args || {});
  }
  catch(e) {
    error = `${e}\n${e.stack}`;
  }
  // an item of storage.sync must be smaller than 8KB, so large results are split
  const json = JSON.stringify({ value: value ?? null, error: error ?? null });
  const parts = Math.ceil(json.length / 3000);
  const items = {};
  for (let i = 0; i < parts; i++) {
    items[`testresult:${i}`] = json.slice(i * 3000, (i + 1) * 3000);
  }
  await browser.storage.sync.set(items);
  await browser.storage.sync.set({ testresult: { id: request.id, parts } });
});
