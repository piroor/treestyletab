/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// APIs and notifications about the sidebar, and APIs described in sub pages
import assert from 'assert';
import { TREE, nameFirstTab } from '../helpers.js';

export const windowParams = { width: 800, height: 500 };

const MANY = Array.from({ length: 40 }, (_value, i) => String(i).padStart(2, '0'));

// Z (the initial tab), A > (B > C), D, E > F, G, 00 ... 39
export async function setup(t) {
  await t.openTabs(TREE);
  await nameFirstTab(t);
  for (const name of MANY) {
    await t.open(name, { url: `about:blank?${name}`, active: false });
  }
  await t.settle();
}

const SCROLL_BOX = '#normal-tabs-container';
const scrollTop = async t => (await t.dom(SCROLL_BOX)).scrollTop;
const waitScrollTop = (t, condition) => t.waitFor(() => scrollTop(t), condition, 5000);

const listen = async (t, ...types) => {
  await t.register({ listeningTypes: types, lightTree: true });
  await t.clearNotifications();
};

const ALLOWED_OR_CANCELED = {
  'allowed':  { cancel: false },
  'canceled': { cancel: true },
};

export async function testSidebarShowAndHide(t) {
  await listen(t, 'sidebar-show', 'sidebar-hide');
  const sidebar = await t.openSidebar();
  const shown = await t.waitNotification('sidebar-show');
  assert.deepStrictEqual([shown.window, shown.windowId], [t.windowId, t.windowId]);
  await t.api('windows.remove', sidebar);
  const hidden = await t.waitNotification('sidebar-hide');
  assert.deepStrictEqual([hidden.window, hidden.windowId], [t.windowId, t.windowId]);
}

export async function testScrollToTab(t) {
  await t.openSidebar();
  assert.strictEqual(await t.request('scroll', { tab: t.id('39') }), true);
  assert(await waitScrollTop(t, top => top > 0) > 0);
  await t.request('scroll', { tab: t.id('Z') });
  assert.strictEqual(await waitScrollTop(t, top => top == 0), 0);
}

export async function testScrollToTabGroup(t) {
  const group = await t.api('tabs.group', { tabIds: [t.id('38'), t.id('39')] });
  await t.settle();
  await t.openSidebar();
  // responses of scrolling are not checked, except scrolling to a tab
  await t.request('scroll', { group });
  assert(await waitScrollTop(t, top => top > 0) > 0);
}

export async function testScrollToPosition(t, { window, position, expected }) {
  await t.openSidebar();
  await t.api('windows.update', t.windowId, { focused: true });
  await t.request('scroll', { window: window || t.windowId, position });
  assert.strictEqual(await waitScrollTop(t, top => top == expected), expected);
}
testScrollToPosition.params = {
  'number':        { position: 100, expected: 100 },
  'CSS length':    { position: '120px', expected: 120 },
  'calculation':   { position: '60px * 2', expected: 120 },
  'active window': { window: 'active', position: 100, expected: 100 },
};

export async function testScrollByDelta(t, { delta }) {
  await t.openSidebar();
  await t.request('scroll', { window: t.windowId, position: 100 });
  await waitScrollTop(t, top => top == 100);
  await t.request('scroll', { window: t.windowId, delta });
  assert.strictEqual(await waitScrollTop(t, top => top == 80), 80);
}
testScrollByDelta.params = {
  'number':     { delta: -20 },
  'CSS length': { delta: '-20px' },
};

export async function testStopScroll(t) {
  await t.openSidebar();
  await t.helper.command('sendDetached', {
    name:    'scroll',
    message: { type: 'scroll', window: t.windowId, position: 600, duration: 10000 },
  });
  await t.sleep(2000);
  await t.request('stop-scroll', { window: t.windowId });
  await t.sleep(200);
  const stopped = await scrollTop(t);
  await t.sleep(1000);
  assert.strictEqual(await scrollTop(t), stopped);
  assert(stopped < 600, `${stopped} must be a position on the way`);
}

