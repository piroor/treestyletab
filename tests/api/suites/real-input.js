/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// APIs caused by operations of users, tested with real mouse and key events on the
// actual sidebar.
import assert from 'assert';
import { nameFirstTab } from '../helpers.js';

export const windowParams = { width: 800, height: 600 };

const EVENT_TYPES = [
  'clicked', 'dblclicked', 'mousedown', 'mouseup', 'keydown', 'keyup',
  'input', 'change', 'focus', 'blur',
  'compositionstart', 'compositionupdate', 'compositionend',
].map(type => `extra-contents-${type}`);

const FIELDS = `
  <input type="text" part="field" style="width: 100px; height: 24px">
  <input type="checkbox" part="check" style="width: 24px; height: 24px">
  <span part="label" style="display: inline-block; width: 60px; height: 24px">label</span>
`;

// Z (the initial tab, active), A, B
export async function setup(t) {
  await t.openTabs(`
    A
    B
  `);
  await nameFirstTab(t);
  t.usesActualSidebar = true;
  await t.device.showSidebar();
  assert(await t.waitFor(() => t.dom('#tabbar').catch(() => null), found => !!found, 10000),
         'the sidebar must be shown');
  await t.sleep(1000);
}

const BOTTOM = '#tabbar-bottom .extra-items-container';

const KEYS = { Control: '', Shift: '', Tab: '', Enter: '' };
const down = key => ({ type: 'keyDown', value: KEYS[key] || key });
const up = key => ({ type: 'keyUp', value: KEYS[key] || key });

// Clicks the element in the actual sidebar. "shadow" is a selector in the shadow
// root of the element.
async function realClick(t, selector, { shadow, button = 0, count = 1, ctrlKey = false } = {}) {
  const found = await t.waitFor(() => t.dom(selector, { shadow }), found => !!found && found.height > 0, 5000);
  assert(found, `no element: ${selector} ${shadow || ''}`);
  const base = await t.device.sidebarPosition();
  const click = [{ type: 'pointerDown', button }, { type: 'pointerUp', button }];
  const pointer = [
    { type: 'pointerMove', duration: 0, x: Math.round(base.x + found.center.x), y: Math.round(base.y + found.center.y) },
    ...Array.from({ length: count }, () => click).flat(),
  ];
  const sources = [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions: pointer }];
  if (ctrlKey) {
    // Control is pressed while the whole operation of the pointer
    const pause = { type: 'pause', duration: 0 };
    pointer.unshift(pause);
    pointer.push(pause);
    sources.push({ type: 'key', id: 'keyboard', actions: [down('Control'), ...pointer.slice(2).map(() => pause), up('Control')] });
  }
  await t.device.performActions(sources);
  await t.sleep(500);
}

async function type(t, ...keys) {
  await t.device.performActions([{
    type:    'key', id:      'keyboard',
    // "A+B" means B pressed with A
    actions: keys.flatMap(key => {
      const combination = key.split('+');
      return [...combination.map(down), ...combination.reverse().map(up)];
    }),
  }]);
  await t.sleep(500);
}

async function insertFields(t, { listeningTypes = EVENT_TYPES, place = 'tabbar-bottom', tab, contents = FIELDS } = {}) {
  await t.register({ listeningTypes });
  await t.request('set-extra-contents', { place, tab, contents });
  await t.sleep(500);
  await t.clearNotifications();
}

const field = (t, part, options) => realClick(t, BOTTOM, { shadow: `[part~="${part}"]`, ...options });

const received = async (t, type) => t.notificationsOf(`extra-contents-${type}`);
const pick = (message, keys) => Object.fromEntries(keys.map(key => [key, message[key]]));

export async function testMouseEventsOnExtraContents(t) {
  await insertFields(t);
  await field(t, 'label');
  for (const type of ['mousedown', 'mouseup', 'clicked']) {
    const [message] = await received(t, type);
    assert(message, `"extra-contents-${type}" must be sent`);
    assert.deepStrictEqual(pick(message, ['targetType', 'originalTargetPart', 'button', 'window', 'windowId', 'ctrlKey', 'shiftKey']), {
      targetType:         'tabbar-bottom',
      originalTargetPart: 'label',
      button:             0,
      window:             t.windowId,
      windowId:           t.windowId,
      ctrlKey:            false,
      shiftKey:           false,
    }, type);
    assert.match(message.originalTarget, /^<span [^>]*>label<\/span>$/, type);
  }
}

