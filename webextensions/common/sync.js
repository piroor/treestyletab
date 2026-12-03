/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
'use strict';

import EventListenerManager from '/extlib/EventListenerManager.js';

import {
  log as internalLogger,
  configs,
  notify,
  wait,
  chunkString,
  joinChunkedStrings,
  isLinux,
} from './common.js';
import * as Constants from '/common/constants.js';
import * as ContextualIdentities from '/common/contextual-identities.js';
import * as TreeBehavior from '/common/tree-behavior.js';

import { Tab } from '/common/TreeItem.js';

function log(...args) {
  internalLogger('common/sync', ...args);
}

export const onMessage = new EventListenerManager();

const SEND_TABS_SIMULATOR_ID = 'send-tabs-to-device-simulator@piro.sakura.ne.jp';

// Workaround for https://github.com/piroor/treestyletab/blob/trunk/README.md#user-content-feature-requests-send-tab-tree-to-device-does-not-work
// and https://bugzilla.mozilla.org/show_bug.cgi?id=1417183 (resolved as WONTFIX)
// Firefox does not provide any API to access to Sync features directly.
// We need to provide it as experiments API or something way.
// This module is designed to work with a service provide which has features:
//   * async getOtherDevices()
//     - Returns an array of sync devices.
//     - Returned array should have 0 or more items like:
//       { id:   "identifier of the device",
//         name: "name of the device",
//         type: "type of the device (desktop, mobile, and so on)" }
//   * sendTabsToDevice(tabs, deviceId)
//     - Returns nothing.
//     - Sends URLs of given tabs to the specified device.
//     - The device is one of values returned by getOtherDevices().
//   * sendTabsToAllDevices(tabs)
//     - Returns nothing.
//     - Sends URLs of given tabs to all other devices.
//   * manageDevices(windowId)
//     - Returns nothing.
//     - Opens settings page for Sync devices.
//       It will appear as a tab in the specified window.

let mExternalProvider = null;

// This need to be exported for experiments modules to provide sharing features
/** @public */
export function registerExternalProvider(provider) {
  mExternalProvider = provider;
}

export function hasExternalProvider() {
  return !!mExternalProvider;
}

let mMyDeviceInfo = null;
let mLastSavedMyDeviceInfoSignature = null;

function getDeviceInfoSignature(info) {
  return JSON.stringify([info?.id, info?.name, info?.icon, info?.timestamp]);
}

async function getMyDeviceInfo() {
  if (!configs.syncDeviceInfo?.id) {
    const newDeviceInfo = await generateDeviceInfo();
    if (!configs.syncDeviceInfo?.id) // it may be initialized while generating
      configs.syncDeviceInfo = {
        ...newDeviceInfo,
        ...clone(configs.syncDeviceInfo || {}),
        id: newDeviceInfo.id,
      };
  }
  return mMyDeviceInfo = configs.syncDeviceInfo;
}

async function ensureDeviceInfoInitialized() {
  await getMyDeviceInfo();
}

async function waitUntilDeviceInfoInitialized() {
  while (!configs.syncDeviceInfo?.id) {
    await wait(100);
  }
  mMyDeviceInfo = configs.syncDeviceInfo;
}

// Runs the task exclusively. Requests while running are not discarded: the task
// is run once again after the current one.
function serialize(task) {
  let running = null;
  let requested = false;
  return () => {
    requested = true;
    running ||= (async () => {
      try {
        while (requested) {
          requested = false;
          await task();
        }
      }
      finally {
        running = null;
      }
    })();
    return running;
  };
}

let initialized = false;
let preChanges = [];