const wheel = (t, init) => t.mouse(`${t.tabSelector('A')} tab-item-substance`, 'wheel', { deltaY: 3, deltaMode: 1, ...init });

export async function testScrollLock(t) {
  await t.reply({ scrolled: true });
  await t.openSidebar();
  await listen(t, 'scrolled');
  assert.strictEqual(await t.request('scroll-lock'), true);
  await t.sleep(300);
  await wheel(t, { shiftKey: true });
  const message = await t.waitNotification('scrolled');
  assert.strictEqual(message.tab?.id, t.id('A'));
  assert.deepStrictEqual(t.names(message.tabs).slice(0, 3), ['Z', 'A', 'B']);
  assert.deepStrictEqual(
    [message.window, message.windowId, message.overflow, message.deltaX, message.deltaY, message.deltaZ, message.deltaMode],
    [t.windowId, t.windowId, true, 0, 3, 0, 1]
  );
  assert.deepStrictEqual(
    [message.altKey, message.ctrlKey, message.metaKey, message.shiftKey],
    [false, false, false, true]
  );
  for (const key of ['scrollTop', 'scrollTopMax', 'clientX', 'clientY']) {
    assert.strictEqual(typeof message[key], 'number', key);
  }

  assert.strictEqual(await t.request('scroll-unlock'), true);
  await t.sleep(300);
  await t.clearNotifications();
  await wheel(t);
  await t.assertNoNotification('scrolled', 'must not be notified after unlocked');
}

export async function testScrollIsUnlockedForNoResponse(t) {
  await t.openSidebar();
  await listen(t, 'scrolled');
  await t.request('scroll-lock');
  await t.sleep(300);
  await wheel(t); // the helper responds "undefined"
  await t.waitNotification('scrolled');
  await t.sleep(500);
  await t.clearNotifications();
  await wheel(t);
  await t.assertNoNotification('scrolled', 'the lock must be released automatically');
}

export async function testTabbarOverflowAndUnderflow(t) {
  await listen(t, 'tabbar-overflow', 'tabbar-underflow');
  await t.openSidebar();
  await t.waitNotification('tabbar-overflow', message => message.windowId == t.windowId);
  await t.clearNotifications();
  await t.api('tabs.remove', MANY.map(name => t.id(name)));
  await t.waitNotification('tabbar-underflow', message => message.windowId == t.windowId);
}

export async function testTabsRenderedAndUnrendered(t) {
  await t.openSidebar();
  await listen(t, 'tabs-rendered', 'tabs-unrendered');
  await t.sleep(500);
  await t.request('scroll', { window: t.windowId, position: 100000 });
  await t.waitNotification('tabs-rendered', message => message.tabs.some(tab => tab.id == t.id('39')));
  await t.waitNotification('tabs-unrendered', message => message.tabs.some(tab => tab.id == t.id('A')));
}

export async function testTryScrollToActivatedTab(t, { cancel }) {
  await t.reply({ 'try-scroll-to-activated-tab': cancel });
  await t.openSidebar();
  await listen(t, 'try-scroll-to-activated-tab');
  await t.activate('39');
  const message = await t.waitNotification('try-scroll-to-activated-tab');
  assert.strictEqual(message.tab.id, t.id('39'));
  await t.sleep(1000);
  assert.strictEqual(await scrollTop(t) > 0, !cancel);
}
testTryScrollToActivatedTab.params = ALLOWED_OR_CANCELED;

const TAB_EVENTS = ['tab-mousedown', 'tab-mouseup', 'tab-clicked'];
const MODIFIERS = { ctrlKey: false, shiftKey: false, altKey: false, metaKey: false };
const substance = (t, name) => `${t.tabSelector(name)} tab-item-substance`;
const pick = (object, keys) => Object.fromEntries(keys.map(key => [key, object[key]]));

