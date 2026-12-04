// register-self, unregister-self, permissions, and notifications about them
import assert from 'assert';

export async function testRegisterSelf(t) {
  const result = await t.register({ name: 'My Addon' });
  assert.deepStrictEqual(result, { grantedPermissions: [], privateWindowAllowed: false });
  assert.strictEqual((await t.registeredAddon())?.label, 'My Addon');
}

const UNREGISTER_PROBLEM = '"unregister-self" is not processed: the handler for it in background/tab-context-menu.js responds before common/tst-api.js';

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
testUnregisterSelf.todo = UNREGISTER_PROBLEM;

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
testExtraStyleIsRemovedOnUnregistration.todo = UNREGISTER_PROBLEM;

export async function testRequestedPermissions(t) {
  await t.register({ permissions: ['tabs', 'cookies'] });
  const addon = await t.registeredAddon();
  assert.deepStrictEqual(addon.permissions, ['tabs', 'cookies']);
  assert.strictEqual(addon.permissionsGranted, false);
}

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
testGrantedPermissionsAreReported.todo = 'only permissions starting with "!" are reported as "grantedPermissions" (common/tst-api.js)';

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
