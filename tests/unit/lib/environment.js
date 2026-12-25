/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Makes modules of the addon loadable on Node.js. This must be imported before
// them: use "await import()" for them.
//
// * Absolute paths like "/common/common.js" are resolved from "webextensions/".
// * Files under "webextensions/" are loaded as ES modules.
// * Minimal global objects required by them are defined.
import * as Module from 'module';
import * as hooks from './loader-hooks.js';

const BASE_URL = 'moz-extension://unit-test/';

if (Module.registerHooks)
  Module.registerHooks(hooks);
else // Node.js older than 22.15
  Module.register('./loader-hooks.js', import.meta.url);

const event = () => ({
  addListener() {},
  removeListener() {},
  hasListener: () => false,
});

const storageArea = () => {
  const values = new Map();
  return {
    get: async keys => Object.fromEntries(
      (keys === null || keys === undefined ? Array.from(values.keys()) : [].concat(typeof keys == 'object' && !Array.isArray(keys) ? Object.keys(keys) : keys))
        .filter(key => values.has(key))
        .map(key => [key, values.get(key)])
    ),
    set:       async items => { for (const [key, value] of Object.entries(items)) values.set(key, value); },
    remove:    async keys => { for (const key of [].concat(keys)) values.delete(key); },
    onChanged: event(),
  };
};

const tabValues = new Map();

// Tabs which exist only in the browser, not tracked yet. Tests can add IDs here.
export const nativeTabIds = new Set();

globalThis.browser = {
  windows: {
    onRemoved: event(),
  },
  runtime: {
    id:                'unit-test',
    getURL:            relativePath => `${BASE_URL}${relativePath.replace(/^\//, '')}`,
    getManifest:       () => ({ version: '0' }),
    sendMessage:       async () => {},
    onMessage:         event(),
    onConnect:         event(),
    onConnectExternal: event(),
    onMessageExternal: event(),
  },
  i18n: {
    getMessage: key => key,
  },
  storage: {
    local:     storageArea(),
    sync:      storageArea(),
    managed:   storageArea(),
    onChanged: event(),
  },
  sessions: {
    getTabValue:    async (tabId, key) => tabValues.get(`${tabId}:${key}`),
    setTabValue:    async (tabId, key, value) => { tabValues.set(`${tabId}:${key}`, value); },
    removeTabValue: async (tabId, key) => { tabValues.delete(`${tabId}:${key}`); },
  },
  tabs: {
    get: async tabId => {
      if (nativeTabIds.has(tabId))
        return { id: tabId };
      throw new Error(`Invalid tab ID: ${tabId}`);
    },
    ...Object.fromEntries(['onActivated', 'onAttached', 'onCreated', 'onDetached', 'onMoved', 'onRemoved', 'onReplaced', 'onUpdated']
      .map(name => [name, event()])),
  },
};

globalThis.location = new URL(`${BASE_URL}unit-test.html`);

globalThis.window = {
  // neither the background page nor the sidebar page
  location:              globalThis.location,
  matchMedia:            () => ({ matches: false, addListener() {}, addEventListener() {} }),
  addEventListener()     {},
  removeEventListener()  {},
  requestAnimationFrame: callback => setTimeout(callback, 0),
};
