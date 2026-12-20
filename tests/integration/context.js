/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Operations available in integration tests, in addition to ones of tests of
// tabs and trees. Positions are in physical pixels of the screen.
import assert from 'assert';
import { TestContext } from '../tabs-and-trees/context.js';
import { findFirefoxProcess, processName } from './input.js';

const TST_ID = 'treestyletab@piro.sakura.ne.jp';
const API_HELPER_ID = 'tst-api-test@example.com';

class IntegrationTestContext extends TestContext {
  constructor(device, environment, input, profileName) {
    super(device, environment);
    this.input       = input;
    this.helper      = device.channel(API_HELPER_ID);
    this.profileName = profileName;
    this.processId   = 0;
    // processes whose windows can be operated
    this.processIds  = new Set();
  }

  // The initial window is used, because windows opened later may not come to the
  // front.
  async setUpWindow() {
    this.windowId = await this.chrome(`const win = Services.wm.getMostRecentWindow('navigator:browser');
      return WebExtensionPolicy.getByID(arguments[0]).extension.windowManager.getWrapper(win).id;`, TST_ID);
    await this.placeWindow(this.windowId, { width: 1100 });
    this.processId = findFirefoxProcess(this.profileName);
    assert(this.processId, 'the window of Firefox is not found');
    this.processIds.add(this.processId);
  }

  // runs a script in the browser
  async chrome(script, ...args) {
    return (await this.device.call('WebDriver:ExecuteScript', { script, args })).value;
  }

  // runs a script with "win", the window of the ID
  inWindow(windowId, script, ...args) {
    return this.chrome(`const win = WebExtensionPolicy.getByID(arguments[0]).extension.windowManager.get(arguments[1]).window;
      const args = arguments[2];
      ${script}`, TST_ID, windowId, args);
  }

  // places the window in the screen
  async placeWindow(windowId, { left = 0, width }) {
    await this.inWindow(windowId, `const [left, width] = args;
      win.restore();
      win.moveTo(left + 10, 10);
      win.resizeTo(Math.min(width, win.screen.availWidth - left - 20), Math.min(750, win.screen.availHeight - 20));
      win.focus();`, left, width);
    await this.sleep(500);
  }

  async showSidebar(windowId = this.windowId) {
    await this.inWindow(windowId, `const id = Array.from(win.SidebarController.sidebars.keys()).find(key => key.includes('treestyletab'));
      win.SidebarController.show(id);`);
    const pong = await this.waitFor(
      () => this.send({ type: this.k.kCOMMAND_PING_TO_SIDEBAR, windowId }).catch(() => null),
      pong => !!pong,
      10000
    );
    assert(pong, 'failed to initialize the sidebar');
    await this.sleep(1000);
  }

  // ===== positions =====

  dom(selector, windowId = this.windowId) {
    return this.command('sidebarDom', { windowId, selector });
  }

  // A point of an element in the sidebar. "at" is the vertical position in the
  // element, as a ratio of its height.
  async pointOf(selector, { at = 0.5, windowId = this.windowId, reachable = true } = {}) {
    const found = await this.waitFor(() => this.dom(selector, windowId), found => !!found && (!reachable || found.reachable));
    assert(found, `no element: ${selector}`);
    assert(!reachable || found.reachable, `the element is covered or scrolled out: ${selector}`);
    return this.inWindow(windowId, `const [x, y] = args;
      const sidebar = win.SidebarController.browser.getBoundingClientRect();
      return [win.mozInnerScreenX + sidebar.x + x, win.mozInnerScreenY + sidebar.y + y].map(value => Math.round(value * win.devicePixelRatio));`, found.center.x, found.center.y + (found.height * (at - 0.5)));
  }

  tabPoint(name, options) {
    return this.pointOf(`#tab-${this.id(name)} tab-item-substance`, options);
  }