export async function testDoubleClickOnExtraContents(t) {
  await insertFields(t);
  await field(t, 'label', { count: 2 });
  assert((await received(t, 'dblclicked')).length > 0, '"extra-contents-dblclicked" must be sent');
}

export async function testMouseEventOnExtraContentsOfTab(t, { cancel }) {
  await t.activate('A');
  // Contents on a tab must be narrow: ones wrapped to the next line go out of
  // the tab, depending on the width of the sidebar. And its center must not be
  // near the top of the tab, where the (maybe invisible) marker of the container
  // receives clicks.
  await insertFields(t, {
    place:    'tab-front',
    tab:      t.id('B'),
    contents: '<span part="label" style="display: inline-block; width: 24px; height: 30px">x</span>',
  });
  if (cancel)
    await t.reply({ 'extra-contents-mousedown': true });
  await realClick(t, `${t.tabSelector('B')} .extra-items-container.front`, { shadow: '[part~="label"]' });
  const [message] = await received(t, 'mousedown');
  assert(message, '"extra-contents-mousedown" must be sent');
  assert.strictEqual(message.targetType, 'tab');
  assert.strictEqual(message.tab?.id, t.id('B'));
  await t.sleep(500);
  assert.strictEqual(await t.activeName(t.windowId), cancel ? 'A' : 'B', 'the default action of TST');
}
testMouseEventOnExtraContentsOfTab.params = {
  'allowed':  { cancel: false },
  'canceled': { cancel: true },
};

export async function testKeyboardAndFieldEventsOnExtraContents(t) {
  await insertFields(t);
  await field(t, 'field');
  assert((await received(t, 'focus')).length > 0, '"extra-contents-focus" must be sent');
  await t.clearNotifications();

  await type(t, 'a', 'b');
  const keys = ['key', 'fieldValue', 'ctrlKey', 'shiftKey', 'repeat', 'location', 'isComposing', 'targetType'];
  const common = { ctrlKey: false, shiftKey: false, repeat: false, location: 0, isComposing: false, targetType: 'tabbar-bottom' };
  assert.deepStrictEqual((await received(t, 'keydown')).map(message => pick(message, keys)), [
    { ...common, key: 'a', fieldValue: '' },
    { ...common, key: 'b', fieldValue: 'a' },
  ]);
  assert.deepStrictEqual((await received(t, 'keyup')).map(message => message.key), ['a', 'b']);
  assert.deepStrictEqual(
    (await received(t, 'input')).map(message => pick(message, ['fieldValue', 'data', 'inputType'])),
    [
      { fieldValue: 'a', data: 'a', inputType: 'insertText' },
      { fieldValue: 'ab', data: 'b', inputType: 'insertText' },
    ]
  );

  await t.clearNotifications();
  await type(t, 'Shift+c', 'Control+a');
  const keydowns = (await received(t, 'keydown')).map(message => pick(message, ['key', 'ctrlKey', 'shiftKey']));
  assert(keydowns.some(event => event.shiftKey), JSON.stringify(keydowns));
  assert(keydowns.some(event => event.ctrlKey), JSON.stringify(keydowns));

  await t.clearNotifications();
  await field(t, 'label');
  assert.strictEqual((await received(t, 'blur')).length, 1, '"extra-contents-blur" must be sent');
}

export async function testCompositionEventsOnExtraContents(t) {
  await insertFields(t);
  await field(t, 'field');
  await t.clearNotifications();
  await t.device.compose('あ');
  await t.sleep(500);
  for (const type of ['compositionstart', 'compositionupdate', 'compositionend']) {
    assert((await received(t, type)).length > 0, `"extra-contents-${type}" must be sent`);
  }
  assert.deepStrictEqual((await received(t, 'compositionend'))[0].data, 'あ');
  assert((await received(t, 'input')).some(message => message.isComposing));
}

