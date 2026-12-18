/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// register-self, unregister-self, permissions, and notifications about them
import assert from 'assert';

export async function testRegisterSelf(t) {
  const result = await t.register({ name: 'My Addon' });
  assert.deepStrictEqual(result, { grantedPermissions: [], privateWindowAllowed: false });
  assert.strictEqual((await t.registeredAddon())?.label, 'My Addon');
}

export async function testUnregisterSelf(t) {
  await t.register({ listeningTypes: ['tree-attached'] });
  assert.strictEqual(await t.request('unregister-self'), true);
  assert.strictEqual(await t.registeredAddon(), null);

  await t.openTabs(`
    A
      B
  `);
  await t.assertNoNotification('tree-attached');
}

export async function testOptionsAreSticky(t) {
  await t.register({ name: 'sticky', listeningTypes: ['tree-attached'] });
  await t.request('register-self');
  assert.strictEqual((await t.registeredAddon()).label, 'sticky');
  await t.openTabs(`
    A
      B
  `);
  await t.waitNotification('tree-attached');
}

export async function testBlankListeningTypesUnlistensAll(t) {
  await t.register({ listeningTypes: ['tree-attached'] });
  await t.register({ listeningTypes: [] });
  await t.openTabs(`
    A
      B
  `);
  await t.assertNoNotification('tree-attached');
}

export async function testExtraStyle(t) {
  await t.openSidebar();
  const styles = () => t.dom('head').then(head => head.text);
  await t.register({ style: '.tab.test-api-style { color: red; }' });
  assert.match(await t.waitFor(styles, text => text.includes('test-api-style')), /test-api-style/);
}

export async function testExtraStyleIsRemovedOnUnregistration(t) {
  await t.openSidebar();
  const styles = () => t.dom('head').then(head => head.text);
  await t.register({ style: '.tab.test-api-style { color: red; }' });
  await t.waitFor(styles, text => text.includes('test-api-style'));

  await t.request('unregister-self');
  assert.doesNotMatch(await t.waitFor(styles, text => !text.includes('test-api-style')), /test-api-style/,
                      'the style must be removed on unregistration');
}

export async function testRequestedPermissions(t) {
  await t.register({ permissions: ['tabs', 'cookies'] });
  const addon = await t.registeredAddon();
  assert.deepStrictEqual(addon.permissions, ['tabs', 'cookies']);
  assert.strictEqual(addon.permissionsGranted, false);
}

const granted = async t => (await t.register()).grantedPermissions;

export async function testRequestedPermissionsAreChanged(t) {
  await t.register({ permissions: ['tabs'] });
  await t.grantPermissions(['tabs']);
  // a permission added later is not granted automatically
  assert.deepStrictEqual((await t.register({ permissions: ['tabs', 'cookies'] })).grantedPermissions, ['tabs']);
  // a permission no longer requested is revoked
  assert.deepStrictEqual((await t.register({ permissions: ['cookies'] })).grantedPermissions, []);
  assert.deepStrictEqual((await t.register({ permissions: ['tabs', 'cookies'] })).grantedPermissions, []);
}

export async function testPermissionsAreKeptWhenOmitted(t) {
  await t.register({ permissions: ['tabs'] });
  await t.grantPermissions(['tabs']);
  assert.deepStrictEqual(await granted(t), ['tabs']);
}

export async function testPermissionsAfterUnregistration(t, { params, expected }) {
  await t.register({ permissions: ['tabs'] });
  await t.grantPermissions(['tabs']);
  await t.request('unregister-self');
  assert.deepStrictEqual((await t.register(params)).grantedPermissions, expected);
}
// The record of granted permissions is kept after the unregistration, but it is
// effective only for permissions requested by the addon.
testPermissionsAfterUnregistration.params = {
  'requested again':   { params: { permissions: ['tabs'] }, expected: ['tabs'] },
  'not specified':     { params: {}, expected: [] },
  'requested nothing': { params: { permissions: [] }, expected: [] },
};

export async function testPermissionsRequestedAgainAfterOmitted(t) {
  await t.openTabs(`
    A
  `);
  await t.register({ permissions: ['tabs'] });
  await t.grantPermissions(['tabs']);
  await t.request('unregister-self');
  assert.deepStrictEqual((await t.register()).grantedPermissions, []);
  assert.strictEqual('url' in await t.request('get-tree', { tab: t.id('A') }), false);
  // the user doesn't need to grant it again
  assert.deepStrictEqual((await t.register({ permissions: ['tabs'] })).grantedPermissions, ['tabs']);
}

