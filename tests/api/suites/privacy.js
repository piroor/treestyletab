// Information which must not be given to other addons without permissions.
//
// Values of responses and notifications are scanned entirely, so leaks via any
// property are detected.
import assert from 'assert';

export const windowParams = { width: 800, height: 500 };

const CONTAINER = 'firefox-container-1';

// Returns marks of secret information found in the value, like "url:A".
function secretsIn(value) {
  // favicons are provided as base64 encoded data URLs
  const json = (JSON.stringify(value) || '').replace(/;base64,([A-Za-z0-9+/=]+)/g, (_, data) => `,${Buffer.from(data, 'base64')}`);
  const found = new Set(Array.from(json.matchAll(/secret-(url|title|icon)-([A-Za-z0-9]+)/g), match => `${match[1]}:${match[2]}`));
  if (json.includes(CONTAINER))
    found.add('cookies');
  return Array.from(found).sort();
}

const pageSecrets = (...names) => names.flatMap(name => [`icon:${name}`, `title:${name}`, `url:${name}`]).sort();

const assertNoSecret = (value, message) => assert.deepStrictEqual(secretsIn(value), [], message);

// opens pages with secret information, and waits until they are loaded
async function openSecretTabs(t, tree, names) {
  await t.openTabs(tree, { urls: Object.fromEntries(names.map(name => [name, t.secretUrl(name)])) });
  await t.waitFor(
    () => t.tabs(),
    tabs => names.every(name => tabs.find(tab => tab.id == t.id(name))?.status == 'complete'),
    10000
  );
  await t.sleep(1000); // wait until titles and favicons are tracked
}

// Z (the initial tab, active), A > (B, C), all of them are in a container
export async function setup(t) {
  await openSecretTabs(t, `
    A container=1
      B container=1
      C container=1
  `, ['A', 'B', 'C']);
}

// responses of all APIs which return tree items
async function collectResponses(t) {
  const ids = ['A', 'B', 'C'].map(name => t.id(name));
  const responses = {};
  for (const type of ['get-tree', 'get-light-tree']) {
    responses[`${type} of a tab`] = await t.request(type, { tab: t.id('A') });
    responses[`${type} of tabs`] = await t.request(type, { tabs: ids });
    responses[`${type} of a window`] = await t.request(type, { window: t.windowId });
    responses[`${type} of all tabs`] = await t.request(type, { window: t.windowId, tabs: '*' });
  }
  responses['get-tree-structure'] = await t.request('get-tree-structure', { window: t.windowId, tabs: '*' });
  return responses;
}

const NOTIFIED_TYPES = [
  'tree-attached',
  'tree-detached',
  'tree-collapsed-state-changed',
  'tab-sticky-state-changed',
  'new-tab-processed',
  'try-handle-newtab',
  'try-fixup-tree-on-tab-moved',
  'try-move-focus-from-collapsing-tree',
];

// causes notifications about tabs A, B and C
async function causeNotifications(t) {
  await t.operate('detach', { tab: t.id('C') });
  await t.operate('attach', { parent: t.id('A'), child: t.id('C') });
  await t.operate('add-tab-state', { tabs: [t.id('B')], state: 'sticky' });
  await t.activate('B');
  await t.operate('collapse-tree', { tab: t.id('A') });
  await t.operate('expand-tree', { tab: t.id('A') });
  const tab = await t.open('D', { url: t.secretUrl('D'), openerTabId: t.id('A'), cookieStoreId: CONTAINER, active: false });
  await t.waitNotification('new-tab-processed', message => message.tab.id == tab.id);
  const { index } = await t.api('tabs.get', t.id('B'));
  await t.api('tabs.move', tab.id, { index });
  await t.settle({ quiet: 500 });
}

const SIDEBAR_TYPES = [
  'tabs-rendered',
  'tabs-unrendered',
  'tab-mousedown',
  'tab-mouseup',
  'tab-clicked',
  'tab-mouseover',
  'scrolled',
  'contextMenu-shown',
];