  // the center of an element in the web page shown in the window
  async contentPoint(url, selector) {
    const center = await this.device.runInPage(url, (view, selector) => {
      const rect = view.document.querySelector(selector).getBoundingClientRect();
      return [rect.left + (rect.width / 2), rect.top + (rect.height / 2)];
    }, selector);
    return this.inWindow(this.windowId, `const page = win.gBrowser.selectedBrowser.getBoundingClientRect();
      return [win.mozInnerScreenX + page.x + args[0], win.mozInnerScreenY + page.y + args[1]].map(value => Math.round(value * win.devicePixelRatio));`, ...center);
  }

  // CSS pixels to physical pixels
  async pixels(value) {
    return Math.round(value * await this.inWindow(this.windowId, 'return win.devicePixelRatio;'));
  }

  // ===== APIs, called by the helper addon of tests of APIs =====

  async request(message) {
    const { value, error } = await this.helper.command('send', { message });
    if (error)
      throw new Error(`${message.type}: ${error}`);
    return value;
  }

  listen(listeningTypes) {
    return this.request({ type: 'register-self', name: 'integration test', listeningTypes });
  }

  async notifications({ clear = false } = {}) {
    return (await this.helper.command('notifications', { clear }))
      .flatMap(message => message.messages || [message]);
  }

  clearNotifications() {
    return this.notifications({ clear: true });
  }

  // ===== input =====

  // fails if another window is at one of points
  async assertOperable(...points) {
    // Firefox, and other windows used by the test
    for (const processId of this.processIds) {
      await this.input.send('raise', processId);
    }
    for (const point of points) {
      const owner = Number(await this.input.send('owner', ...point));
      if (this.processIds.has(owner))
        continue;
      const windows = [];
      for (const processId of this.processIds) {
        windows.push(`${processName(processId)} ${processId} [${await this.input.send('windows', processId)}]`);
      }
      assert.fail(`another window is at ${point} (process ${owner}: ${processName(owner)}), expected: ${windows.join(', ')}`);
    }
  }

  async moveTo(point) {
    await this.input.send('move', ...point);
    await this.sleep(100);
  }

  // moves the pointer continuously
  async glide(from, to, steps = 20) {
    for (let i = 1; i <= steps; i++) {
      await this.input.send('move', ...from.map((value, axis) => Math.round(value + ((to[axis] - value) * i / steps))));
      await this.sleep(25);
    }
    // an additional movement, to be sure that "dragover" is notified
    await this.sleep(300);
    await this.input.send('move', to[0] + 1, to[1]);
    await this.sleep(300);
  }

  press(button) {
    return this.input.send('down', button);
  }

  release(button) {
    return this.input.send('up', button);
  }

  keyDown(key) {
    return this.input.send('keydown', key);
  }

  keyUp(key) {
    return this.input.send('keyup', key);
  }

  async click(point) {
    await this.assertOperable(point);
    await this.moveTo(point);
    await this.press('left');
    await this.sleep(100);
    await this.release('left');
    await this.sleep(500);
  }

  async doubleClick(point) {
    await this.assertOperable(point);
    await this.moveTo(point);
    for (let i = 0; i < 2; i++) {
      await this.press('left');
      await this.release('left');
    }
    await this.sleep(1000);
  }

  // Drags from a point to another one. "whileDragging" is called before the
  // button is released. "afterPress" is called after pressing the button, before
  // moving the pointer.
  async drag(from, to, { whileDragging, afterPress = () => this.sleep(300) } = {}) {
    await this.assertOperable(from, to);
    await this.moveTo(from);
    await this.sleep(300);
    await this.press('left');
    await afterPress();
    await this.glide(from, to);
    await whileDragging?.();
    await this.release('left');
    await this.sleep(1500);
    await this.settle();
  }

  // the tab showing the indicator of the drop position, or null
  dropIndicator(windowId) {
    return this.dom(`[${this.k.kDROP_POSITION}]`, windowId);
  }
}

export { IntegrationTestContext };