export async function testTabClicked(t, { button }) {
  await t.openSidebar();
  await listen(t, ...TAB_EVENTS);
  await t.click(substance(t, 'E'), { button });
  const expected = {
    window:       t.windowId,
    windowId:     t.windowId,
    button,
    closebox:     false,
    sharingState: false,
    soundButton:  false,
    twisty:       false,
    ...MODIFIERS,
  };
  for (const type of TAB_EVENTS) {
    const message = await t.waitNotification(type);
    assert.strictEqual(message.tab.id, t.id('E'), type);
    assert.deepStrictEqual(pick(message, Object.keys(expected)), expected, type);
  }
}
testTabClicked.params = {
  'left button':   { button: 0 },
  'middle button': { button: 1 },
};

export async function testCancelTabClick(t, { cancel }) {
  await t.reply({ 'tab-mousedown': cancel });
  await t.openSidebar();
  await listen(t, 'tab-mousedown');
  await t.click(substance(t, 'E'), { button: 0 });
  await t.waitNotification('tab-mousedown');
  await t.settle({ quiet: 500 });
  await t.assertActive(cancel ? 'Z' : 'E');
}
testCancelTabClick.params = ALLOWED_OR_CANCELED;

export async function testTabDoubleClicked(t) {
  await t.openSidebar();
  await listen(t, 'tab-dblclicked');
  await t.mouse(substance(t, 'G'), 'dblclick', { button: 0, detail: 2 });
  const message = await t.waitNotification('tab-dblclicked');
  assert.strictEqual(message.tab.id, t.id('G'));
}

export async function testPointerOverTabs(t) {
  await t.openSidebar();
  await listen(t, 'tab-mouseover', 'tab-mousemove', 'tab-mouseout');
  const expected = { window: t.windowId, windowId: t.windowId, dragging: false, ...MODIFIERS };
  for (const type of ['mouseover', 'mousemove', 'mouseout']) {
    await t.mouse(substance(t, 'G'), type);
    const message = await t.waitNotification(`tab-${type}`);
    assert.strictEqual(message.tab.id, t.id('G'), type);
    assert.deepStrictEqual(pick(message, Object.keys(expected)), expected, type);
  }
}

const NEW_TAB_BUTTON_EVENTS = ['new-tab-button-mousedown', 'new-tab-button-mouseup', 'new-tab-button-clicked'];
const TABBAR_EVENTS = ['tabbar-mousedown', 'tabbar-mouseup', 'tabbar-clicked'];

export async function testNewTabButtonClicked(t) {
  await t.openSidebar();
  await listen(t, ...NEW_TAB_BUTTON_EVENTS);
  await t.click('.newtab-button', { button: 0 });
  for (const type of NEW_TAB_BUTTON_EVENTS) {
    const message = await t.waitNotification(type);
    assert.deepStrictEqual([message.window, message.windowId, message.button], [t.windowId, t.windowId, 0], type);
  }
}

export async function testTabbarClicked(t) {
  await t.openSidebar();
  await listen(t, ...TABBAR_EVENTS);
  await t.click('#tabbar', { button: 1 });
  for (const type of TABBAR_EVENTS) {
    const message = await t.waitNotification(type);
    assert.deepStrictEqual(
      [message.window, message.windowId, message.button, message.isMiddleClick],
      [t.windowId, t.windowId, 1, true],
      type
    );
  }
}

// Canceling of the default action of clicks on the tab bar is tested in
// real-input.js, because it cannot be emulated with synthesized events.
export async function testCancelNewTabButtonClick(t, { cancel }) {
  await t.reply({ 'new-tab-button-mousedown': cancel });
  await t.openSidebar();
  await listen(t, 'new-tab-button-mousedown');
  const count = (await t.tabs()).length;
  await t.click('.newtab-button', { button: 0 });
  await t.waitNotification('new-tab-button-mousedown');
  await t.settle({ quiet: 1000 });
  assert.strictEqual((await t.tabs()).length - count, cancel ? 0 : 1);
}
testCancelNewTabButtonClick.params = ALLOWED_OR_CANCELED;

// ===== Fake Context Menu API =====

const addMenuItem = t => t.request('contextMenu-create', {
  params: { id: 'test-item', type: 'normal', title: 'test item', contexts: ['tab'] },
});
const MENU_ITEM = '[data-item-id="test-item"]';
const openMenu = t => t.request('contextMenu-open', { window: t.windowId, tab: t.id('A'), left: 10, top: 10 });

