/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of the appearance of the sidebar. The sidebar page is opened in another
// window, instead of the actual sidebar.
import assert from 'assert';

export const windowParams = { width: 800, height: 500 };

export async function setup(t) {
  await t.openWindow({
    url:    `${t.k.kSHORTHAND_URIS.tabbar}?windowId=${t.windowId}`,
    type:   'popup',
    width:  600,
    height: 500,
  });
  const pong = await t.waitFor(
    () => t.send({ type: t.k.kCOMMAND_PING_TO_SIDEBAR, windowId: t.windowId }).catch(() => null),
    pong => !!pong,
    5000
  );
  assert(pong, 'failed to initialize sidebar within 5 sec');
}

const getRect = (t, params) => t.send({ type: t.k.kCOMMAND_GET_RECT, windowId: t.windowId, ...params });

export async function testMaxFaviconizedPinnedTabsInOneRow(t) {
  await t.configure({
    faviconizePinnedTabs:             true,
    maxFaviconizedPinnedTabsInOneRow: 0,
  });
  await t.openTabs('ABCDEFG'.split('').map(name => `${name} pinned`).join('\n'), { verify: false });

  const getAllRect = () => getRect(t, {
    startBefore: 'tab-item:nth-child(1).pinned',
    endAfter:    'tab-item:nth-child(7).pinned',
  });
  const { width } = await getRect(t, { selector: 'tab-item:nth-child(1).pinned' });
  const assertColumns = async (columns, message) => {
    const rect = await t.waitFor(getAllRect, rect => rect.width == width * columns);
    assert.strictEqual(rect.width, width * columns, message);
  };
  await assertColumns(7, 'all pinned tabs should be shown in a row');

  for (const [value, columns] of [[1, 1], [2, 2], [3, 3], [-1, 7]]) {
    await t.configure({ maxFaviconizedPinnedTabsInOneRow: value });
    await assertColumns(columns, `${columns} pinned tab(s) should be shown in a row for ${value}`);
  }
}

export async function testTabbarOverflow(t) {
  const isOverflow = async () => !!await getRect(t, { selector: '#normal-tabs-container.overflow' });
  await t.settle();
  assert.strictEqual(await isOverflow(), false, 'initially the tab bar should not be overflowed');

  // A > B > C > ... > Z
  await t.openTabs('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
    .map((name, depth) => `${'  '.repeat(depth)}${name}`)
    .join('\n'));
  assert(await t.waitFor(isOverflow, overflow => overflow),
         'the tab bar should be overflowed for many tabs');

  await t.collapse('A');
  assert.strictEqual(await t.waitFor(isOverflow, overflow => !overflow), false,
                     'the tab bar should not be overflowed after the tree is collapsed');
}

// Firefox disables "Save and close group" for a group with only blank tabs.
export async function testSaveButtonOfTabGroupMenu(t, { urls, disabled }) {
  await t.configure({ tabGroupMenuPanelRenderIn: t.k.kIN_CONTENT_PANEL_RENDER_IN_SIDEBAR });
  await t.openTabs(`
    A
    B
  `, {
    urls:   Object.fromEntries(['A', 'B'].map((name, i) => [name, urls[i].replace('page', `${t.origin}/?${name}`)])),
    verify: false,
  });
  await t.sleep(1000); // wait until they are loaded
  const groupId = await t.api('tabs.group', { tabIds: t.idsOf(['A', 'B']), createProperties: { windowId: t.windowId } });
  const dom = (selector, events) => t.command('sidebarDom', { windowId: t.windowId, selector, events });
  const group = `#group-${groupId} tab-item-substance`;
  assert(await t.waitFor(() => dom(group), found => !!found), 'the group must be shown');
  await t.settle();
  await dom(group, [{ type: 'contextmenu', init: { button: 2 } }]);

  const button = '#tabGroupContextMenuRoot .tabGroupEditor_saveAndCloseGroup';
  const found = await t.waitFor(() => dom(button), found => found?.height > 0);
  assert(found?.height > 0, 'the button must be shown');
  await t.sleep(500);
  assert.equal(!!await dom(`${button}[disabled]`), disabled);
}
testSaveButtonOfTabGroupMenu.params = {
  'pages':              { urls: ['page', 'page'], disabled: false },
  'a page and a blank': { urls: ['page', 'about:blank'], disabled: false },
  'blank tabs':         { urls: ['about:blank', 'about:blank'], disabled: true },
};

export async function testUpdateOverflowOfMultipleLabels(t) {
  await t.openTabs(`
    A
    B
  `);
  await t.sleep(1000);
  const classes = await t.device.runInPage(`/sidebar/sidebar.html?windowId=${t.windowId}`, view => {
    const labels = Array.from(view.document.querySelectorAll('tab-item tab-label')).slice(-2);
    for (const label of labels) {
      label.classList.add('overflow'); // stale state
    }
    for (const label of labels) {
      (label.wrappedJSObject || label).updateOverflow();
    }
    return new view.Promise(resolve => view.setTimeout(() => resolve(labels.map(label => label.classList.contains('overflow'))), 1000));
  }, []);
  assert.deepStrictEqual(classes, [false, false], 'all labels updated at the same time must be processed');
}