function onConfigChanged(key, value = undefined) {
  if (!initialized) {
    preChanges.push({ key, value: value === undefined ? configs[key] : value });
    return;
  }
  switch (key) {
    case 'syncOtherDevicesDetected':
      if (!configs.syncAvailableNotified) {
        configs.syncAvailableNotified = true;
        notify({
          title:   browser.i18n.getMessage('syncAvailable_notification_title'),
          message: browser.i18n.getMessage(`syncAvailable_notification_message${isLinux() ? '_linux' : ''}`),
          url:     `${Constants.kSHORTHAND_URIS.options}#syncTabsToDeviceOptions`,
          timeout: configs.syncAvailableNotificationTimeout
        });
      }
      return;

    case 'syncEnabled':
      updateSelf();
      reserveToReceiveMessage();
      break;

    case 'syncDevices':
      // This may happen when all configs are reset.
      // We need to try updating devices after syncDeviceInfo is completely cleared.
      wait(100).then(updateDevices);
      break;

    case 'syncDeviceInfo':
      if (configs.syncDeviceInfo &&
          getDeviceInfoSignature(configs.syncDeviceInfo) == mLastSavedMyDeviceInfoSignature)
        return; // ignore updating triggered by myself
      mMyDeviceInfo = null;
      updateSelf();
      break;

    default:
      break;
  }
}

// Each device stores its information to its own key of the sync storage, as
// "device:<device id>". "configs.syncDevices" is a local cache of them.
const DEVICE_KEY_PREFIX = 'device:';

// Each message is stored to its own keys of the sync storage, as:
//   "message:<recipient device id>:<message id>:<part index>"
// Firefox merges changes of the sync storage per key, so messages from
// multiple devices don't overwrite each other.
const MESSAGE_KEY_PREFIX = 'message:';

browser.runtime.onMessageExternal.addListener((message, sender) => {
  if (!initialized ||
      !message ||
      typeof message != 'object' ||
      typeof message.type != 'string' ||
      sender.id != SEND_TABS_SIMULATOR_ID)
    return;

  switch (message.type) {
    case 'ready':
      try {
        browser.runtime.sendMessage(SEND_TABS_SIMULATOR_ID, { type: 'register-self' }).catch(_error => {});
      }
      catch(_error) {
      }
    case 'device-added':
    case 'device-updated':
    case 'device-removed':
      updateSelf();
      break;
  }
});

function onStorageChanged(changes, areaName) {
  if (areaName != 'sync')
    return;

  if (Object.keys(changes).some(key => key.startsWith(DEVICE_KEY_PREFIX)))
    updateDevices();

  if (Object.entries(changes).some(([key, change]) => key.startsWith(MESSAGE_KEY_PREFIX) && 'newValue' in change))
    reserveToReceiveMessage();
}

// This must be called only by the background script, because messages are
// received (and removed from the storage) by the context calling this.
export async function init() {
  configs.$addObserver(onConfigChanged); // we need to register the listener to collect pre-sent changes
  await configs.$loaded;
  await ensureDeviceInfoInitialized();
  await updateSelf();
  initialized = true;

  browser.storage.onChanged.addListener(onStorageChanged);
  reserveToReceiveMessage();
  window.setInterval(updateSelf, 1000 * 60 * 60 * 24); // update info every day!

  for (const change of preChanges) {
    onConfigChanged(change.key, change.value);
  }
  preChanges = [];

  try {
    browser.runtime.sendMessage(SEND_TABS_SIMULATOR_ID, { type: 'register-self' }).catch(_error => {});
  }
  catch(_error) {
  }
}

export async function generateDeviceInfo({ name, icon } = {}) {
  const [platformInfo, browserInfo] = await Promise.all([
    browser.runtime.getPlatformInfo(),
    browser.runtime.getBrowserInfo()
  ]);
  return {
    id:   `device-${crypto.randomUUID()}`,
    name: name === undefined ?
      browser.i18n.getMessage('syncDeviceDefaultName', [toHumanReadableOSName(platformInfo.os), browserInfo.name]) :
      (name || null),
    icon: icon || 'device-desktop'
  };
}

// https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/runtime/PlatformOs
function toHumanReadableOSName(os) {
  switch (os) {
    case 'mac': return 'macOS';
    case 'win': return 'Windows';
    case 'android': return 'Android';
    case 'cros': return 'Chrome OS';
    case 'linux': return 'Linux';
    case 'openbsd': return 'Open/FreeBSD';
    default: return 'Unknown Platform';
  }
}

configs.$addObserver(key => {
  switch (key) {
    case 'syncUnsendableUrlPattern':
      isSendableTab.unsendableUrlMatcher = null;
      break;

    default:
      break;
  }
});

let mLastMyDeviceId = null;

async function getDevicesFromSimulator() {
  try {
    return await browser.runtime.sendMessage(SEND_TABS_SIMULATOR_ID, { type: 'list-devices' });
  }
  catch(_error) {
  }
}