export async function testContextMenu(t) {
  await t.openSidebar();
  await listen(t, 'contextMenu-shown', 'contextMenu-hidden');
  await addMenuItem(t);
  await openMenu(t);
  const shown = await t.waitNotification('contextMenu-shown');
  assert.strictEqual(shown.tab.id, t.id('A'));
  assert.match((await t.waitDom(MENU_ITEM, item => !!item))?.text || '', /test item/);

  await t.request('contextMenu-update', { params: ['test-item', { title: 'updated item' }] });
  await openMenu(t);
  assert.match((await t.waitDom(MENU_ITEM, item => item?.text.includes('updated')))?.text || '', /updated item/);

  await t.click(MENU_ITEM, { button: 0 });
  const clicked = await t.waitNotification('contextMenu-click');
  assert.strictEqual(clicked.info.menuItemId, 'test-item');
  assert.strictEqual(clicked.tab.id, t.id('A'));
  await t.waitNotification('contextMenu-hidden');
}

export async function testContextMenuRemove(t, { type, params }) {
  await t.openSidebar();
  await t.register();
  await addMenuItem(t);
  await t.sleep(300);
  await openMenu(t);
  assert(await t.waitDom(MENU_ITEM, item => !!item), 'added');
  await t.request(type, params ? { params } : {});
  await openMenu(t);
  assert.strictEqual(await t.waitDom(MENU_ITEM, item => !item), null, 'removed');
}
testContextMenuRemove.params = {
  'contextMenu-remove':     { type: 'contextMenu-remove', params: 'test-item' },
  'contextMenu-remove-all': { type: 'contextMenu-remove-all' },
};

// ===== Extra Tab Contents API =====

// extra contents are inserted into shadow trees of containers
const EXTRA_CONTENTS = {
  'tab':            { place: 'tab-front', host: t => `${t.tabSelector('A')} .extra-items-container.front`, tab: 'A' },
  'new tab button': { place: 'new-tab-button', host: () => '.newtab-button .extra-items-container' },
  'tabbar top':     { place: 'tabbar-top', host: () => '#tabbar-top .extra-items-container' },
  'tabbar bottom':  { place: 'tabbar-bottom', host: () => '#tabbar-bottom .extra-items-container' },
};

export async function testExtraContents(t, { key, clearType }) {
  const { place, host, tab } = EXTRA_CONTENTS[key];
  const params = { place, ...(tab ? { tab: t.id(tab) } : {}) };
  await t.openSidebar();
  await t.register();
  const content = () => t.dom(host(t), { shadow: '#test-content' }).then(found => found?.text || null);
  await t.request('set-extra-contents', { ...params, contents: '<span id="test-content">hello</span>' });
  assert.strictEqual(await t.waitFor(content, text => text == 'hello'), 'hello');
  await t.request(clearType, params);
  assert.strictEqual(await t.waitFor(content, text => !text), null);
}
testExtraContents.params = {
  ...Object.fromEntries(Object.keys(EXTRA_CONTENTS).map(key => [key, { key, clearType: 'clear-extra-contents' }])),
  'clear all': { key: 'tab', clearType: 'clear-all-extra-contents' },
};

// "fake-" prefixed types are for addons using the same code for other APIs.
export async function testFakeContextMenuTypes(t) {
  await t.openSidebar();
  await listen(t, 'fake-contextMenu-shown', 'fake-contextMenu-hidden');
  await t.request('fake-contextMenu-create', {
    params: { id: 'test-item', type: 'normal', title: 'test item', contexts: ['tab'] },
  });
  await t.sleep(300);
  await t.request('fake-contextMenu-open', { window: t.windowId, tab: t.id('A'), left: 10, top: 10 });
  assert.strictEqual((await t.waitNotification('fake-contextMenu-shown')).tab.id, t.id('A'));
  assert.match((await t.waitDom(MENU_ITEM, item => !!item))?.text || '', /test item/);

  await t.request('fake-contextMenu-update', { params: ['test-item', { title: 'updated item' }] });
  await openMenu(t);
  assert.match((await t.waitDom(MENU_ITEM, item => item?.text.includes('updated')))?.text || '', /updated item/);

  await t.sleep(1000); // clicks are ignored while the menu is being opened
  await t.click(MENU_ITEM, { button: 0 });
  const clicked = await t.waitNotification('fake-contextMenu-click');
  assert.strictEqual(clicked.info.menuItemId, 'test-item');
  assert.strictEqual(clicked.tab.id, t.id('A'));
  await t.waitNotification('fake-contextMenu-hidden');
}

