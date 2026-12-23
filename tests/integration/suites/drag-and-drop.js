/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of drag and drop operations with the mouse. Behaviors of the sidebar for
// dropped things are tested in detail with synthesized events, in
// tabs-and-trees/suites/drag-and-drop.js.
import assert from 'assert';
import http from 'http';
import { showShield } from '../input.js';

const TABS = `
  A
  B
  C
`;

export async function testDropTabOnTab(t) {
  await t.openTabs(TABS);
  await t.drag(await t.tabPoint('C'), await t.tabPoint('A'), {
    async whileDragging() {
      assert(await t.dropIndicator(), 'the drop position must be indicated');
    },
  });
  await t.assertTree(`
    A
      C
    B
  `);
}

export async function testDropTabAboveTab(t) {
  await t.openTabs(TABS);
  await t.drag(await t.tabPoint('B'), await t.tabPoint('A', { at: 0.15 }));
  await t.assertTree(`
    B
    A
    C
  `);
}

export async function testDragTabSelectedWithPinnedTab(t) {
  await t.openTabs(`
    P pinned
    Q pinned
  `, { verify: false });
  await t.openTabs(`
    A index=99
    B index=99
    C index=99
    D index=99
  `, { verify: false });
  const current = await t.tabs();
  await t.api('tabs.highlight', {
    windowId: t.windowId,
    // the first one is activated
    tabs:     ['C', 'D', 'Q'].map(name => current.find(tab => tab.id == t.id(name)).index),
    populate: false,
  });
  await t.sleep(500);

  await t.drag(await t.tabPoint('C'), await t.tabPoint('A', { at: 0.15 }));

  const getResult = async () => (await t.tabs())
    .filter(tab => !!t.nameOf(tab.id))
    .map(tab => `${t.nameOf(tab.id)}${tab.pinned ? '!' : ''}${tab.highlighted ? '*' : ''}`)
    .join(' ');
  const expected = 'P! Q! C* D* A B';
  assert.strictEqual(await t.waitFor(getResult, result => result == expected, 5000), expected);
}

// The area to pin tabs appears while a tab is dragged near the top edge of the
// sidebar, in a window without pinned tabs.
export async function testDropTabOnPinDropArea(t) {
  await t.openTabs(TABS);
  // the top edge of the tab bar, above the tabs
  const edge = await t.pointOf('#tabbar', { at: 0.01, reachable: false });
  await t.drag(await t.tabPoint('C'), edge, {
    async whileDragging() {
      await t.sleep(1500);
      // the area is shown only while dragging
      await t.glide(edge, await t.pointOf('#pinned-tabs-container'));
    },
  });

  const getResult = async () => (await t.tabs())
    .filter(tab => !!t.nameOf(tab.id))
    .map(tab => `${t.nameOf(tab.id)}${tab.pinned ? '!' : ''}`)
    .join(' ');
  const expected = 'C! A B';
  assert.strictEqual(await t.waitFor(getResult, result => result == expected, 5000), expected);
}

export async function testDropTabWithControlKey(t) {
  await t.openTabs(TABS);
  const count = (await t.tabs()).length;
  await t.drag(await t.tabPoint('A'), await t.tabPoint('B'), {
    // the key is pressed after dragging is started, because Ctrl-click selects
    // the tab
    async whileDragging() {
      const [x, y] = await t.tabPoint('B');
      await t.keyDown('control');
      await t.moveTo([x - 1, y]);
      await t.sleep(300);
    },
  });
  await t.keyUp('control');
  const tabs = await t.waitFor(() => t.tabs(), tabs => tabs.length > count, 5000);
  const copy = tabs.find(tab => tab.url == 'about:blank?A' && tab.id != t.id('A'));
  assert(copy, 'the tab must be duplicated');
  assert.strictEqual(copy.parentId, t.id('B'));
  assert(!tabs.find(tab => tab.id == t.id('A')).parentId, 'the source is not moved');
}