function updateSelf() {
  updateSelf.serialized ||= serialize(updateSelfInternal);
  return updateSelf.serialized();
}

async function updateSelfInternal() {
  const [devices] = await Promise.all([
    getDevicesFromSimulator(),
    ensureDeviceInfoInitialized(),
  ]);

  const info = {
    ...clone(configs.syncDeviceInfo),
    timestamp: Date.now(),
  };
  const myDeviceFromSimulator = devices?.find(device => device.myself);
  if (myDeviceFromSimulator)
    info.simulatorId = myDeviceFromSimulator.id;

  mLastSavedMyDeviceInfoSignature = getDeviceInfoSignature(info);
  configs.syncDeviceInfo = mMyDeviceInfo = info;

  await updateDevices();
}

function updateDevices() {
  updateDevices.serialized ||= serialize(updateDevicesInternal);
  return updateDevices.serialized();
}

async function updateDevicesInternal() {
  const [devicesFromSimulator] = await Promise.all([
    getDevicesFromSimulator(),
    ensureDeviceInfoInitialized(),
  ]);
  const myDeviceInfo = clone(mMyDeviceInfo);

  const devices = {};
  if (configs.sync) {
    // The device id is regenerated when configs are reset, so we need to remove
    // the old one.
    if (mLastMyDeviceId &&
        mLastMyDeviceId != myDeviceInfo.id)
      await removeDevice(mLastMyDeviceId);
    mLastMyDeviceId = myDeviceInfo.id;

    const expireDate = configs.syncDeviceExpirationDays > 0 ?
      Date.now() - (1000 * 60 * 60 * 24 * configs.syncDeviceExpirationDays) :
      0;
    const expiredKeys = [];
    let storedMyDeviceInfo = null;
    for (const [key, info] of Object.entries(await browser.storage.sync.get(null))) {
      if (!key.startsWith(DEVICE_KEY_PREFIX) ||
          !info?.id)
        continue;
      if (info.id == myDeviceInfo.id) {
        storedMyDeviceInfo = info;
      }
      else if (info.timestamp < expireDate) {
        log('expired device: ', info);
        expiredKeys.push(key);
      }
      else {
        devices[info.id] = info;
      }
    }
    if (expiredKeys.length > 0)
      await browser.storage.sync.remove(expiredKeys);

    // This also restores the information removed by other devices.
    if (!storedMyDeviceInfo ||
        getDeviceInfoSignature(storedMyDeviceInfo) != getDeviceInfoSignature(myDeviceInfo) ||
        storedMyDeviceInfo.simulatorId != myDeviceInfo.simulatorId) {
      log('store myself: ', myDeviceInfo);
      await browser.storage.sync.set({ [`${DEVICE_KEY_PREFIX}${myDeviceInfo.id}`]: myDeviceInfo });
    }
  }

  if (devicesFromSimulator) {
    const knownDeviceIdsFromSimulator = new Set(
      [myDeviceInfo, ...Object.values(devices)].map(device => device.simulatorId).filter(id => !!id)
    );
    for (const deviceFromSimulator of devicesFromSimulator) {
      if (knownDeviceIdsFromSimulator.has(deviceFromSimulator.id))
        continue;
      const localId = `device-from-simulator:${deviceFromSimulator.id}`;
      devices[localId] = {
        ...deviceFromSimulator,
        id: localId,
      };
    }
  }

  devices[myDeviceInfo.id] = myDeviceInfo;
  log('devices updated: ', devices);

  if (!configs.syncOtherDevicesDetected && Object.keys(devices).length > 1)
    configs.syncOtherDevicesDetected = true;

  configs.syncDevices = Object.fromEntries(Object.entries(devices).sort(([a], [b]) => a.localeCompare(b)));
}

// Removes the device and messages sent to it.
export async function removeDevice(id) {
  const keys = Object.keys(await browser.storage.sync.get(null))
    .filter(key => key == `${DEVICE_KEY_PREFIX}${id}` || key.startsWith(`${MESSAGE_KEY_PREFIX}${id}:`));
  if (keys.length > 0)
    await browser.storage.sync.remove(keys);
}