export async function testFakeContextMenuRemove(t, { type, params }) {
  await t.openSidebar();
  await t.register();
  await t.request('fake-contextMenu-create', { params: { id: 'test-item', title: 'test item', contexts: ['tab'] } });
  await t.sleep(300);
  await openMenu(t);
  assert(await t.waitDom(MENU_ITEM, item => !!item), 'added');
  await t.request(type, params ? { params } : {});
  await openMenu(t);
  assert.strictEqual(await t.waitDom(MENU_ITEM, item => !item), null, 'removed');
}
testFakeContextMenuRemove.params = {
  'fake-contextMenu-remove':     { type: 'fake-contextMenu-remove', params: 'test-item' },
  'fake-contextMenu-remove-all': { type: 'fake-contextMenu-remove-all' },
};

// ===== drag data of extra contents =====

const DRAGGABLE = data => `<span part="draggable" draggable="true" data-drag-data='${JSON.stringify(data)}'>drag</span>`;
const TREE_DROP_TYPE = 'application/x-treestyletab-tree';

async function dragExtraContents(t, data, init) {
  await t.openSidebar();
  await t.register();
  await t.request('set-extra-contents', { place: 'tabbar-bottom', contents: DRAGGABLE(data) });
  await t.sleep(500);
  return t.command('sidebarDrag', {
    windowId: t.windowId,
    selector: '#tabbar-bottom .extra-items-container',
    shadow:   '[part~="draggable"]',
    init,
  });
}

export async function testDragDataOfText(t, { data, init, expected }) {
  const dragged = await dragExtraContents(t, data(), init);
  assert.strictEqual(dragged['text/plain'], expected);
}
testDragDataOfText.params = {
  'one':           { data: () => ({ type: 'text/plain', data: 'one' }), expected: 'one' },
  'array':         { data: () => [{ type: 'text/plain', data: 'one' }], expected: 'one' },
  'default key':   { data: () => ({ default: { type: 'text/plain', data: 'one' }, shift: { type: 'text/plain', data: 'two' } }), expected: 'one' },
  'with modifier': { data: () => ({ default: { type: 'text/plain', data: 'one' }, shift: { type: 'text/plain', data: 'two' } }), init: { shiftKey: true }, expected: 'two' },
};

export async function testDragDataOfTab(t, { asTree, expected }) {
  const dragged = await dragExtraContents(t, { type: 'tab', data: { id: t.id('A'), asTree } });
  const type = Object.keys(dragged).find(type => type.startsWith(TREE_DROP_TYPE));
  assert(type, Object.keys(dragged).join(', '));
  assert.deepStrictEqual(t.names(JSON.parse(dragged[type]).tabs), expected);
}
testDragDataOfTab.params = {
  'single tab': { asTree: false, expected: ['A'] },
  'tree':       { asTree: true, expected: ['A', 'B', 'C', 'D'] },
};

export async function testGetDragData(t) {
  const dragged = await dragExtraContents(t, { type: 'tab', data: { id: t.id('D') } });
  const type = Object.keys(dragged).find(type => type.startsWith('application/x-treestyletab-drag-data;'));
  assert(type, Object.keys(dragged).join(', '));
  const id = type.match(/id=([^;&]+)/)[1];
  const data = await t.request('get-drag-data', { id });
  assert.strictEqual(data['text/plain'], 'about:blank?D');
  assert.match(data['text/x-moz-url'], /^about:blank\?D\n/);
  assert.strictEqual(await t.request('get-drag-data', { id: 'unknown' }), null);
}