export async function testChangeOfTextFieldOnExtraContents(t) {
  await insertFields(t);
  await field(t, 'field');
  await type(t, 'a');
  await field(t, 'label');
  assert.strictEqual((await received(t, 'change'))[0]?.fieldValue, 'a');
}

export async function testCheckboxOnExtraContents(t) {
  await insertFields(t);
  await field(t, 'check');
  const [changed] = await received(t, 'change');
  assert.strictEqual(changed?.fieldChecked, true);
}

export async function testFieldCheckedOnExtraContents(t) {
  await insertFields(t);
  await field(t, 'check');
  await t.clearNotifications();
  await field(t, 'check');
  // the state before the click is notified
  assert.strictEqual((await received(t, 'clicked'))[0]?.fieldChecked, true);
}

export async function testSetExtraContentsPropertiesAndFocus(t) {
  await insertFields(t);
  await field(t, 'field');
  // keeps the focus in the sidebar, but out of the field
  await field(t, 'label');
  await t.request('set-extra-contents-properties', { place: 'tabbar-bottom', part: 'field', properties: { value: 'preset' } });
  await t.clearNotifications();
  await t.request('focus-to-extra-contents', { place: 'tabbar-bottom', part: 'field' });
  await t.sleep(500);
  assert.strictEqual((await received(t, 'focus'))[0]?.fieldValue, 'preset');
  await type(t, 'x');
  assert.strictEqual((await received(t, 'input'))[0]?.data, 'x');
}

// ===== context menu =====
// Items added by other addons are in the emulated menu of TST, opened with
// Control+right click. The native menu is opened with just a right click.

const addMenuItem = t => t.request('contextMenu-create', {
  params: { id: 'real-item', title: 'real item', contexts: ['tab'] },
});
const MENU_ITEM = '[data-item-id="real-item"]';

async function selectEmulatedMenuItem(t, selector, options) {
  await realClick(t, selector, { button: 2, ctrlKey: true, ...options });
  await realClick(t, MENU_ITEM);
}

export async function testContextMenuClickByUser(t) {
  await t.register({ listeningTypes: ['contextMenu-shown', 'contextMenu-hidden'] });
  await addMenuItem(t);
  await t.sleep(500);
  await t.clearNotifications();
  await selectEmulatedMenuItem(t, `${t.tabSelector('B')} tab-item-substance`);
  const clicked = await t.waitNotification('contextMenu-click');
  assert.strictEqual(clicked.info.menuItemId, 'real-item');
  assert.strictEqual(clicked.tab?.id, t.id('B'));
  assert.strictEqual((await t.waitNotification('contextMenu-shown')).tab?.id, t.id('B'));
  await t.waitNotification('contextMenu-hidden');
}

const tabButton = tab => `<span part="tab-button" data-tab-id="${tab}" style="display: inline-block; width: 60px; height: 24px">button</span>`;

async function insertTabButton(t) {
  await t.register();
  await t.request('set-extra-contents', { place: 'tabbar-bottom', contents: tabButton(t.id('A')) });
  await t.sleep(500);
  await t.clearNotifications();
}

export async function testEmulatedContextMenuOnExtraContentsForTab(t) {
  await insertTabButton(t);
  await addMenuItem(t);
  await selectEmulatedMenuItem(t, BOTTOM, { shadow: '[part~="tab-button"]' });
  assert.strictEqual((await t.waitNotification('contextMenu-click')).tab?.id, t.id('A'));
}

// Selects an item of the native context menu opened on the sidebar.
const activateNativeMenuItem = (t, id) => t.device.call('WebDriver:ExecuteAsyncScript', {
  script: `const [id, done] = arguments;
    const win = Services.wm.getMostRecentWindow('navigator:browser');
    const popup = win.SidebarController.browser.contentDocument.getElementById('contentAreaContextMenu');
    let tries = 0;
    const tryActivate = () => {
      const item = Array.from(popup.querySelectorAll('menuitem')).find(item => item.id.endsWith(id));
      if (!item) {
        if (++tries > 50) {
          popup.hidePopup();
          return done('no menu item: ' + Array.from(popup.querySelectorAll('menuitem'), item => item.id).join(' ').slice(0, 800));
        }
        return win.setTimeout(tryActivate, 100);
      }
      item.doCommand();
      popup.hidePopup();
      done(null);
    };
    tryActivate();`,
  args: [id],
}).then(({ value: error }) => assert.strictEqual(error, null));