async function causeSidebarNotifications(t) {
  const substance = `${t.tabSelector('A')} tab-item-substance`;
  await t.mouse(substance, 'mouseover');
  await t.click(substance, { button: 0 });
  await t.request('scroll-lock');
  await t.sleep(300);
  await t.mouse(substance, 'wheel', { deltaY: 3, deltaMode: 1 });
  await t.waitNotification('scrolled');
  await t.request('scroll-unlock');
  await t.request('contextMenu-open', { window: t.windowId, tab: t.id('A'), left: 10, top: 10 });
  await t.waitNotification('contextMenu-shown');
}

// how permissions are given to the helper
const WITHOUT_PERMISSIONS = {
  'not requested': async t => {
    await t.register({ permissions: [] });
  },
  'requested but not granted': async t => {
    await t.register({ permissions: ['activeTab', 'tabs', 'cookies'] });
  },
  'revoked': async t => {
    const permissions = ['activeTab', 'tabs', 'cookies'];
    await t.register({ permissions });
    await t.grantPermissions(permissions);
    // same to the operation on the options page
    await t.grantPermissions(permissions.map(permission => `!  ${permission}`));
  },
};

export async function testNoSecretInResponses(t, { prepare }) {
  await prepare(t);
  for (const [label, response] of Object.entries(await collectResponses(t))) {
    assertNoSecret(response, label);
  }
}
testNoSecretInResponses.params = Object.fromEntries(Object.entries(WITHOUT_PERMISSIONS)
  .map(([label, prepare]) => [label, { prepare }]));

// This confirms that secrets can be detected by tests.
export async function testSecretsInResponsesWithPermissions(t) {
  const permissions = ['tabs', 'cookies'];
  await t.register({ permissions });
  await t.grantPermissions(permissions);
  assert.deepStrictEqual(secretsIn(await t.request('get-tree', { tab: t.id('A') })),
                         ['cookies', ...pageSecrets('A', 'B', 'C')]);
}

export async function testPermissionsNoLongerRequested(t) {
  const permissions = ['tabs', 'cookies'];
  await t.register({ permissions });
  await t.grantPermissions(permissions);
  await t.register({ permissions: [] });
  assertNoSecret(await t.request('get-tree', { tab: t.id('A') }));
  // they must be granted again
  await t.register({ permissions });
  assertNoSecret(await t.request('get-tree', { tab: t.id('A') }), 'requested again');
}

export async function testOnlyGrantedPermissionsAreEffective(t, { granted, expected }) {
  await t.register({ permissions: ['tabs', 'cookies'] });
  await t.grantPermissions(granted);
  assert.deepStrictEqual(secretsIn(await t.request('get-tree', { tab: t.id('A') })), expected);
}
testOnlyGrantedPermissionsAreEffective.params = {
  'tabs':    { granted: ['tabs'], expected: pageSecrets('A', 'B', 'C') },
  'cookies': { granted: ['cookies'], expected: ['cookies'] },
};

export async function testActiveTabInResponses(t) {
  await t.register({ permissions: ['activeTab'] });
  await t.grantPermissions(['activeTab']);
  await t.activate('B');
  for (const [label, response] of Object.entries(await collectResponses(t))) {
    const expected = label == 'get-tree-structure' || label.startsWith('get-light-tree') ? [] : pageSecrets('B');
    assert.deepStrictEqual(secretsIn(response), expected, label);
  }
}

export async function testActiveTabAfterAnotherTabIsActivated(t, { cache }) {
  await t.configure({ cacheAPITreeItems: cache });
  await t.register({ permissions: ['activeTab'] });
  await t.grantPermissions(['activeTab']);
  await t.activate('A');
  assert.deepStrictEqual(secretsIn(await t.request('get-tree', { tab: t.id('A') })), pageSecrets('A'));
  await t.activate('C');
  assert.deepStrictEqual(secretsIn(await t.request('get-tree', { tab: t.id('A') })), pageSecrets('C'));
}
testActiveTabAfterAnotherTabIsActivated.params = {
  'without cache': { cache: false },
  'with cache':    { cache: true },
};