export async function testDropTreeOnAnotherWindow(t) {
  await t.openTabs(`
    A
      B
    C
  `);
  const sourceWindow = t.windowId;
  await t.placeWindow(sourceWindow, { width: 600 });

  const windowId = await t.openWindow({});
  await t.placeWindow(windowId, { left: 620, width: 600 });
  await t.showSidebar(windowId);
  t.windowId = windowId;
  await t.openTabs('X');
  await t.sleep(500);
  t.windowId = sourceWindow;

  await t.drag(await t.tabPoint('A'), await t.tabPoint('X', { windowId }));
  const find = (tabs, name) => tabs.find(tab => tab.id == t.id(name));
  const tabs = await t.waitFor(
    () => t.command('tabs', {}),
    tabs => find(tabs, 'A')?.windowId == windowId && find(tabs, 'B')?.windowId == windowId,
    5000
  );
  assert.strictEqual(find(tabs, 'A').windowId, windowId);
  assert.strictEqual(find(tabs, 'A').parentId, t.id('X'));
  assert.strictEqual(find(tabs, 'B').parentId, t.id('A'));
  assert.strictEqual(find(tabs, 'C').windowId, sourceWindow);
}

export async function testDropTabOutsideOfWindows(t) {
  await t.openTabs(TABS);
  const sourceWindow = t.windowId;
  await t.placeWindow(sourceWindow, { width: 600 });
  const [x, y, width, height] = await t.inWindow(sourceWindow, `return [win.screenX + win.outerWidth + 100, win.screenY + 100, 300, 300]
    .map(value => Math.round(value * win.devicePixelRatio));`);
  const shield = await showShield({ x, y, width, height });
  try {
    t.processIds.add(shield.processId);
    await t.drag(await t.tabPoint('C'), [x + Math.round(width / 2), y + Math.round(height / 2)]);
    const tab = await t.waitFor(
      async () => (await t.command('tabs', {})).find(tab => tab.id == t.id('C')),
      tab => tab.windowId != sourceWindow,
      5000
    );
    assert.notStrictEqual(tab.windowId, sourceWindow, 'the tab must be moved to a new window');
  }
  finally {
    shield.close();
  }
}

