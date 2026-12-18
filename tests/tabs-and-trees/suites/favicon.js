/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of favicons of tabs shown in the sidebar. The sidebar page is opened in
// another window, instead of the actual sidebar.
import assert from 'assert';

export { setup, windowParams } from './sidebar.js';

const DATA_URI = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="16" height="16"%3E%3Crect width="16" height="16" fill="red"/%3E%3C/svg%3E';
const DATA_URI_2 = DATA_URI.replace('red', 'blue');
const BUILTIN_URI = 'chrome://global/skin/icons/warning.svg';

const getFavicon = async (t, name) => {
  // commands must be sent one by one
  const tab = await t.command('sidebarDom', { windowId: t.windowId, selector: `#tab-${t.id(name)}` });
  const image = await t.command('sidebarDom', { windowId: t.windowId, selector: `#tab-${t.id(name)} tab-favicon img` });
  return { attribute: tab?.attributes['data-current-favicon-uri'], src: image?.src };
};

// The background page checks the actual favIconUrl after a tab is loaded, so
// the injected value can be overwritten by a late completion of loading.
const setFavIcon = async (t, name, favIconUrl) => {
  await t.settle({ quiet: 500 });
  await t.command('setFavIconUrl', { tabId: t.id(name), favIconUrl });
};

const assertFavicon = async (t, name, uri, message) => {
  const found = await t.waitFor(
    () => getFavicon(t, name),
    ({ attribute }) => attribute === uri,
    5000
  );
  assert.strictEqual(found.attribute, uri, `${message}: the attribute should be updated`);
  if (uri?.startsWith('data:'))
    assert.strictEqual(found.src, uri, `${message}: the image should be updated`);
};

export async function testFaviconChange(t, { uri }) {
  await t.openTabs('A', { verify: false });
  await setFavIcon(t, 'A', uri);
  await assertFavicon(t, 'A', uri, 'after the first change');
  await setFavIcon(t, 'A', DATA_URI_2);
  await assertFavicon(t, 'A', DATA_URI_2, 'after the second change');
}
testFaviconChange.params = {
  'data URI':    { uri: DATA_URI },
  'builtin URI': { uri: BUILTIN_URI },
};

export async function testFaviconCleared(t) {
  await t.openTabs('A', { verify: false });
  await setFavIcon(t, 'A', DATA_URI);
  await assertFavicon(t, 'A', DATA_URI, 'before clearing');
  await setFavIcon(t, 'A', null);
  const found = await t.waitFor(
    () => getFavicon(t, 'A'),
    ({ attribute }) => !attribute,
    5000
  );
  assert(!found.attribute, 'the attribute should be removed');
}

export async function testFaviconAfterReloadingSidebar(t) {
  await t.openTabs('A', { verify: false });
  await setFavIcon(t, 'A', DATA_URI);
  await assertFavicon(t, 'A', DATA_URI, 'before reloading');

  const url = `/sidebar/sidebar.html?windowId=${t.windowId}`;
  await t.device.runInPage(url, view => { (view.wrappedJSObject ?? view).oldPage = true; });
  await t.command('reloadSidebarPage', { windowId: t.windowId });
  await t.waitFor(
    () => t.device.runInPage(url, view => !!(view.wrappedJSObject ?? view).oldPage).catch(() => true),
    isOldPage => !isOldPage,
    5000
  );
  const pong = await t.waitFor(
    () => t.send({ type: t.k.kCOMMAND_PING_TO_SIDEBAR, windowId: t.windowId }).catch(() => null),
    pong => !!pong,
    5000
  );
  assert(pong, 'failed to initialize sidebar within 5 sec');
  await assertFavicon(t, 'A', DATA_URI, 'after reloading');
}