export async function testActiveTabForContextTab(t, { cache }) {
  await t.configure({ cacheAPITreeItems: cache });
  await t.openSidebar();
  await t.register({ permissions: ['activeTab'], listeningTypes: ['contextMenu-shown'] });
  await t.grantPermissions(['activeTab']);
  await t.clearNotifications();
  await t.request('contextMenu-open', { window: t.windowId, tab: t.id('B'), left: 10, top: 10 });
  const shown = await t.waitNotification('contextMenu-shown');
  assert.deepStrictEqual(secretsIn(shown.tab), pageSecrets('B'), 'the context tab is exposed');
  // B is not the context tab for this request
  assertNoSecret(await t.request('get-tree', { tab: t.id('B') }), 'after the menu');
}
testActiveTabForContextTab.params = testActiveTabAfterAnotherTabIsActivated.params;

// The context tab given by a click on a menu item is processed by the background
// page. It is emulated with an internal message.
export async function testActiveTabAfterContextMenuClick(t, { cache }) {
  await t.configure({ cacheAPITreeItems: cache });
  await t.register({ permissions: ['activeTab'] });
  await t.grantPermissions(['activeTab']);
  await t.clearNotifications();
  await t.send({
    type: 'contextMenu-click',
    info: { menuItemId: `external-top-level-item:${t.helperId}:item`, contexts: ['tab'] },
    tab:  { id: t.id('B') },
  });
  const clicked = await t.waitNotification('contextMenu-click');
  assert.deepStrictEqual(secretsIn(clicked.tab), pageSecrets('B'), 'the context tab is exposed');
  // B is not the context tab for this request
  assertNoSecret(await t.request('get-tree', { tab: t.id('B') }), 'after the click');
}
testActiveTabAfterContextMenuClick.params = {
  'without cache': { cache: false },
  'with cache':    {
    cache: true,
  },
};

export async function testEffectiveFavIconOfContextTab(t) {
  await t.register({ permissions: ['activeTab'] });
  await t.grantPermissions(['activeTab']);
  await t.clearNotifications();
  await t.send({
    type: 'contextMenu-click',
    info: { menuItemId: `external-top-level-item:${t.helperId}:item`, contexts: ['tab'] },
    tab:  { id: t.id('B') },
  });
  const clicked = await t.waitNotification('contextMenu-click');
  assert(clicked.tab.favIconUrl);
  assert(clicked.tab.effectiveFavIconUrl);
}

export async function testChildrenOfContextTab(t) {
  await t.register({ permissions: ['activeTab'] });
  await t.grantPermissions(['activeTab']);
  await t.clearNotifications();
  await t.send({
    type: 'contextMenu-click',
    info: { menuItemId: `external-top-level-item:${t.helperId}:item`, contexts: ['tab'] },
    tab:  { id: t.id('A') },
  });
  const clicked = await t.waitNotification('contextMenu-click');
  assert.deepStrictEqual(secretsIn(clicked.tab), pageSecrets('A'), 'children are not exposed');
}

export async function testNoSecretInNotifications(t, { permissions, lightTree }) {
  await t.register({ permissions, lightTree, listeningTypes: NOTIFIED_TYPES });
  await t.clearNotifications();
  await causeNotifications(t);
  for (const type of NOTIFIED_TYPES) {
    const messages = await t.notificationsOf(type);
    assert(messages.length > 0, `the notification "${type}" must be sent`);
    assertNoSecret(messages, type);
  }
}
const NOTIFICATION_PARAMS = {
  'full tree':                            { permissions: [], lightTree: false },
  'light tree':                           { permissions: [], lightTree: true },
  'full tree, requested but not granted': { permissions: ['activeTab', 'tabs', 'cookies'], lightTree: false },
};
testNoSecretInNotifications.params = NOTIFICATION_PARAMS;