export async function testNativeContextMenuOnExtraContentsForTab(t) {
  await insertTabButton(t);
  await realClick(t, BOTTOM, { shadow: '[part~="tab-button"]', button: 2 });
  await activateNativeMenuItem(t, 'context_closeTab');
  await t.waitFor(() => t.tabs(), tabs => !tabs.some(tab => tab.id == t.id('A')), 5000);
  assert.deepStrictEqual((await t.tabs()).map(tab => tab.id == t.id('A')).filter(Boolean), [], 'the tab must be closed');
}

// ===== SubPanel API =====

async function registerSubPanel(t) {
  await t.register({
    subPanel: { title: 'test panel', url: await t.helper.command('panelURL') },
  });
  const state = await t.waitFor(() => t.helper.command('panel'), state => state.loadedCount > 0, 5000);
  assert(state.loadedCount > 0, 'the sub panel must be loaded');
  await t.sleep(500);
}

export async function testSubPanelIsRemovedOnUnregistration(t) {
  await registerSubPanel(t);
  const source = () => t.dom('#subpanel').then(found => found?.src);
  assert.match(await source(), /^moz-extension:.+\/panel\.html(\?|$)/);
  await t.request('unregister-self');
  assert.doesNotMatch(await t.waitFor(source, source => !/panel.html/.test(source), 5000) || '', /panel.html/);
}

// The sub panel asks to override the context when the right button is pressed.
// It is sent before the click here, because the menu is opened immediately by
// the emulated event.
export async function testOverrideContextFromSubPanel(t) {
  await registerSubPanel(t);
  await t.request('override-context', { context: 'tab', tabId: t.id('A'), windowId: t.windowId });
  await t.sleep(500);
  await realClick(t, '#subpanel', { button: 2 });
  await activateNativeMenuItem(t, 'grouped:closeTree');
  const exists = async () => (await t.tabs()).some(tab => tab.id == t.id('A'));
  assert.strictEqual(await t.waitFor(exists, exists => !exists, 5000), false, 'the tab must be closed');
}
// This fails sometimes after other tests in the same Firefox, by unknown reason.
testOverrideContextFromSubPanel.freshDevice = true;

export async function testContextMenuItemForSubPanel(t) {
  await registerSubPanel(t);
  await t.request('contextMenu-create', {
    params: { id: 'panel-item', title: 'panel item', contexts: ['tab'], viewTypes: ['sidebar'] },
  });
  await t.sleep(500);
  await t.request('override-context', { context: 'tab', tabId: t.id('A'), windowId: t.windowId });
  await t.sleep(500);
  await t.clearNotifications();
  await realClick(t, '#subpanel', { button: 2 });
  await activateNativeMenuItem(t, 'panel-item');
  const clicked = await t.waitNotification('contextMenu-click');
  assert.strictEqual(clicked.info.menuItemId, 'panel-item');
  assert.strictEqual(clicked.tab?.id, t.id('A'));
}

// ===== other features of sub pages =====

export async function testExtraContentsPlaceOfTab(t, { place, container }) {
  await t.register();
  await t.request('set-extra-contents', {
    place,
    tab:      t.id('A'),
    contents: '<span part="mark">mark</span>',
    style:    '[part~="%EXTRA_CONTENTS_PART%"][part~="mark"] { display: inline-block; height: 17px; overflow: hidden; }',
  });
  const mark = await t.waitDom(`${t.tabSelector('A')} .extra-items-container.${container}`,
                               found => found?.height > 0, { shadow: '[part~="mark"]' });
  assert.strictEqual(Math.round(mark?.height), 17, 'the style with the placeholder must be applied');
}
testExtraContentsPlaceOfTab.params = Object.fromEntries(['indent', 'above', 'behind', 'front', 'below']
  .map(container => [`tab-${container}`, { place: `tab-${container}`, container }]));

