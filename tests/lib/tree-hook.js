// Test only module for tests of tabs and trees: commands to operate and to
// observe tabs. Test procedures themselves are written in the Node side.
import { configs } from '/common/common.js';
import * as Constants from '/common/constants.js';
import * as TSTAPI from '/common/tst-api.js';
import { Tab } from '/common/TreeItem.js';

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
  return tabs.map(({ id, windowId, index, active, hidden, discarded, pinned, openerTabId, cookieStoreId, status, url }) => {
    const tracked = Tab.get(id);
    return {
      id, windowId, index, active, hidden, discarded, pinned, openerTabId, cookieStoreId, status,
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

export const commands = {
  async environment() {
    await configs.$loaded;
    await openRelay(); // in the initial window, which is never closed by tests
    return {
      constants: Object.fromEntries(Object.entries({ ...Constants, ...TSTAPI })
        .filter(([key, value]) => (/^k[A-Z]/.test(key) && /^(number|string)$/.test(typeof value)) || key == 'kSHORTHAND_URIS')),
      timings: {
        tabBunchesDetectionTimeout:        configs.$default.tabBunchesDetectionTimeout,
        tabBunchesDetectionDelayOnNewWindow: configs.$default.tabBunchesDetectionDelayOnNewWindow,
      },
      origin: location.origin,
    };
  },
  // Applies values, and default values to others if "reset" is true.
  async configure({ values, reset }) {
    const expected = reset ?
      Object.fromEntries(Object.entries({ ...configs.$default, ...values })
        .filter(([key]) => !NO_RESET_CONFIG_KEYS.has(key))) :
      values;
    const differs = key => JSON.stringify(configs[key]) != JSON.stringify(expected[key]);
    // A change notified late can revert a newer value, so we need to confirm
    // that values are kept after all changes are notified.
    for (let retry = 0; retry < 10; retry++) {
      const keys = Object.keys(expected).filter(differs);
      if (retry > 0 && keys.length == 0)
        return;
      for (const key of keys) {
        configs[key] = JSON.parse(JSON.stringify(expected[key]));
      }
      lastConfigChangeAt = Date.now();
      while (Date.now() - lastConfigChangeAt < 50) {
        await wait(10);
      }
    }
    throw new Error(`cannot apply configs: ${Object.keys(expected).filter(differs)}`);
  },
  async getConfig({ key }) {
    return configs[key];
  },
  // calls a WebExtensions API like "tabs.create"
  async api({ method, args }) {
    const [namespace, name] = method.split('.');
    const result = await browser[namespace][name](...args);
    return result === undefined ? null :
      method == 'windows.create' ? { id: result.id } :
        method == 'tabs.create' || method == 'tabs.get' ? { id: result.id, url: result.url, index: result.index } :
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