export async function testNoSecretInSidebarNotifications(t, { permissions, lightTree }) {
  await t.openSidebar();
  await t.register({ permissions, lightTree, listeningTypes: SIDEBAR_TYPES });
  await t.reply({ scrolled: true });
  await t.clearNotifications();
  await causeSidebarNotifications(t);
  // "tabs-rendered" and "tabs-unrendered" are not caused certainly by these operations
  for (const type of SIDEBAR_TYPES.filter(type => !type.startsWith('tabs-'))) {
    assert((await t.notificationsOf(type)).length > 0, `the notification "${type}" must be sent`);
  }
  assertNoSecret(await t.notifications());
}
testNoSecretInSidebarNotifications.params = NOTIFICATION_PARAMS;

export async function testNoSecretInRenderingNotifications(t, { permissions, lightTree }) {
  for (let i = 0; i < 40; i++) {
    await t.api('tabs.create', { windowId: t.windowId, url: t.secretUrl(`n${i}`), cookieStoreId: CONTAINER, active: false });
  }
  await t.settle({ quiet: 1000 });
  await t.openSidebar();
  await t.register({ permissions, lightTree, listeningTypes: ['tabs-rendered', 'tabs-unrendered'] });
  await t.clearNotifications();
  await t.request('scroll', { window: t.windowId, position: 100000 });
  await t.waitNotification('tabs-rendered');
  await t.waitNotification('tabs-unrendered');
  assertNoSecret(await t.notifications());
}
testNoSecretInRenderingNotifications.params = NOTIFICATION_PARAMS;

export async function testNoSecretInResponsesOfOperations(t, { type, params }) {
  await t.register({ permissions: [] });
  const response = await t.operate(type, params(t));
  assert(response, 'tree items must be returned');
  assertNoSecret(response);
}
testNoSecretInResponsesOfOperations.params = {
  'create': {
    type:   'create',
    params: t => ({ params: { windowId: t.windowId, url: t.secretUrl('D'), cookieStoreId: CONTAINER, active: false } }),
  },
  'group-tabs': {
    type:   'group-tabs',
    params: t => ({ tabs: [t.id('B'), t.id('C')], title: 'group' }),
  },
  'reopen-in-container': {
    type:   'reopen-in-container',
    params: t => ({ tabs: [t.id('C')], containerId: 'firefox-container-2' }),
  },
};

// ===== private windows =====

async function openPrivateTabs(t) {
  const windowId = await t.openWindow({ incognito: true });
  const normalWindowId = t.windowId;
  t.windowId = windowId;
  await openSecretTabs(t, `
    P
      Q
  `, ['P', 'Q']);
  t.windowId = normalWindowId;
  return windowId;
}

async function useAllPermissions(t, { privateAllowed, listeningTypes = [] }) {
  await t.configure({ incognitoAllowedExternalAddons: privateAllowed ? [t.helperId] : [] });
  const permissions = ['tabs', 'cookies'];
  const result = await t.register({ permissions, listeningTypes });
  await t.grantPermissions(permissions);
  return result;
}

export async function testPrivateWindowInResponses(t, { privateAllowed }) {
  const windowId = await openPrivateTabs(t);
  const result = await useAllPermissions(t, { privateAllowed });
  assert.strictEqual(result.privateWindowAllowed, privateAllowed);
  const requests = {
    'a tab':    { tab: t.id('P') },
    'tabs':     { tabs: [t.id('P'), t.id('Q')] },
    'a window': { window: windowId },
    'all tabs': { window: windowId, tabs: '*' },
  };
  for (const type of ['get-tree', 'get-light-tree']) {
    for (const [label, params] of Object.entries(requests)) {
      const response = await t.request(type, params);
      const items = [response].flat().filter(item => !!item);
      assert.strictEqual(items.length > 0, privateAllowed, `${type} of ${label}`);
      if (!privateAllowed)
        assertNoSecret(response, `${type} of ${label}`);
    }
  }
}
testPrivateWindowInResponses.params = {
  'not allowed': { privateAllowed: false },
  'allowed':     { privateAllowed: true },
};