// The title can be changed without any change of the size of the label.
export async function testOverflowStateAfterTitleChange(t) {
  const load = title => t.device.call('WebDriver:ExecuteScript', {
    script: `const [windowId, title] = arguments;
      const { ExtensionParent } = ChromeUtils.importESModule('resource://gre/modules/ExtensionParent.sys.mjs');
      const window = ExtensionParent.apiManager.global.windowTracker.getWindow(windowId, null);
      const options = { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() };
      const url = 'data:text/html;charset=utf-8,<title>' + encodeURIComponent(title) + '</title>';
      if (!window.testTab)
        window.testTab = window.gBrowser.addTab(url, options);
      else
        window.testTab.linkedBrowser.loadURI(Services.io.newURI(url), options);`,
    args: [t.windowId, title],
  });
  const isOverflow = title => t.device.runInPage(`/sidebar/sidebar.html?windowId=${t.windowId}`, (view, [title]) => {
    const label = Array.from(view.document.querySelectorAll('tab-item tab-label')).find(label => label.textContent == title);
    return label ? label.classList.contains('overflow') : null;
  }, [title]);

  const long = Array(20).fill('Hello').join(' ');
  for (const [title, expected] of [['first', false], [long, true], ['second', false]]) {
    await load(title);
    const overflow = await t.waitFor(() => isOverflow(title), overflow => overflow === expected, 5000);
    assert.strictEqual(overflow, expected, `the overflow state for the title "${title.slice(0, 10)}"`);
  }
}

// Short labels are aligned to the start side of the UI, but characters are laid
// out in the direction of the title. Overflowed labels show the beginning of the
// title.
export async function testTabLabelDirection(t, { ui }) {
  const long = text => Array(20).fill(text).join(' ');
  const titles = {
    ltr:     'Hello!',
    rtl:     'مرحبا!',
    longLtr: long('Hello'),
    longRtl: long('مرحبا'),
  };
  // pages with the titles, in the window shown in the sidebar page
  await t.device.call('WebDriver:ExecuteScript', {
    script: `const [windowId, titles] = arguments;
      const { ExtensionParent } = ChromeUtils.importESModule('resource://gre/modules/ExtensionParent.sys.mjs');
      const window = ExtensionParent.apiManager.global.windowTracker.getWindow(windowId, null);
      for (const title of titles) {
        window.gBrowser.addTab('data:text/html;charset=utf-8,<title>' + encodeURIComponent(title) + '</title>', {
          triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
        });
      }`,
    args: [t.windowId, Object.values(titles)],
  });
  await t.sleep(3000);

  const labels = await t.device.runInPage(`/sidebar/sidebar.html?windowId=${t.windowId}`, (view, [titles, ui]) => {
    view.document.documentElement.classList.toggle('rtl', ui == 'rtl');
    return new view.Promise(resolve => view.setTimeout(() => resolve(titles.map(title => {
      const label = Array.from(view.document.querySelectorAll('tab-item tab-label')).find(label => label.textContent == title);
      const content = label.querySelector('.label-content');
      const rectOf = (start, end) => {
        const range = view.document.createRange();
        range.setStart(content.firstChild, start);
        range.setEnd(content.firstChild, end);
        return range.getBoundingClientRect();
      };
      const range = view.document.createRange();
      range.selectNodeContents(content);
      const box = label.getBoundingClientRect();
      const text = range.getBoundingClientRect();
      return {
        // whether the last character is at the right of the first one
        leftToRight: rectOf(title.length - 1, title.length).left > rectOf(0, 1).left,
        left:        Math.round(text.left - box.left),
        right:       Math.round(box.right - text.right),
      };
    })), 1000));
  }, [Object.values(titles), ui]);

  Object.keys(titles).forEach((key, i) => {
    const { leftToRight, left, right } = labels[i];
    const textDirection = /rtl/i.test(key) ? 'rtl' : 'ltr';
    if (!key.startsWith('long')) // the end of a long title is not visible
      assert.strictEqual(leftToRight, textDirection == 'ltr', `the order of characters of ${key}`);
    // the side where the text must be aligned to
    const side = key.startsWith('long') ? (textDirection == 'ltr' ? 'left' : 'right') : (ui == 'ltr' ? 'left' : 'right');
    assert(Math.abs(side == 'left' ? left : right) <= 1, `${key} must be aligned to the ${side}: ${JSON.stringify(labels[i])}`);
  });
}
testTabLabelDirection.params = {
  'left to right UI': { ui: 'ltr' },
  'right to left UI': { ui: 'rtl' },
};