function reserveToReceiveMessage() {
  if (reserveToReceiveMessage.reserved)
    clearTimeout(reserveToReceiveMessage.reserved);
  reserveToReceiveMessage.reserved = setTimeout(() => {
    delete reserveToReceiveMessage.reserved;
    receiveMessage();
  }, 250);
}

// Messages never received (for example, ones sent to a removed device) are
// discarded after this period, to prevent the storage from overflowing.
const MESSAGE_LIFETIME = 1000 * 60 * 60 * 24 * 14;

async function receiveMessage() {
  if (receiveMessage.running) {
    receiveMessage.requested = true;
    return;
  }
  receiveMessage.running = true;
  try {
    do {
      receiveMessage.requested = false;
      await receiveStoredMessages();
    } while (receiveMessage.requested);
  }
  catch(error) {
    log('receiveMessage fatal error: ', error);
  }
  finally {
    receiveMessage.running = false;
  }
}

async function receiveStoredMessages() {
  if (!configs.sync)
    return;

  const myDeviceInfo = await getMyDeviceInfo();
  const messages = await readMessages();
  log('receiveMessage: stored messages => ', messages);

  const expireDate = Date.now() - MESSAGE_LIFETIME;
  const obsoleteKeys = [];
  for (const message of messages.sort((a, b) => a.timestamp - b.timestamp)) {
    if (message.timestamp < expireDate) {
      obsoleteKeys.push(...message.keys);
      continue;
    }

    if (message.to != myDeviceInfo.id ||
        !message.data /* not all parts are synchronized yet */)
      continue;

    // Received messages can be restored by synchronization, so we need to
    // remember them to avoid receiving twice.
    if (!(message.id in configs.syncReceivedMessages)) {
      log('receiveMessage receive: ', message);
      // Messages failed to be processed are kept in the storage, to be retried later.
      if (await onMessage.dispatch(message) !== true)
        continue;
      markMessageAsReceived(message);
    }
    await browser.storage.sync.remove(message.keys);
  }

  if (obsoleteKeys.length > 0)
    await browser.storage.sync.remove(obsoleteKeys);
}

function markMessageAsReceived(message) {
  const expireDate = Date.now() - MESSAGE_LIFETIME;
  configs.syncReceivedMessages = Object.fromEntries([
    ...Object.entries(configs.syncReceivedMessages).filter(([_id, timestamp]) => timestamp >= expireDate),
    [message.id, message.timestamp],
  ]);
}

async function readMessages() {
  const messages = new Map();
  for (const [key, part] of Object.entries(await browser.storage.sync.get(null))) {
    if (!key.startsWith(MESSAGE_KEY_PREFIX) ||
        !part)
      continue;
    const { id, from, to, timestamp, index, count, body } = part;
    const messageId = `${to}:${id}`;
    const message = messages.get(messageId) || { id, from, to, timestamp, keys: [], parts: new Array(count) };
    message.keys.push(key);
    message.parts[index] = body;
    messages.set(messageId, message);
  }
  return Array.from(messages.values(), ({ parts, ...message }) => {
    if (!parts.includes(undefined)) {
      try {
        message.data = JSON.parse(joinChunkedStrings(parts));
      }
      catch(error) {
        log('failed to parse message: ', message, error);
      }
    }
    return message;
  });
}

