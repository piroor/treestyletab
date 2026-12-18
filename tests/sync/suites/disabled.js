/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of behaviors while synchronization is disabled.
import assert from 'assert';

const setConfig = (device, key, value) => device.command('setConfig', { key, value });
const getConfig = (device, key) => device.command('getConfig', { key });

export async function testDisablingStopsAllSync({ A, B, url, info, wait, waitFor }) {
  const to = (await info(B)).device.id;
  await setConfig(A, 'syncEnabled', false);
  await wait(2000);
  assert.deepStrictEqual(await A.command('others'), [], 'no devices while disabled');
  await A.command('send', { urls: [url('disabled')], to });
  assert.deepStrictEqual(await A.messages(), {}, 'nothing sent while disabled');
  await setConfig(A, 'baseIndent', 1);
  await setConfig(A, 'syncUnsendableUrlPattern', '^about:');
  await wait(1000);
  assert.notStrictEqual((await A.get()).syncUnsendableUrlPattern, '^about:', 'general configs are not synced');
  await A.set({ syncSentTabsNotificationTimeout: 1234 });
  await wait(1500);
  assert.notStrictEqual(await getConfig(A, 'syncSentTabsNotificationTimeout'), 1234, 'remote change is ignored');

  await setConfig(A, 'syncEnabled', true);
  assert((await waitFor(() => A.command('others'), others => others.length > 0)).length > 0,
         'devices are restored without restart');
  await A.set({ syncSentTabsNotificationTimeout: 4321 });
  await wait(1500);
  assert.strictEqual(await getConfig(A, 'syncSentTabsNotificationTimeout'), 4321, 'remote change is applied again');
  await setConfig(A, 'syncUnsendableUrlPattern', '^(about:.*|file:.*)$');
  await wait(1000);
  assert.strictEqual((await A.get()).syncUnsendableUrlPattern, '^(about:.*|file:.*)$', 'own changes are synced again');
}

export async function testMessagesKeptWhileDisabled({ B, url, info, send, deliver, received, wait, waitFor }) {
  const to = (await info(B)).device.id;
  await setConfig(B, 'syncEnabled', false);
  await wait(1000);
  await deliver(await send({ urls: [url('later')], to }));
  assert.deepStrictEqual(await received(), [], 'must not be received while disabled');
  await setConfig(B, 'syncEnabled', true);
  const tabs = await waitFor(received, tabs => tabs.length > 0);
  assert.deepStrictEqual(tabs.map(tab => tab.url), [url('later')], 'must be received on enabling');
}
