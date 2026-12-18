/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of sending and receiving of tabs.
import assert from 'assert';

const idOf = async ({ info }, device) => (await info(device)).device.id;

// Sends a tab from A to B, and delivers it.
async function sendSingleTab(t) {
  const to = await idOf(t, t.B);
  const sent = await t.send({ urls: [t.url('single')], to });
  assert.strictEqual(Object.keys(sent).length, 1);
  assert(Object.keys(sent)[0].startsWith(`message:${to}:`));
  await t.deliver(sent);
  return sent;
}

export async function testSingleTab(t) {
  await sendSingleTab(t);
  assert.deepStrictEqual((await t.received()).map(tab => tab.url), [t.url('single')]);
  assert.deepStrictEqual(await t.B.messages(), {}, 'received message must be removed');
}

export async function testRestoredMessageIsNotReceivedTwice(t) {
  const sent = await sendSingleTab(t);
  assert.strictEqual((await t.received()).length, 1);
  await t.B.command('closeTabs');
  await t.deliver(sent);
  assert.deepStrictEqual(await t.received(), []);
  assert.deepStrictEqual(await t.B.messages(), {});
}

export async function testLargeTree(t) {
  const urls = Array.from({ length: 30 }, (_, i) => t.url(`tree${i}`));
  const longUrls = urls.map(url => `${url}?${'x'.repeat(300)}`);
  const sent = await t.send({ urls, pad: 300, to: await idOf(t, t.B), tree: true });
  const keys = Object.keys(sent);
  assert(keys.length > 1, `must be split: ${keys.length}`);

  await t.deliver({ [keys[0]]: sent[keys[0]] });
  assert.deepStrictEqual(await t.received(), [], 'must not be opened before all parts arrived');
  await t.deliver(sent);
  const tabs = await t.waitFor(t.received, tabs => tabs.length == 30);
  assert.strictEqual(tabs.length, 30);
  assert.deepStrictEqual(tabs.map(tab => tab.url), urls);
  assert(tabs.every((tab, i) => tab.length == longUrls[i].length));
  assert.deepStrictEqual(tabs.map(tab => tab.parent), urls.map((_, i) => i == 0 ? null : i == 2 ? urls[1] : urls[0]),
                         'tree structure must be kept');
  assert.deepStrictEqual(await t.B.messages(), {});
}

export async function testSendToAllDevices(t) {
  const sent = await t.send({ urls: [t.url('all')] });
  assert.strictEqual(Object.keys(sent).length, 1);
  await t.deliver(sent);
  assert.deepStrictEqual((await t.received()).map(tab => tab.url), [t.url('all')]);
}

export async function testQuotaExceeded(t) {
  const to = await idOf(t, t.B);
  const before = await t.send({ urls: [t.url('queued')], to });
  const urls = Array.from({ length: 12 }, (_, i) => t.url(`huge${i}`));
  const after = await t.send({ urls, pad: 8000, to, tree: true });
  assert.deepStrictEqual(Object.keys(after).sort(), Object.keys(before).sort(),
                         'nothing must be stored, and the queued message must survive');
}

export async function testExpiredMessageIsRemoved(t) {
  const sent = await t.send({ urls: [t.url('expired')], to: await idOf(t, t.B) });
  const [key, value] = Object.entries(sent)[0];
  await t.deliver({ [key]: { ...value, timestamp: Date.now() - 15 * 24 * 60 * 60 * 1000 } });
  assert.deepStrictEqual(await t.received(), [], 'must not be opened');
  assert.deepStrictEqual(await t.B.messages(), {});
}

export async function testContainersAreMatchedByNames(t) {
  // created in different orders, to give different ids to same names
  await t.A.command('createContainers', { names: ['alpha', 'beta', 'only-a'] });
  await t.B.command('createContainers', { names: ['beta', 'alpha'] });
  const to = await idOf(t, t.B);
  await t.A.command('sendContainerTabs', { url: t.url('c'), names: ['alpha', 'beta', 'only-a'], to });
  await t.deliver(await t.A.messages());
  assert.deepStrictEqual(await t.B.command('containerTabs'), ['alpha', 'beta', null]);
}

export async function testOpensNormalWindowIfThereIsOnlyPopup(t) {
  const to = await idOf(t, t.B);
  await t.B.command('popupOnly');
  await t.wait(4000);
  // the window controlled by Marionette is closed, so we need to switch to another
  const handles = await t.B.call('WebDriver:GetWindowHandles');
  await t.B.call('WebDriver:SwitchToWindow', { handle: handles[handles.length - 1], focus: false });
  await t.deliver(await t.send({ urls: [t.url('popup-case')], to }));
  await t.wait(3000);
  const windows = await t.B.command('windows');
  assert.deepStrictEqual(windows.map(win => win.type).sort(), ['normal', 'popup']);
  assert.deepStrictEqual(windows.find(win => win.type == 'normal').urls, [t.url('popup-case')]);
}
// windows are not restored
testOpensNormalWindowIfThereIsOnlyPopup.freshDevices = true;