export async function testHeightOfSubPanel(t, { key }) {
  await t.register({
    subPanel: { title: 'test panel', url: await t.helper.command('panelURL'), [key]: 123 },
  });
  const panel = await t.waitDom('#subpanel', found => Math.round(found?.height) == 123);
  assert.strictEqual(Math.round(panel.height), 123);
}
testHeightOfSubPanel.params = {
  initialHeight: { key: 'initialHeight' },
  fixedHeight:   { key: 'fixedHeight' },
};

// The height is limited by the height of the window, for example after the window
// is shrunk. Resizing starts from the height actually shown, but the original
// height is kept if the pointer isn't moved.
export async function testResizeSubPanelLimitedByWindow(t, { moved }) {
  await t.register({
    subPanel: { title: 'test panel', url: await t.helper.command('panelURL'), initialHeight: 5000 },
  });
  const height = async () => Math.round((await t.dom('#subpanel'))?.height);
  await t.waitFor(height, height => height > 100, 5000);
  await t.sleep(500);
  const before = await height();
  const { center } = await t.dom('#subpanel-header');
  const base = await t.device.sidebarPosition();
  const x = Math.round(base.x + center.x);
  const y = Math.round(base.y + center.y);
  await t.device.performActions([{
    type:       'pointer',
    id:         'mouse',
    parameters: { pointerType: 'mouse' },
    actions:    [
      { type: 'pointerMove', duration: 0, x, y },
      { type: 'pointerDown', button: 0 },
      { type: 'pointerMove', duration: 200, x, y: y + moved },
      { type: 'pointerUp', button: 0 },
    ],
  }]);
  assert.strictEqual(await t.waitFor(height, height => height == before - moved, 3000), before - moved);
  // the height is saved when the button is released
  const savedHeight = await t.waitFor(
    async () => Math.round(await t.command('getConfig', { key: 'lastSubPanelHeight' })),
    height => height > 0,
    3000
  );
  assert.strictEqual(savedHeight, moved ? before - moved : 5000);
}
testResizeSubPanelLimitedByWindow.params = {
  'dragged': { moved: 40 },
  'clicked': { moved: 0 },
};

// ===== switching tabs with the keyboard =====

// Switches tabs with Control+Tab, with the focus in the sidebar. Control is
// released after a while.
async function switchTabs(t, { count = 1, hold = 1500 } = {}) {
  await t.request('set-extra-contents', { place: 'tabbar-bottom', contents: FIELDS });
  await t.sleep(500);
  await field(t, 'field');
  await t.clearNotifications();
  const tab = [down('Tab'), up('Tab'), { type: 'pause', duration: 500 }];
  await t.device.performActions([{
    type:    'key', id:      'keyboard',
    actions: [
      down('Control'),
      { type: 'pause', duration: 200 },
      ...Array.from({ length: count }, () => tab).flat(),
      { type: 'pause', duration: hold },
      up('Control'),
    ],
  }]);
  await t.settle({ quiet: 500 });
}

// Z (active), A (collapsed) > B
async function prepareCollapsedTree(t, type, cancel) {
  await t.register({ listeningTypes: [type] });
  await t.operate('attach', { parent: t.id('A'), child: t.id('B') });
  await t.operate('collapse-tree', { tab: t.id('A') });
  if (cancel)
    await t.reply({ [type]: true });
}

export async function testTryExpandTreeFromKeyboard(t, { type, count, skip, child }) {
  await t.configure({ skipCollapsedTabsForTabSwitchingShortcuts: skip });
  await prepareCollapsedTree(t, type);
  await switchTabs(t, { count });
  const message = (await t.notificationsOf(type))[0];
  assert(message, `"${type}" must be sent: ${JSON.stringify((await t.tabs()).map(tab => [tab.id, tab.active]))}`);
  assert.strictEqual(message.tab.id, t.id(child ? 'B' : 'A'));
}
testTryExpandTreeFromKeyboard.params = {
  'long press of Ctrl':   { type: 'try-expand-tree-from-long-press-ctrl-key', count: 1, skip: false },
  'collapsed descendant': { type: 'try-redirect-focus-from-collaped-tab', count: 2, skip: true, child: true },
};

