/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Operations available in tests of APIs, in addition to ones of tests of tabs and
// trees. APIs are called by the helper addon (helper/), as another addon.
import assert from 'assert';
import { TestContext } from '../tabs-and-trees/context.js';
import { inspectElement, dragElement } from '../lib/dom-operations.js';

const HELPER_ID = 'tst-api-test@example.com';

class ApiTestContext extends TestContext {
  constructor(device, environment, helper, secretUrl) {
    super(device, environment);
    // URL of a page with marked information, see secret-server.js
    this.secretUrl = secretUrl;
    this.helper   = helper;
    this.helperId = HELPER_ID;
    this.privateSidebars = new Set();
  }

  async setUp(configs) {
    // trees are not collapsed or expanded automatically, unless a test enables it
    await super.setUp([{
      autoCollapseExpandSubtreeOnAttach: false,
      autoCollapseExpandSubtreeOnSelect: false,
    }, configs]);
    await this.resetHelper();
  }

  // Unregisters the helper with internal messages, to be independent from the
  // API "unregister-self".
  async resetHelper() {
    await this.helper.command('reset');
    await this.send({ type: 'treestyletab:unregister-addon', id: this.helperId });
    await this.send({ type: this.k.kCOMMAND_BROADCAST_API_UNREGISTERED, sender: { id: this.helperId } });
    await this.helper.command('notifications', { clear: true });
  }

  async tearDown() {
    await this.resetHelper().catch(() => {});
    // otherwise windows opened later also have the sidebar
    if (this.usesActualSidebar)
      await this.device.hideSidebars();
    await super.tearDown();
  }

  // calls an API of TST, and returns the response
  async request(type, params = {}) {
    const { value, error } = await this.helper.command('send', { message: { type, ...params } });
    if (error)
      throw new Error(`${type}: ${error}`);
    return value;
  }

  // calls an API, and waits until the tree becomes stable
  async operate(type, params) {
    const result = await this.request(type, params);
    await this.settle();
    return result;
  }

  async register(params = {}) {
    return this.request('register-self', { name: 'API test', listeningTypes: [], ...params });
  }

  reply(replies) {
    return this.helper.command('reply', { replies });
  }

  notifications({ clear = false } = {}) {
    return this.helper.command('notifications', { clear });
  }

  clearNotifications() {
    return this.notifications({ clear: true });
  }

  async notificationsOf(type) {
    return (await this.notifications())
      .flatMap(message => message.messages || [message])
      .filter(message => message.type == type);
  }

  async waitNotification(type, condition = () => true, timeout = 5000) {
    const found = await this.waitFor(
      async () => (await this.notificationsOf(type)).find(condition),
      found => !!found,
      timeout
    );
    assert(found, `the notification "${type}" must be sent`);
    return found;
  }

  async assertNoNotification(type, message = `the notification "${type}" must not be sent`) {
    await this.sleep(500);
    assert.deepStrictEqual(await this.notificationsOf(type), [], message);
  }

  async grantPermissions(permissions) {
    await this.send({ type: this.k.kCOMMAND_SET_API_PERMISSION, id: this.helperId, permissions });
    await this.sleep(100);
  }

  async registeredAddon() {
    const addons = await this.send({ type: this.k.kCOMMAND_GET_ADDONS });
    return addons.find(addon => addon.id == this.helperId) || null;
  }

  // names of tabs for tree items or tab IDs
  names(items) {
    return Array.from(items, item => this.nameOf(typeof item == 'number' ? item : item.id) || '?');
  }

  async activeName(windowId) {
    const active = (await this.tabs(windowId)).find(tab => tab.active);
    return this.nameOf(active.id);
  }

  // ===== sidebar =====

  // opens the sidebar page in another window, instead of the actual sidebar
  async openSidebar() {
    const { incognito } = await this.api('windows.get', this.windowId);
    const id = await this.openWindow({
      incognito,
      url:    `${this.k.kSHORTHAND_URIS.tabbar}?windowId=${this.windowId}`,
      type:   'popup',
      width:  600,
      height: 500,
    });
    const pong = await this.waitFor(
      () => this.send({ type: this.k.kCOMMAND_PING_TO_SIDEBAR, windowId: this.windowId }).catch(() => null),
      pong => !!pong,
      5000
    );
    assert(pong, 'failed to initialize sidebar within 5 sec');
    await this.sleep(500);
    if (incognito)
      this.privateSidebars.add(this.windowId);
    return id;
  }

  // Sidebar pages in private windows are accessed directly, because the
  // background page cannot access them.
  inPrivateSidebar(operation, params) {
    return this.device.runInPage(`/sidebar/sidebar.html?windowId=${this.windowId}`, operation, params);
  }

  // starts dragging of an element in the sidebar, and returns the drag data
  drag(params) {
    return this.privateSidebars.has(this.windowId) ?
      this.inPrivateSidebar(dragElement, params) :
      this.command('sidebarDrag', { windowId: this.windowId, ...params });
  }

  // Inspects an element in the sidebar page, and dispatches events to it.
  dom(selector, { events, shadow } = {}) {
    if (this.privateSidebars.has(this.windowId))
      return this.inPrivateSidebar(inspectElement, { selector, shadow, events });
    return this.command('sidebarDom', { windowId: this.windowId, selector, shadow, events });
  }

  waitDom(selector, condition, options) {
    return this.waitFor(() => this.dom(selector, options), condition, 5000);
  }

  async mouse(selector, ...types) {
    const init = typeof types[types.length - 1] == 'object' ? types.pop() : {};
    const found = await this.dom(selector, { events: types.map(type => ({ type, init })) });
    assert(found, `no element: ${selector}`);
  }

  async click(selector, init = {}) {
    await this.mouse(selector, 'mousedown', init);
    await this.sleep(50);
    await this.mouse(selector, 'mouseup', 'click', init);
    await this.sleep(300);
  }

  tabSelector(name) {
    return `#tab-${this.id(name)}`;
  }
}

export { ApiTestContext, HELPER_ID };