async function sendMessages(recipients, data) {
  if (!configs.sync)
    return false;

  const myDeviceInfo = await getMyDeviceInfo();
  try {
    const timestamp = Date.now();
    // One item in the sync storage has a size limit, so we need to split large data.
    const chunks = chunkString(JSON.stringify(data), Constants.kSYNC_STORAGE_SAFE_QUOTA);
    const items = {};
    for (const to of recipients) {
      const id = crypto.randomUUID();
      chunks.forEach((body, index) => {
        items[`${MESSAGE_KEY_PREFIX}${to}:${id}:${index}`] = {
          id,
          from:  myDeviceInfo.id,
          to,
          timestamp,
          index,
          count: chunks.length,
          body,
        };
      });
    }
    log('sendMessages: ', items);
    // This fails without any change if the quota is exceeded.
    await browser.storage.sync.set(items);
    return true;
  }
  catch(error) {
    console.log('Sync.sendMessages: failed to send messages ', error);
    return false;
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export async function getOtherDevices() {
  if (mExternalProvider)
    return mExternalProvider.getOtherDevices();

  await waitUntilDeviceInfoInitialized();

  const devices = configs.syncDevices || {};
  const result = [];
  for (const [id, info] of Object.entries(devices)) {
    if (id == mMyDeviceInfo.id ||
        !info.id /* ignore invalid device info accidentally saved (see also https://github.com/piroor/treestyletab/issues/2922 ) */)
      continue;
    result.push(info);
  }
  return result.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
}

export function getDeviceName(id) {
  const devices = configs.syncDevices || {};
  if (!(id in devices) || !devices[id])
    return browser.i18n.getMessage('syncDeviceUnknownDevice');
  return String(devices[id].name || '').trim() || browser.i18n.getMessage('syncDeviceMissingDeviceName');
}

// https://searchfox.org/mozilla-central/rev/d866b96d74ec2a63f09ee418f048d23f4fd379a2/browser/base/content/browser-sync.js#1176
export function isSendableTab(tab) {
  if (!tab.url ||
      tab.url.length > 65535)
    return false;

  if (!isSendableTab.unsendableUrlMatcher)
    isSendableTab.unsendableUrlMatcher = new RegExp(configs.syncUnsendableUrlPattern);
  return !isSendableTab.unsendableUrlMatcher.test(tab.url);
}

export async function sendTabsToDevice(tabs, { to, recursively } = {}) {
  if (recursively)
    tabs = Tab.collectRootTabs(tabs).map(tab => [tab, ...tab.$TST.descendants]).flat();
  tabs = tabs.filter(isSendableTab);

  if (mExternalProvider)
    return mExternalProvider.sendTabsToDevice(tabs, to);

  if (tabs.length == 0)
    return;

  const multiple = tabs.length > 1 ? '_multiple' : '';
  if (!(await sendMessages([to], getTabsDataToSend(tabs))))
    return notifyFailedToSend();

  notify({
    title: browser.i18n.getMessage(
      `sentTabs_notification_title${multiple}`,
      [getDeviceName(to)]
    ),
    message: browser.i18n.getMessage(
      `sentTabs_notification_message${multiple}`,
      [getDeviceName(to)]
    ),
    timeout: configs.syncSentTabsNotificationTimeout
  });
}

export async function sendTabsToAllDevices(tabs, { recursively } = {}) {
  if (recursively)
    tabs = Tab.collectRootTabs(tabs).map(tab => [tab, ...tab.$TST.descendants]).flat();
  tabs = tabs.filter(isSendableTab);

  if (mExternalProvider)
    return mExternalProvider.sendTabsToAllDevices(tabs);

  const devices = await getOtherDevices();
  if (tabs.length == 0 ||
      devices.length == 0)
    return;

  const multiple = tabs.length > 1 ? '_multiple' : '';
  if (!(await sendMessages(devices.map(device => device.id), getTabsDataToSend(tabs))))
    return notifyFailedToSend();

  notify({
    title:   browser.i18n.getMessage(`sentTabsToAllDevices_notification_title${multiple}`),
    message: browser.i18n.getMessage(`sentTabsToAllDevices_notification_message${multiple}`),
    timeout: configs.syncSentTabsNotificationTimeout
  });
}

function notifyFailedToSend() {
  notify({
    title:   browser.i18n.getMessage('sendTabsFailed_notification_title'),
    message: browser.i18n.getMessage('sendTabsFailed_notification_message'),
    timeout: configs.syncSentTabsNotificationTimeout
  });
}

function getTabsDataToSend(tabs) {
  return {
    type: Constants.kSYNC_DATA_TYPE_TABS,
    tabs: tabs.map(tab => ({
      url:           tab.url,
      containerName: ContextualIdentities.get(tab.cookieStoreId)?.name || null,
    })),
    structure: TreeBehavior.getTreeStructureFromTabs(tabs).map(item => item.parent)
  };
}

export function manageDevices(windowId) {
  if (mExternalProvider)
    return mExternalProvider.manageDevices(windowId);

  browser.tabs.create({
    windowId,
    url: `${Constants.kSHORTHAND_URIS.options}#syncTabsToDeviceOptions`
  });
}