// Tabs opened or closed after a switching must not disturb the next one.
export async function testTabSwitchingAfterTabsAreChanged(t) {
  const type = 'try-expand-tree-from-long-press-ctrl-key';
  await t.configure({ skipCollapsedTabsForTabSwitchingShortcuts: false });
  await prepareCollapsedTree(t, type);
  await switchTabs(t);
  assert((await t.notificationsOf(type)).length > 0, 'the first switching');
  await t.open('C', { url: 'about:blank?C', active: false });
  await t.settle();
  await switchTabs(t);
  assert((await t.notificationsOf(type)).length > 0, 'after a tab is opened');
}

const END_OF_SWITCHING = 'try-expand-tree-from-end-tab-switch';

// Switching tabs moves the focus to the web page, so this returns the focus to
// the sidebar before Control is released.
export async function testEndOfTabSwitchingOnSidebar(t) {
  await t.configure({
    skipCollapsedTabsForTabSwitchingShortcuts: true,
    autoCollapseExpandSubtreeOnSelect:         true,
  });
  await prepareCollapsedTree(t, END_OF_SWITCHING);
  await t.request('set-extra-contents', { place: 'tabbar-bottom', contents: FIELDS });
  await t.sleep(500);
  await field(t, 'field');
  await t.clearNotifications();
  const keys = (...actions) => t.device.performActions([{ type: 'key', id: 'keyboard', actions }], { release: false });
  await keys(down('Control'), { type: 'pause', duration: 200 }, down('Tab'), up('Tab'));
  await t.sleep(1000);
  await field(t, 'field');
  await keys(up('Control'));
  const message = await t.waitNotification(END_OF_SWITCHING);
  assert.strictEqual(message.tab.id, t.id('A'));
}

// Keys pressed on web pages are detected with the permission to access all sites.
export async function testTryExpandTreeFromEndOfTabSwitching(t, { startOnSidebar }) {
  await t.device.grantPermissions([], ['<all_urls>']);
  await t.configure({
    skipCollapsedTabsForTabSwitchingShortcuts: true,
    autoCollapseExpandSubtreeOnSelect:         true,
  });
  const names = ['P', 'Q', 'R'];
  await t.openTabs(`
    P
    Q
      R
  `, { urls: Object.fromEntries(names.map(name => [name, t.secretUrl(name)])), verify: false });
  await t.sleep(2000); // wait until pages are loaded and the script is injected
  await t.register({ listeningTypes: ['try-expand-tree-from-end-tab-switch'] });
  await t.operate('collapse-tree', { tab: t.id('Q') });
  await t.activate('P');
  await t.sleep(1000);
  if (startOnSidebar) {
    await t.request('set-extra-contents', { place: 'tabbar-bottom', contents: FIELDS });
    await t.sleep(500);
    await field(t, 'field');
  }
  else {
    const { x, y } = await t.device.contentPosition();
    await t.device.performActions([{
      type:       'pointer', id:         'mouse', parameters: { pointerType: 'mouse' },
      actions:    [{ type: 'pointerMove', duration: 0, x, y }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }],
    }]);
  }
  await t.clearNotifications();
  await t.device.performActions([{
    type:    'key', id:      'keyboard',
    actions: [down('Control'), { type: 'pause', duration: 200 }, down('Tab'), up('Tab'), { type: 'pause', duration: 1500 }, up('Control')],
  }]);
  const message = await t.waitNotification('try-expand-tree-from-end-tab-switch');
  assert.strictEqual(message.tab.id, t.id('Q'));
}
testTryExpandTreeFromEndOfTabSwitching.params = {
  'keys pressed on a web page':                   { startOnSidebar: false },
  'pressed on the sidebar, released on the page': { startOnSidebar: true },
};
testTryExpandTreeFromEndOfTabSwitching.freshDevice = true;

// ===== the blank area of the tab bar =====