// The tree, the collapsed states and the unique ids of tabs in the sidebar must
// be same to ones in the background after the sidebar page is reloaded.
export async function testTabsImportedFromBackgroundAfterReload(t) {
  await t.openTabs(`
    A
      B
        C
      D
    E
  `);
  await t.collapse('B');
  await t.settle();

  // Other states are specific to the background or the sidebar.
  const treeStates = ['collapsed', 'collapsed-completely', 'subtree-collapsed'];
  const isTreeState = state => treeStates.includes(state);
  const readSidebarTabs = () => t.device.runInPage(`/sidebar/sidebar.html?windowId=${t.windowId}`, (view, [windowId, treeStates]) => {
    const page = view.wrappedJSObject ?? view;
    const Tab = page.document.querySelector('tab-item').raw.$TST.constructor;
    return JSON.stringify(Tab.getAllTabs(windowId).map(tab => ({
      id:       tab.id,
      uniqueId: tab.$TST.uniqueId.id,
      parentId: tab.$TST.parent?.id || null,
      childIds: tab.$TST.children.map(child => child.id),
      states:   Array.from(tab.$TST.states).filter(state => treeStates.includes(state)).sort().join(' '),
    })));
  }, [t.windowId, treeStates]);
  const tabs = await t.tabs();
  const expectedTabs = tabs.map(({ id, parentId, states }) => ({
    id, parentId,
    childIds: tabs.filter(tab => tab.parentId == id).map(tab => tab.id),
    states:   states.split(' ').filter(isTreeState).sort().join(' '),
  }));
  const readBefore = JSON.parse(await readSidebarTabs());

  // a marker which only the old page has, to wait for the new page
  const url = `/sidebar/sidebar.html?windowId=${t.windowId}`;
  await t.device.runInPage(url, view => { (view.wrappedJSObject ?? view).benchOldPage = true; });
  await t.command('reloadSidebarPage', { windowId: t.windowId });
  await t.waitFor(
    () => t.device.runInPage(url, view => !!(view.wrappedJSObject ?? view).benchOldPage).catch(() => true),
    isOldPage => !isOldPage,
    5000
  );
  await t.waitFor(
    () => t.send({ type: t.k.kCOMMAND_PING_TO_SIDEBAR, windowId: t.windowId }).catch(() => null),
    pong => !!pong,
    5000
  );
  await t.settle();

  const after = JSON.parse(await readSidebarTabs());
  assert.deepStrictEqual(
    after.map(({ uniqueId: _uniqueId, ...rest }) => rest),
    expectedTabs,
    'the tree and states must be same to ones in the background'
  );
  assert(after.every(tab => !!tab.uniqueId), 'all tabs must have a unique id');
  assert.deepStrictEqual(
    after.map(tab => tab.uniqueId),
    readBefore.map(tab => tab.uniqueId),
    'unique ids must be same to ones before reloading'
  );
}

// A tab TST doesn't know can be moved from another window. It cannot happen with
// usual operations in tests, so TST is made to forget the tab.
export async function testAttachUntrackedTabFromAnotherWindow(t, { retracked }) {
  const destination = t.windowId;
  await t.openTabs(`
    A
    B
  `);
  t.windowId = await t.openWindow({});
  await t.openTabs('X');
  t.windowId = destination;
  await t.command('untrackTab', { tabId: t.id('X') });
  // tracked as a tab of the old window by another process in the meantime
  if (retracked)
    await t.command('retrackTabOnAttached', { tabId: t.id('X') });
  await t.api('tabs.move', t.id('X'), { windowId: destination, index: (await t.tab('B')).index });

  const getResult = async () => {
    const order = (await t.tabs()).map(tab => tab.id);
    const element = `[id="tab-${t.id('X')}"]`;
    const find = selector => t.command('sidebarDom', { windowId: destination, selector });
    return {
      tracked:       await t.command('trackedCount'),
      orderMismatch: JSON.stringify(await t.command('internalOrder', { windowId: destination })) != JSON.stringify(order),
      shown:         !!await find(element),
      duplicated:    !!await find(`:root:has(${element} ~ ${element})`),
    };
  };
  // It is processed twice as a new tab if it is tracked in the old window at first.
  const expected = { tracked: retracked ? 2 : 1, orderMismatch: false, shown: true, duplicated: false };
  await t.settle();
  assert.deepStrictEqual(
    await t.waitFor(getResult, result => JSON.stringify(result) == JSON.stringify(expected)),
    expected
  );
  await t.assertTree(`
    A
    X
    B
  `);
}
testAttachUntrackedTabFromAnotherWindow.params = {
  'not tracked':                    { retracked: false },
  'tracked in the old window late': { retracked: true },
};

// TST retries later to process a tab moved across windows if it is not exposed
// to the API yet, and it must not block following operations.
export async function testRetryToAttachTabFromAnotherWindow(t) {
  await t.configure({ acceleratedTabOperations: false });
  const destination = t.windowId;
  t.windowId = await t.openWindow({});
  await t.openTabs('X');
  t.windowId = destination;
  await t.command('hideTabOnAttached', { tabId: t.id('X') });
  await t.api('tabs.move', t.id('X'), { windowId: destination, index: -1 });
  await t.sleep(1000);
  assert(await t.command('isTabHidden', {}), 'the tab must be hidden once');
  await t.api('tabs.create', { windowId: destination, url: 'about:blank?later' });

  const getResult = async () => JSON.stringify(await t.command('internalOrder', { windowId: destination })) == JSON.stringify((await t.tabs()).map(tab => tab.id));
  assert(await t.waitFor(getResult, result => result), 'all tabs must be tracked');
}