export async function testDropLinkFromWebPage(t) {
  const server = http.createServer((request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=UTF-8' });
    response.end(request.url == '/page' ?
      '<!DOCTYPE html><a href="/dropped" style="display:block;font-size:48px;margin:100px">link</a>' :
      '<!DOCTYPE html>dropped');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    await t.openTabs(TABS, { urls: { A: `${base}/page` } });
    await t.activate('A');
    await t.sleep(1000);
    await t.drag(await t.contentPoint(`${base}/page`, 'a'), await t.tabPoint('C', { at: 0.15 }));
    const url = `${base}/dropped`;
    const dropped = await t.waitFor(
      async () => (await t.tabs()).find(tab => tab.url == url),
      tab => !!tab,
      5000
    );
    assert(dropped, 'the link must be opened in a new tab');
    const indexOf = async name => (await t.tab(name)).index;
    assert(await indexOf('B') < dropped.index && dropped.index < await indexOf('C'), 'at the dropped position');
  }
  finally {
    server.closeAllConnections();
    server.close();
  }
}

export async function testCancelDraggingWithEscapeKey(t) {
  await t.openTabs(TABS);
  await t.drag(await t.tabPoint('C'), await t.tabPoint('A'), {
    async whileDragging() {
      assert(await t.dropIndicator(), 'the drop position must be indicated');
      await t.keyDown('escape');
      await t.keyUp('escape');
      await t.sleep(500);
    },
  });
  await t.assertTree(TABS);
  assert(!await t.dropIndicator(), 'the indicator must disappear');
}

export async function testDropHighlightedTabsInTree(t) {
  await t.openTabs(`
    A
      B
        C
      D
      E
  `);
  await t.activate('B');
  await t.sleep(500);
  const point = await t.tabPoint('D');
  await t.keyDown('control');
  await t.click(point);
  await t.keyUp('control');
  await t.drag(await t.tabPoint('B'), await t.tabPoint('A', { at: 0.15 }));
  await t.assertTree(`
    B
    D
    A
      C
      E
  `);
}

// Sticky tabs scrolled out are shown at the edges of the tab bar, so they must be
// handled by their actual positions.
const STUCK_TEST_TABS = ['Top', ...Array.from({ length: 50 }, (_value, i) => `T${String(i).padStart(2, '0')}`), 'Bottom'];

async function setUpStuckTabs(t, listeningTypes = []) {
  await t.openTabs(STUCK_TEST_TABS.join('\n'));
  await t.listen(listeningTypes);
  await t.request({ type: 'stick-tab', tab: t.id('Top') });
  await t.request({ type: 'stick-tab', tab: t.id('Bottom') });
  await t.request({ type: 'scroll', window: t.windowId, position: 400 });
  for (const name of ['Top', 'Bottom']) {
    await t.waitFor(() => t.dom(`.sticky-tabs-container #tab-${t.id(name)}`), found => !!found?.reachable, 5000);
  }
}

export async function testDropTabOnStuckTab(t, { from, to, at, expected }) {
  await setUpStuckTabs(t);
  await t.drag(await t.tabPoint(from), await t.tabPoint(to, { at }));
  await t.assertTree(expected);
}
testDropTabOnStuckTab.withApiHelper = true;
testDropTabOnStuckTab.params = {
  'on the top tab':       { from: 'T20', to: 'Top', at: 0.5, expected: ['Top', 'Top => T20', 'T19'] },
  'on the bottom tab':    { from: 'T20', to: 'Bottom', at: 0.5, expected: ['T49', 'Bottom', 'Bottom => T20'] },
  'below the bottom tab': { from: 'T20', to: 'Bottom', at: 0.85, expected: ['T49', 'Bottom', 'T20'] },
};

// Pressing a stuck tab scrolls the tab bar to the natural position of the tab, so
// the tab unsticks and its element moves out of the container of stuck tabs. With
// TST alone, a native drag cannot start from the tab if the scroll has already
// finished when the pointer starts moving, but it starts if the pointer moves
// right after pressing. Addons like "TST Auto Sticky Tabs" cancel the scroll by
// replying to "try-scroll-to-activated-tab" for stuck tabs, so with them the drag
// starts even after the button was held for a while.
const isStuck = (t, name) => t.dom(`.sticky-tabs-container #tab-${t.id(name)}`);

export async function testDragFromStuckTab(t, { cancelScroll, afterPress, expected }) {
  if (cancelScroll)
    await t.helper.command('reply', { replies: { 'try-scroll-to-activated-tab': true } });
  await setUpStuckTabs(t, cancelScroll ? ['try-scroll-to-activated-tab'] : []);
  // Pressing an active tab scrolls to it regardless of the reply, so the dragged tab must be inactive.
  await t.activate('T20');
  assert.ok(!await t.dom(`#tab-${t.id('Top')}.active`));
  await t.drag(await t.tabPoint('Top'), await t.tabPoint('Bottom', { at: 0.5 }), {
    afterPress: () => afterPress(t),
  });
  await t.assertTree(expected);
}
testDragFromStuckTab.withApiHelper = true;
testDragFromStuckTab.params = {
  'while the scroll to the tab is running': {
    afterPress: async () => {},
    expected:   ['T49', 'Bottom', 'Bottom => Top'],
  },
  'after the scroll to the tab finished': {
    afterPress: async t => {
      await t.waitFor(() => isStuck(t, 'Top'), found => !found, 5000);
      await t.sleep(500);
    },
    expected: STUCK_TEST_TABS,
  },
  'with an addon canceling the scroll to the tab': {
    cancelScroll: true,
    afterPress:   async t => {
      await t.sleep(1000);
      assert.ok(await isStuck(t, 'Top'));
    },
    expected: ['T49', 'Bottom', 'Bottom => Top'],
  },
};

// Opens tabs A-F, and groups them like "{ P: 'A B' }". "collapsed" is the name of
// a group to be collapsed, with its active tab "activeTab".
async function openTabGroups(t, { groups, collapsed, activeTab }) {
  await t.openTabs('A\nB\nC\nD\nE\nF');
  const groupIds = {};
  for (const [name, members] of Object.entries(groups)) {
    groupIds[name] = await t.api('tabs.group', { tabIds: t.idsOf(members.split(' ')), createProperties: { windowId: t.windowId } });
  }
  if (collapsed) {
    await t.activate(activeTab);
    await t.api('tabGroups.update', groupIds[collapsed], { collapsed: true });
  }
  await t.settle();
  await t.sleep(500);
  return groupIds;
}

// tabs like "A@P", where "P" is the name of the group
async function assertTabGroups(t, groupIds, expected) {
  const getResult = async () => (await t.tabs())
    .filter(tab => !!t.nameOf(tab.id))
    .map(tab => `${t.nameOf(tab.id)}${tab.groupId == -1 ? '' : `@${Object.keys(groupIds).find(name => groupIds[name] == tab.groupId)}`}`)
    .join(' ');
  assert.strictEqual(await t.waitFor(getResult, result => result == expected, 5000), expected);
}

const headerOf = groupId => `#group-${groupId} tab-item-substance`;
const COUNTER = 'tab-item[type="group-collapsed-members-counter"] tab-item-substance';

// A tab outside of the group cannot be dragged to the counter in the same window:
// pressing it activates it like on Firefox, so the counter is hidden.
export async function testDropOnCounterOfCollapsedTabGroup(t, { groups, from, position, expected }) {
  const groupIds = await openTabGroups(t, { groups, collapsed: 'P', activeTab: 'D' });
  const isCollapsed = async () => (await t.api('tabGroups.get', groupIds.P)).collapsed;

  await t.drag(await from(t, groupIds), await t.pointOf(COUNTER), {
    async whileDragging() {
      // long enough to expand items by hovering on them
      await t.sleep(1500);
      assert(await isCollapsed(), 'the group must not be expanded by hovering');
      const indicator = await t.dropIndicator();
      assert.strictEqual(indicator?.attributes.type, 'group-collapsed-members-counter');
      assert.strictEqual(indicator.attributes[t.k.kDROP_POSITION], position);
    },
  });

  await assertTabGroups(t, groupIds, expected);
  assert(await isCollapsed(), 'the group must be kept collapsed');
}
testDropOnCounterOfCollapsedTabGroup.params = {
  'the active tab of the group': {
    groups:   { P: 'C D E' },
    from:     t => t.tabPoint('D'),
    position: 'self',
    expected: 'A B C@P E@P D@P F',
  },
  'a tab group': {
    groups:   { G: 'A B', P: 'C D E' },
    from:     (t, groupIds) => t.pointOf(headerOf(groupIds.G)),
    // TST calculates the position of the counter from its group
    position: 'after',
    expected: 'C@P D@P E@P A@G B@G F',
  },
};

export async function testDropTabFromAnotherWindowOnCounter(t) {
  const groupIds = await openTabGroups(t, { groups: { P: 'C D E' }, collapsed: 'P', activeTab: 'D' });
  const destination = t.windowId;
  await t.placeWindow(destination, { width: 600 });

  const source = await t.openWindow({});
  await t.placeWindow(source, { left: 620, width: 600 });
  await t.showSidebar(source);
  t.windowId = source;
  await t.openTabs('X\nY');
  await t.sleep(500);
  const from = await t.tabPoint('X');
  t.windowId = destination;

  await t.drag(from, await t.pointOf(COUNTER, { windowId: destination }), {
    async whileDragging() {
      const indicator = await t.dropIndicator(destination);
      assert.strictEqual(indicator?.attributes[t.k.kDROP_POSITION], 'self');
    },
  });

  await assertTabGroups(t, groupIds, 'A B C@P D@P E@P X@P F');
  assert((await t.api('tabGroups.get', groupIds.P)).collapsed, 'the group must be kept collapsed');
}

export async function testDropTabFromTabBarOnCounter(t) {
  const groupIds = await openTabGroups(t, { groups: { P: 'C D E' }, collapsed: 'P', activeTab: 'D' });
  const destination = t.windowId;
  await t.placeWindow(destination, { width: 600 });

  const source = await t.openWindow({});
  await t.placeWindow(source, { left: 620, width: 600 });
  t.windowId = source;
  await t.openTabs('X\nY');
  await t.activate('X');
  t.windowId = destination;
  // TST finds the dragged tab by its URL
  await t.inWindow(source, `win.gBrowser.selectedBrowser.loadURI(Services.io.newURI('data:text/plain,native'), {
    triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
  });`);
  await t.sleep(1000);

  const from = await t.inWindow(source, `const rect = win.gBrowser.selectedTab.getBoundingClientRect();
    return [win.mozInnerScreenX + rect.x + (rect.width / 2), win.mozInnerScreenY + rect.y + (rect.height / 2)]
      .map(value => Math.round(value * win.devicePixelRatio));`);
  await t.drag(from, await t.pointOf(COUNTER, { windowId: destination }));

  await assertTabGroups(t, groupIds, 'A B C@P D@P E@P X@P F');
}

export async function testDropTabGroupAboveAnotherTabGroup(t) {
  const groupIds = await openTabGroups(t, { groups: { P: 'A B', H: 'C D', G: 'E F' } });
  await t.drag(await t.pointOf(headerOf(groupIds.G)), await t.pointOf(headerOf(groupIds.H), { at: 0.15 }));
  await assertTabGroups(t, groupIds, 'A@P B@P E@G F@G C@H D@H');
}
