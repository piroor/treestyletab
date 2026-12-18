/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Test only module, injected into a copy of the addon by addon.js.
// Commands are given via storage.sync, written by Marionette.
import { configs } from '/common/common.js';
import * as Sync from '/common/sync.js';
import { Tab } from '/common/TreeItem.js';
import * as Tree from './tree.js';
import * as Migration from './migration.js';
import { commands as treeCommands } from './test-tree-hook.js';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

const TEST_TABS_PATTERN = 'http://sync-test.invalid/*';

const startedAt = Date.now();
let loadedAfter = null;
configs.$loaded.then(() => loadedAfter = Date.now() - startedAt);

const short = url => url.split('?')[0];

const commands = {
  ...treeCommands,
  async info() {
    await configs.$loaded;
    return { device: configs.syncDeviceInfo, devices: configs.syncDevices, flag: configs.obsoleteSendTabsDataRemoved };
  },
  // reverts states changed by tests of sync features
  async resetSync({ name }) {
    await configs.$loaded;
    for (const key of ['syncEnabled', 'syncUnsendableUrlPattern', 'syncSentTabsNotificationTimeout', 'syncReceivedMessages', 'baseIndent']) {
      configs.$reset(key);
    }
    configs.syncDeviceInfo = JSON.parse(JSON.stringify({ ...configs.syncDeviceInfo, name }));
    await commands.closeTabs();
    for (const identity of await browser.contextualIdentities.query({})) {
      if (['alpha', 'beta', 'only-a'].includes(identity.name))
        await browser.contextualIdentities.remove(identity.cookieStoreId);
    }
  },
  async send({ urls, to, tree, pad }) {
    if (pad) // long URLs are built here, to keep the command itself small
      urls = urls.map(url => `${url}?${'x'.repeat(pad)}`);
    const win = await browser.windows.getCurrent();
    const tabs = [];
    for (const url of urls) {
      tabs.push(await browser.tabs.create({ windowId: win.id, url, active: false }));
    }
    await wait(1500);
    const items = tabs.map(tab => Tab.get(tab.id));
    if (tree) { // 0 > (1 > 2), 3, 4, ... under 0
      for (let i = 1; i < items.length; i++) {
        await Tree.attachTabTo(items[i], items[i == 2 ? 1 : 0], { dontMove: true, broadcast: true });
      }
    }
    await wait(1500); // wait until URLs are tracked
    if (to)
      await Sync.sendTabsToDevice([items[0]], { to, recursively: !!tree });
    else
      await Sync.sendTabsToAllDevices([items[0]], { recursively: !!tree });
    await browser.tabs.remove(tabs.map(tab => tab.id));
  },
  async httpTabs() {
    const win = await browser.windows.getCurrent();
    return Tab.getAllTabs(win.id).filter(tab => tab.url.startsWith('http')).map(tab => ({ url: short(tab.url), length: tab.url.length, parent: tab.$TST.parent ? short(tab.$TST.parent.url) : null }));
  },
  async closeTabs() {
    const tabs = await browser.tabs.query({ url: TEST_TABS_PATTERN });
    await browser.tabs.remove(tabs.map(tab => tab.id));
  },
  async rename({ name }) { // same operation as the options page
    configs.syncDeviceInfo = JSON.parse(JSON.stringify({ ...configs.syncDeviceInfo, name }));
  },
  async removeDevice({ id }) {
    await Sync.removeDevice(id);
  },
  async dropId() {
    configs.syncDeviceInfo = { name: 'no id device', icon: 'device-mobile' };
  },
  async others() {
    return (await Sync.getOtherDevices()).map(device => device.name);
  },
  async createContainers({ names }) {
    for (const name of names) {
      await browser.contextualIdentities.create({ name, color: names.length == 3 ? 'blue' : 'red', icon: names.length == 3 ? 'fingerprint' : 'briefcase' });
    }
  },
  async sendContainerTabs({ url, names, to }) {
    const identities = await browser.contextualIdentities.query({});
    const tabs = [];
    for (const name of names) {
      const cookieStoreId = identities.find(identity => identity.name == name).cookieStoreId;
      tabs.push(await browser.tabs.create({ url: `${url}-${name}`, cookieStoreId, active: false }));
    }
    await wait(1500);
    await Sync.sendTabsToDevice(tabs.map(tab => Tab.get(tab.id)), { to });
    await browser.tabs.remove(tabs.map(tab => tab.id));
  },
  async containerTabs() {
    const identities = await browser.contextualIdentities.query({});
    const tabs = await browser.tabs.query({ url: TEST_TABS_PATTERN });
    return tabs.map(tab => identities.find(identity => identity.cookieStoreId == tab.cookieStoreId)?.name || null);
  },
  async popupOnly() {
    const normals = await browser.windows.getAll({ windowTypes: ['normal'] });
    const popup = await browser.windows.create({ type: 'popup', url: 'about:blank' });
    setTimeout(async () => { // close after the result is returned
      for (const win of normals) {
        await browser.windows.remove(win.id);
      }
    }, 2000);
    return popup.id;
  },
  async windows() {
    return (await browser.windows.getAll({ populate: true })).map(win => ({ type: win.type, urls: win.tabs.map(tab => tab.url.split('?')[0]) }));
  },
  async setConfig({ key, value }) {
    configs[key] = value;
  },
  async startupState() {
    await wait(5000);
    return { loadedAfter, syncAtCheck: window.testSyncAtCheck };
  },
  async restart({ enabled, delay }) {
    configs.syncEnabled = enabled;
    await browser.storage.local.set({ testDelay: delay });
    setTimeout(() => browser.runtime.reload(), 1500);
  },
  // calls a function of a test only module
  async callModule({ module, name, args }) {
    return (await import(module))[name](...args);
  },
  async migrateLocal() {
    const keys = ['syncDevicesLocalCache', 'syncLastMessageTimestamp', 'chunkedSyncData0', 'chunkedSyncDataLocal7'];
    await browser.storage.local.set(Object.fromEntries(keys.map(key => [key, 'x'])));
    configs.obsoleteSendTabsDataRemoved = false;
    await wait(500);
    Migration.removeObsoleteSyncData();
    await wait(1000);
    return Object.keys(await browser.storage.local.get(keys));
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