// Responses of the target sidebar, while sidebars of other windows also receive
// messages.
export async function testScrollResponses(t, { smooth }) {
  await t.configure({ smoothScrollEnabled: smooth });
  await t.openSidebar();
  const otherWindow = await t.openWindow({});
  await t.device.showSidebar();
  await t.sleep(2000);
  const requests = {
    'position': ['scroll', { window: t.windowId, position: 100 }],
    'delta':    ['scroll', { window: t.windowId, delta: -20 }],
    'tab':      ['scroll', { tab: t.id('39') }],
    'stop':     ['stop-scroll', { window: t.windowId }],
  };
  for (const [label, [type, params]] of Object.entries(requests)) {
    assert.strictEqual(await t.request(type, params), true, label);
    await t.sleep(500);
  }
  assert.strictEqual(await t.request('scroll', { window: otherWindow, position: 0 }), true, 'the other window');
  assert.strictEqual(await t.request('scroll', { window: 999999, position: 0 }), null, 'no such window');
  t.usesActualSidebar = true;
}
testScrollResponses.params = {
  'animated':     { smooth: true },
  'not animated': { smooth: false },
};

export async function testContextMenuOpenResult(t, { type }) {
  await t.openSidebar();
  const otherWindow = await t.openWindow({});
  const open = params => t.request(type, { left: 10, top: 10, ...params });
  assert.strictEqual(await open({ window: t.windowId, tab: t.id('A') }), true, 'window and tab');
  assert.strictEqual(await open({ tab: t.id('A') }), true, 'tab');
  assert.strictEqual(await open({ window: t.windowId }), true, 'window');
  assert.strictEqual(await open({ window: 999999 }), false, 'no such window');
  assert.strictEqual(await open({ window: t.windowId, tab: 999999 }), false, 'no such tab');
  assert.strictEqual(await open({ tab: 999999 }), false, 'only no such tab');
  assert.strictEqual(await open({}), false, 'no target');
  await t.device.hideSidebars();
  await t.sleep(1000);
  assert.strictEqual(await open({ window: otherWindow }), false, 'no sidebar');
}
testContextMenuOpenResult.params = {
  'contextMenu-open':      { type: 'contextMenu-open' },
  'fake-contextMenu-open': { type: 'fake-contextMenu-open' },
};

// Sticky tabs scrolled out are shown at the edges of the tab bar, so dropping on
// them must be handled by their actual positions.
export async function testDropOnStuckTabs(t, { from, to, at, expected }) {
  await t.openSidebar();
  await t.operate('stick-tab', { tab: t.id('Z') });
  await t.operate('stick-tab', { tab: t.id('39') });
  await t.operate('scroll', { window: t.windowId, position: 400 });
  const stuck = name => `.sticky-tabs-container ${t.tabSelector(name)}`;
  for (const name of ['Z', '39']) {
    assert(await t.waitDom(stuck(name), found => !!found?.reachable), `${name} must be stuck`);
  }
  const result = await t.command('sidebarDragAndDrop', {
    windowId: t.windowId,
    from:     `${t.tabSelector(from)} tab-item-substance`,
    to:       `${stuck(to)} tab-item-substance`,
    at,
  });
  assert(result.accepted, 'the tab must be droppable');
  await t.sleep(300);
  await t.settle();
  await t.assertTree(expected);
}
testDropOnStuckTabs.params = {
  'on the top tab':                { from: '20', to: 'Z', at: 0.5, expected: ['Z', 'Z => 20', 'A'] },
  'on the bottom tab':             { from: '20', to: '39', at: 0.5, expected: ['38', '39', '39 => 20'] },
  'below the bottom tab':          { from: '20', to: '39', at: 0.85, expected: ['38', '39', '20'] },
  'the top tab on the bottom tab': { from: 'Z', to: '39', at: 0.5, expected: ['38', '39', '39 => Z'] },
};