// the default action of a middle click on the blank area is opening a new tab
export async function testCancelTabbarClick(t, { type, cancel }) {
  await t.register({ listeningTypes: [type] });
  await t.reply({ [type]: cancel });
  await t.clearNotifications();
  const count = (await t.tabs()).length;
  await realClick(t, '#tabbar', { button: 1 });
  await t.waitNotification(type);
  await t.settle({ quiet: 1000 });
  assert.strictEqual((await t.tabs()).length - count, cancel ? 0 : 1);
}
testCancelTabbarClick.params = {
  'allowed':            { type: 'tabbar-mousedown', cancel: false },
  'canceled mousedown': { type: 'tabbar-mousedown', cancel: true },
  'canceled mouseup':   { type: 'tabbar-mouseup', cancel: true },
  'canceled click':     { type: 'tabbar-clicked', cancel: true },
};

// ===== context menu for bookmarks =====

// Items of the addon providing the sub panel are available on it.
export async function testContextMenuItemForBookmarkOnSubPanel(t) {
  const bookmark = await t.api('bookmarks.create', { title: 'target bookmark', url: 'about:blank?bookmark' });
  await registerSubPanel(t);
  await t.request('contextMenu-create', {
    params: { id: 'bookmark-item', title: 'bookmark item', contexts: ['bookmark'], viewTypes: ['sidebar'] },
  });
  await t.sleep(500);
  await t.request('override-context', { context: 'bookmark', bookmarkId: bookmark.id, windowId: t.windowId });
  await t.sleep(500);
  await t.clearNotifications();
  await realClick(t, '#subpanel', { button: 2 });
  await activateNativeMenuItem(t, 'bookmark-item');
  const clicked = await t.waitNotification('contextMenu-click');
  assert.strictEqual(clicked.info.menuItemId, 'bookmark-item');
  assert.strictEqual(clicked.info.bookmarkId, bookmark.id);
}
// Same to testOverrideContextFromSubPanel, this fails after other tests.
testContextMenuItemForBookmarkOnSubPanel.freshDevice = true;

// "data-bookmark-id" opens the context menu of the bookmark. It has the command
// of TST for folders.
export async function testContextMenuForBookmarkOnExtraContents(t) {
  await t.configure({ context_openAllBookmarksWithStructure: true });
  const folder = await t.api('bookmarks.create', { title: 'target folder' });
  await t.api('bookmarks.create', { parentId: folder.id, title: 'child', url: 'about:blank?child-of-folder' });
  await t.register();
  await t.request('set-extra-contents', {
    place:    'tabbar-bottom',
    contents: `<span part="bookmark" data-bookmark-id="${folder.id}" style="display: inline-block; width: 60px; height: 24px">bookmark</span>`,
  });
  await t.sleep(500);
  await realClick(t, BOTTOM, { shadow: '[part~="bookmark"]', button: 2 });
  await activateNativeMenuItem(t, 'openAllBookmarksWithStructure');
  const opened = async () => (await t.tabs()).some(tab => tab.url == 'about:blank?child-of-folder');
  assert(await t.waitFor(opened, opened => opened, 5000), 'the bookmark in the folder must be opened');
}
testContextMenuForBookmarkOnExtraContents.freshDevice = true;

// Messages are received by all sidebars, and the response must be given by the
// target one.
export async function testResponsesWithActualSidebarsOfTwoWindows(t) {
  await t.register();
  const first = t.windowId;
  const second = await t.openWindow({});
  await t.device.showSidebar();
  for (const windowId of [first, second]) {
    assert(await t.waitFor(
      () => t.send({ type: t.k.kCOMMAND_PING_TO_SIDEBAR, windowId }).catch(() => null),
      pong => !!pong,
      10000
    ), `the sidebar of the window ${windowId} must be shown`);
  }
  await t.sleep(1000);
  for (const windowId of [first, second]) {
    assert.strictEqual(await t.request('scroll', { window: windowId, position: 0 }), true, `scroll ${windowId}`);
    assert.strictEqual(await t.request('stop-scroll', { window: windowId }), true, `stop-scroll ${windowId}`);
  }
}