// causes notifications about tabs in a private window, and returns them
async function notificationsFromPrivateWindow(t, { privateAllowed }) {
  const windowId = await openPrivateTabs(t);
  await useAllPermissions(t, {
    privateAllowed,
    listeningTypes: ['tree-attached', 'tree-detached', 'tree-collapsed-state-changed', 'tab-sticky-state-changed', 'new-tab-processed'],
  });
  await t.clearNotifications();
  await t.operate('detach', { tab: t.id('Q') });
  await t.operate('attach', { parent: t.id('P'), child: t.id('Q') });
  await t.operate('collapse-tree', { tab: t.id('P') });
  await t.operate('add-tab-state', { tabs: [t.id('P')], state: 'sticky' });
  await t.api('tabs.create', { windowId, url: t.secretUrl('R'), active: false });
  await t.settle({ quiet: 1000 });
  return t.notifications();
}

export async function testNoPrivateInformationInNotifications(t) {
  const messages = await notificationsFromPrivateWindow(t, { privateAllowed: false });
  assertNoSecret(messages);
  for (const message of messages) {
    for (const property of ['tab', 'parent', 'oldParent']) {
      assert(!message[property], `"${property}" of "${message.type}"`);
    }
  }
}

export async function testPrivateWindowInNotifications(t, { privateAllowed }) {
  const messages = await notificationsFromPrivateWindow(t, { privateAllowed });
  const types = new Set(messages.map(message => message.type));
  if (privateAllowed)
    assert(types.has('tree-attached') && types.has('new-tab-processed'), Array.from(types).join(','));
  else
    assert.deepStrictEqual(Array.from(types), [], 'nothing must be notified from the private window');
}
testPrivateWindowInNotifications.params = {
  'not allowed': {
    privateAllowed: false,
  },
  'allowed': { privateAllowed: true },
};

// ===== behaviors in private windows =====

const privateTree = async (t, name) => {
  const item = await t.request('get-tree', { tab: t.id(name) });
  return {
    parent:    item.ancestorTabIds[0] == t.id('P'),
    collapsed: item.states.includes('subtree-collapsed'),
    active:    !!item.active,
  };
};

export async function testOperationsInPrivateWindow(t) {
  const windowId = await openPrivateTabs(t);
  await useAllPermissions(t, { privateAllowed: true });
  assert.strictEqual((await privateTree(t, 'Q')).parent, true, 'the tab opened as a child');

  await t.operate('collapse-tree', { tab: t.id('P') });
  assert.strictEqual((await privateTree(t, 'P')).collapsed, true);
  await t.operate('expand-tree', { tab: t.id('P') });
  assert.strictEqual((await privateTree(t, 'P')).collapsed, false);
  await t.operate('detach', { tab: t.id('Q') });
  assert.strictEqual((await privateTree(t, 'Q')).parent, false);
  await t.operate('attach', { parent: t.id('P'), child: t.id('Q') });
  assert.strictEqual((await privateTree(t, 'Q')).parent, true);
  await t.operate('focus', { tab: t.id('Q') });
  assert.strictEqual((await privateTree(t, 'Q')).active, true);

  const created = await t.operate('create', { params: { windowId, url: t.secretUrl('R'), active: false } });
  assert.strictEqual(created.windowId, windowId);
}

export async function testNoSecretInOperationsOnPrivateWindow(t) {
  const windowId = await openPrivateTabs(t);
  await useAllPermissions(t, { privateAllowed: false });
  assertNoSecret(await t.operate('create', { params: { windowId, url: t.secretUrl('R'), active: false } }), 'create');
  for (const type of ['collapse-tree', 'expand-tree', 'focus', 'duplicate', 'detach']) {
    assertNoSecret(await t.operate(type, { tab: t.id('P') }), type);
  }
}