export async function testPermissionsAfterRestartOfTST(t, { params, expected }) {
  await t.register({ permissions: ['tabs'] });
  await t.grantPermissions(['tabs']);
  await t.sleep(1000); // wait until the record is saved
  await t.device.setAddonEnabled('treestyletab@piro.sakura.ne.jp', false);
  await t.device.setAddonEnabled('treestyletab@piro.sakura.ne.jp', true);
  await t.sleep(10000); // wait until TST is initialized again
  await t.command('environment'); // reopen the page to send messages
  assert.deepStrictEqual((await t.register(params)).grantedPermissions, expected);
}
testPermissionsAfterRestartOfTST.params = {
  'requested again':   { params: { permissions: ['tabs'] }, expected: ['tabs'] },
  'not specified':     { params: {}, expected: [] },
  'requested nothing': { params: { permissions: [] }, expected: [] },
};
testPermissionsAfterRestartOfTST.freshDevice = true;

export async function testPermissionsChangedNotification(t) {
  await t.register({ permissions: ['tabs'] });
  await t.clearNotifications();
  await t.grantPermissions(['tabs']);
  const notification = await t.waitNotification('permissions-changed');
  assert.strictEqual(notification.privateWindowAllowed, false);
  assert(Array.isArray(notification.grantedPermissions));
}

export async function testGrantedPermissionsAreReported(t) {
  await t.register({ permissions: ['tabs'] });
  await t.clearNotifications();
  await t.grantPermissions(['tabs']);
  const notification = await t.waitNotification('permissions-changed');
  assert.deepStrictEqual(notification.grantedPermissions, ['tabs'], 'permissions-changed');
  assert.deepStrictEqual((await t.register()).grantedPermissions, ['tabs'], 'register-self');
}

export const testPermissionsToGetTabInformation = async (t, { permissions, exposed }) => {
  await t.openTabs(`
    A
    B
  `, { urls: { A: 'about:blank?secret-a', B: 'about:blank?secret-b' } });
  await t.activate('A');
  await t.register({ permissions });
  await t.grantPermissions(permissions);
  for (const [name, expected] of Object.entries(exposed)) {
    for (const type of ['get-tree', 'get-light-tree']) {
      const item = await t.request(type, { tab: t.id(name) });
      assert.deepStrictEqual(
        ['title', 'url', 'cookieStoreId'].filter(key => key in item),
        // the light tree never has such properties
        type == 'get-light-tree' ? [] : expected,
        `${type} of ${name}`
      );
    }
  }
};
testPermissionsToGetTabInformation.params = {
  'none':      { permissions: [], exposed: { A: [], B: [] } },
  'activeTab': { permissions: ['activeTab'], exposed: { A: ['title', 'url'], B: [] } },
  'tabs':      { permissions: ['tabs'], exposed: { A: ['title', 'url'], B: ['title', 'url'] } },
  'cookies':   { permissions: ['cookies'], exposed: { A: ['cookieStoreId'], B: ['cookieStoreId'] } },
};

export async function testWaitForShutdownFromTST(t, { response, registered }) {
  await t.reply({ 'wait-for-shutdown': response });
  await t.register({ listeningTypes: ['wait-for-shutdown'] });
  await t.waitNotification('wait-for-shutdown');
  await t.sleep(1000);
  assert.strictEqual(!!await t.registeredAddon(), registered);
}
testWaitForShutdownFromTST.params = {
  'resolved with true unregisters the addon': { response: true, registered: false },
  'resolved with false keeps the addon':      { response: false, registered: true },
};

export async function testNotificationsWithFullTree(t, { lightTree }) {
  await t.register({ listeningTypes: ['tree-attached'], lightTree });
  await t.openTabs(`
    A
      B
  `);
  const { tab } = await t.waitNotification('tree-attached');
  assert.strictEqual(tab.id, t.id('B'));
  assert.strictEqual('index' in tab, !lightTree);
}
testNotificationsWithFullTree.params = {
  'full tree':  { lightTree: false },
  'light tree': { lightTree: true },
};

export async function testBulkNotifications(t, { allowBulkMessaging }) {
  await t.register({ listeningTypes: ['tree-attached'], allowBulkMessaging });
  await t.openTabs(`
    A
    B
    C
    D
  `);
  await t.clearNotifications();
  await t.operate('set-tree-structure', { tabs: ['A', 'B', 'C', 'D'].map(name => t.id(name)), structure: [-1, 0, 0, 0] });
  await t.waitFor(() => t.notificationsOf('tree-attached'), found => found.length >= 3);
  assert.strictEqual((await t.notificationsOf('tree-attached')).length, 3);
  const bulk = (await t.notifications()).filter(message => message.messages);
  assert.strictEqual(bulk.length > 0, allowBulkMessaging);
}
testBulkNotifications.params = {
  'allowed':     { allowBulkMessaging: true },
  'not allowed': { allowBulkMessaging: false },
};
