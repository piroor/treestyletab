/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// get-version, ping, wait-for-shutdown, and ways to send messages
import assert from 'assert';

const TST_ID = 'treestyletab@piro.sakura.ne.jp';

export async function testPing(t) {
  assert.strictEqual(await t.request('ping'), true);
}

export async function testGetVersion(t) {
  const version = await t.request('get-version');
  assert.match(version, /^\d+\.\d+/);
}

export async function testBulkRequest(t) {
  const responses = await t.helper.command('send', { message: { messages: [
    { type: 'ping' },
    { type: 'get-version' },
    { type: 'get-light-tree', window: t.windowId },
  ] } });
  assert.strictEqual(responses.value[0], true);
  assert.strictEqual(responses.value[1], await t.request('get-version'));
  assert(Array.isArray(responses.value[2]));
}

export async function testMessagesViaConnect(t) {
  await t.openTabs(`
    A
      B
  `);
  await t.helper.command('post', { messages: [{ type: 'collapse-tree', tab: t.id('A') }] });
  const states = await t.waitFor(async () => (await t.tab('A')).states, states => states.includes('subtree-collapsed'));
  assert.match(states, /subtree-collapsed/);
}

export async function testBulkMessagesViaConnect(t) {
  await t.openTabs(`
    A
      B
    C
      D
  `);
  await t.helper.command('post', { messages: [{ messages: [
    { type: 'collapse-tree', tab: t.id('A') },
    { type: 'collapse-tree', tab: t.id('C') },
  ] }] });
  for (const name of ['A', 'C']) {
    const states = await t.waitFor(async () => (await t.tab(name)).states, states => states.includes('subtree-collapsed'));
    assert.match(states, /subtree-collapsed/, name);
  }
}

// TST is reloaded by the test, to emulate that it is started.
async function reloadTST(t) {
  await t.command('reload');
  await t.sleep(10000); // wait until TST is initialized again
  await t.command('environment'); // reopen the page to send messages
}

export async function testReady(t) {
  await t.register({ listeningTypes: ['ready'] });
  await t.clearNotifications();
  await reloadTST(t);
  await t.waitNotification('ready');
}
testReady.freshDevice = true;

export async function testGroupTabKeptAfterReload(t, { params }) {
  await t.openTabs(`
    A
    B
  `);
  const item = await t.operate('group-tabs', { tabs: ['A', 'B'].map(name => t.id(name)), ...params });
  t.ids.set('G', item.id);
  await t.sleep(1000); // wait until the page is initialized
  await reloadTST(t);
  await t.assertTree(`
    G
      A
      B
  `);
}
testGroupTabKeptAfterReload.params = {
  'with title':    { params: { title: 'G' } },
  'without title': { params: {} },
};
testGroupTabKeptAfterReload.freshDevice = true;

// The response must be rejected regardless of pages of TST opened. Firefox
// resolves it instead, if any page listening messages from other addons doesn't
// keep it pending.
export async function testWaitForShutdown(t, { sidebar, page, closeAfterSending, stop = 'disable' }) {
  await t.device.closeAddonPages();
  if (sidebar)
    await t.device.showSidebar();
  if (page)
    await t.device.openAddonPage(page);
  await t.sleep(3000);
  await t.helper.command('sendDetached', { name: 'shutdown', message: { type: 'wait-for-shutdown' } });
  await t.sleep(500);
  if (closeAfterSending)
    await t.device.closeAddonPages();
  await t.sleep(3000);
  assert.strictEqual((await t.helper.command('pending', { name: 'shutdown' })).done, false,
                     'the response must not be returned while TST is working');
  if (stop == 'disable')
    await t.device.setAddonEnabled(TST_ID, false);
  else
    await t.device.stopAddon(TST_ID, stop);
  const result = await t.waitFor(() => t.helper.command('pending', { name: 'shutdown' }), result => result.done);
  // restore for the cleanup
  // nothing can be done with TST anymore after uninstallation, but each of these
  // tests uses its own Firefox
  if (stop == 'disable')
    await t.device.setAddonEnabled(TST_ID, true);
  if (stop != 'uninstall') {
    await t.sleep(10000); // wait until TST is initialized again
    await t.command('environment'); // reopen the page to send messages
  }
  assert.match(result.error || '', /Receiving end does not exist/);
}
testWaitForShutdown.params = {
  'without pages of TST':          {},
  'with the sidebar':              { sidebar: true },
  'with the sidebar closed later': { sidebar: true, closeAfterSending: true },
  'with the options page':         { page: '/options/options.html' },
  'reloaded':                      { stop: 'reload' },
  'reloaded with the sidebar':     { stop: 'reload', sidebar: true },
  'uninstalled':                   { stop: 'uninstall' },
  'uninstalled with the sidebar':  { stop: 'uninstall', sidebar: true },
};
testWaitForShutdown.freshDevice = true;
