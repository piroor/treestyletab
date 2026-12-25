/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of dropping on the sidebar. Ones about tab groups and pinned tabs are in
// drag-and-drop-tab-groups.js and drag-and-drop-pinned-tabs.js.
//
// The sidebar page is opened in another window, and drag and drop operations are
// emulated with synthesized events, because drag sessions cannot be started by
// emulated mouse operations.
import assert from 'assert';
import {
  assertWindows,
  describeTabs,
  drop,
  substance,
} from '../drag-and-drop-helpers.js';
import { setup as openSidebar } from './sidebar.js';

export { setup, windowParams } from '../drag-and-drop-helpers.js';

export async function testDropTab(t, { from, to, at, expected }) {
  const result = await drop(t, { from: substance(t, from), to: substance(t, to), at });
  assert(result.accepted, 'the tab must be droppable');
  await t.assertTree(expected);
}
testDropTab.params = {
  'on a tab': { from:     'C', to:       'A', at:       0.5, expected: `
    A
      C
    B
  ` },
  'above a tab': { from:     'C', to:       'A', at:       0.1, expected: `
    C
    A
    B
  ` },
  'below a tab': { from:     'A', to:       'C', at:       0.9, expected: `
    B
    C
    A
  ` },
};

export async function testDropTree(t) {
  await drop(t, { from: substance(t, 'B'), to: substance(t, 'A') });
  await drop(t, { from: substance(t, 'A'), to: substance(t, 'C') });
  await t.assertTree(`
    C
      A
        B
  `);
}

export async function testDropTabOnItsDescendant(t) {
  await drop(t, { from: substance(t, 'B'), to: substance(t, 'A') });
  const result = await drop(t, { from: substance(t, 'A'), to: substance(t, 'B') });
  assert.strictEqual(result.dropEffect, 'move');
  await t.assertTree(`
    B
      A
    C
  `);
}

// Firefox gives "copy" as the drop effect while the accel key is pressed.
export async function testDropTabToCopy(t) {
  const count = (await t.tabs()).length;
  const result = await drop(t, { from: substance(t, 'C'), to: substance(t, 'A'), dropEffect: 'copy', init: { ctrlKey: true } });
  assert.strictEqual(result.enterDropEffect, 'copy', 'on entering');
  assert.strictEqual(result.dropEffect, 'copy');
  const tabs = await t.waitFor(() => t.tabs(), tabs => tabs.length > count);
  const copy = tabs.find(tab => tab.url == 'about:blank?C' && tab.id != t.id('C'));
  assert(copy, 'the tab must be duplicated');
  assert.strictEqual(copy.parentId, t.id('A'));
  assert(!tabs.find(tab => tab.id == t.id('C')).parentId, 'the source is not moved');
}

export async function testDropLink(t, { at, expectedParent }) {
  const url = 'about:blank?dropped';
  await drop(t, { to: substance(t, 'B'), at, data: { 'text/uri-list': url }, dropEffect: 'link' });
  const dropped = await t.waitFor(
    async () => (await t.tabs()).find(tab => tab.url == url),
    tab => !!tab
  );
  assert(dropped, 'a tab must be opened');
  if (expectedParent)
    assert.strictEqual(dropped.parentId, t.id(expectedParent));
  else
    assert.strictEqual(dropped.index, (await t.api('tabs.get', t.id('B'))).index - 1);
}
testDropLink.params = {
  // a link dropped on a tab is loaded in the tab by default
  'above a tab': { at: 0.1, expectedParent: null },
};

export async function testDropTabOutside(t) {
  // a drop which nobody accepts, on outside of the sidebar
  const windowId = await t.command('sidebarDragAndDrop', {
    windowId:   t.windowId,
    from:       substance(t, 'C'),
    to:         'body',
    dropEffect: 'none',
    outside:    true,
  }).then(() => t.windowId);
  const tab = await t.waitFor(
    async () => (await t.command('tabs', {})).find(tab => tab.id == t.id('C')),
    tab => tab.windowId != windowId
  );
  assert.notStrictEqual(tab.windowId, windowId);
}

export async function testDropTabOnBlankArea(t) {
  await drop(t, { from: substance(t, 'B'), to: substance(t, 'A') });
  await drop(t, { from: substance(t, 'B'), to: '#tabbar', at: 0.9 });
  await t.assertTree(`
    A
    C
    B
  `);
}

// Data of the drag session started in a sidebar is dropped on the sidebar of
// another window, like Firefox does.
export async function testDropTreeOnAnotherWindow(t) {
  await drop(t, { from: substance(t, 'B'), to: substance(t, 'A') });
  const sourceWindow = t.windowId;
  const data = await t.command('sidebarDrag', { windowId: sourceWindow, selector: substance(t, 'A') });

  const windowId = await t.openWindow({});
  t.windowId = windowId;
  await openSidebar(t);
  await t.openTabs('X');
  await t.ready();
  await drop(t, { to: substance(t, 'X'), data });

  const find = (tabs, name) => tabs.find(tab => tab.id == t.id(name));
  const tabs = await t.waitFor(
    () => t.command('tabs', {}),
    tabs => find(tabs, 'A')?.windowId == windowId && find(tabs, 'B')?.windowId == windowId
  );
  assert.strictEqual(find(tabs, 'A').windowId, windowId);
  assert.strictEqual(find(tabs, 'A').parentId, t.id('X'));
  assert.strictEqual(find(tabs, 'B').parentId, t.id('A'));
  assert.strictEqual(find(tabs, 'C').windowId, sourceWindow);
}

// Copies lost while TST is copying tabs must not attach other copies to wrong
// parents. Names of closed tabs are given to "close", and ones of tabs failed to
// be duplicated are given to "fail".
export async function testCopyTreeWithCopyLost(t, { tree, close = [], fail = [], sameWindow, expected, expectedSource }) {
  const destination = t.windowId;
  const source = sameWindow ? destination : await t.openWindow({});
  t.windowId = source;
  if (!sameWindow)
    await openSidebar(t);
  await t.openTabs(tree, { verify: false });
  await t.collapse('D'); // to drag the whole tree
  const originals = new Map([...t.ids]);
  t.windowId = destination;
  await t.ready();

  const errorsBefore = (await t.command('dragDropErrors')).length;
  for (const name of close) {
    await t.command('closeTabOnAPICall', { method: 'tabs.duplicate', firstArg: t.id(name), closeResult: true });
  }
  for (const name of fail) {
    await t.command('failAPICall', { method: 'tabs.duplicate', firstArg: t.id(name) });
  }
  await drop(t, {
    dragFrom:   { windowId: source, selector: substance(t, 'D') },
    to:         substance(t, 'C'),
    at:         0.9,
    dropEffect: 'copy',
    init:       { ctrlKey: true },
  });

  await assertWindows(t, [
    [destination, expected],
    ...(sameWindow ? [] : [[source, expectedSource]]),
  ], { originals });
  // copies of lost parents' children must not be left hidden
  const originalIds = new Set(originals.values());
  assert.deepStrictEqual((await t.tabs(destination))
    .filter(tab => !originalIds.has(tab.id) && !tab.parentId && tab.states.split(' ').includes('collapsed'))
    .map(tab => tab.url), []);
  assert.deepStrictEqual((await t.command('dragDropErrors')).slice(errorsBefore), []);
}
testCopyTreeWithCopyLost.params = (() => {
  const flat = `
    D index=99
      E index=99
      F index=99
  `;
  const nested = `
    D index=99
      E index=99
        F index=99
        G index=99
  `;
  const flatSource = 'D E^D F^D';
  const nestedSource = 'D E^D F^E G^E';
  return Object.fromEntries(Object.entries({
    'the root closed':             { tree: flat, close: ['D'], copies: "E' F'", originals: flatSource },
    'a parent in the tree closed': { tree: nested, close: ['E'], copies: "D' F' G'", originals: nestedSource },
    'a child closed':              { tree: nested, close: ['F'], copies: "D' E'^D' G'^E'", originals: nestedSource },
    'the root not duplicated':     { tree: flat, fail: ['D'], copies: "E' F'", originals: flatSource },
    'the only copy closed':        { tree: 'D index=99', close: ['D'], copies: '', originals: 'D' },
  }).flatMap(([name, { copies, originals, ...params }]) => [false, true].map(sameWindow => [
    `${name}${sameWindow ? ' in the same window' : ''}`,
    {
      ...params,
      sameWindow,
      expected:       ['A B C', copies, sameWindow ? originals : ''].filter(part => !!part).join(' '),
      expectedSource: originals,
    },
  ])));
})();

// Same as copies, a tab closed while TST is moving a tree from another window
// must not attach other tabs to wrong parents.
export async function testDropTreeWithTabLostWhileMoving(t) {
  const destination = t.windowId;
  const source = await t.openWindow({});
  t.windowId = source;
  await openSidebar(t);
  await t.openTabs(`
    D index=99
      E index=99
        F index=99
        G index=99
  `, { verify: false });
  await t.collapse('D'); // to drag the whole tree
  const originals = new Map([...t.ids]);
  t.windowId = destination;
  await t.ready();

  const errorsBefore = (await t.command('dragDropErrors')).length;
  await t.command('closeTabOnAPICall', { method: 'tabs.move', closeId: t.id('E'), after: true });
  await drop(t, {
    dragFrom: { windowId: source, selector: substance(t, 'D') },
    to:       substance(t, 'C'),
    at:       0.9,
  });

  await assertWindows(t, [[destination, 'A B C D F G']], { originals });
  assert.deepStrictEqual((await t.command('dragDropErrors')).slice(errorsBefore), []);
}

// Some of dragged tabs can be closed before they are dropped.
export async function testDropTreeWithTabClosedWhileDragging(t, { closed, to, at, expected }) {
  await t.openTabs(`
    P pinned
  `, { verify: false });
  await t.openTabs(`
    D index=99
      E index=99
      F index=99
  `, { verify: false });
  await t.collapse('D'); // to drag the whole tree
  const originals = new Map([...t.ids]);
  await t.ready();
  const data = await t.command('sidebarDrag', { windowId: t.windowId, selector: substance(t, 'D') });
  // otherwise the whole collapsed tree is closed together
  await t.collapse('D', 'expand-tree');
  for (const name of closed.split(' ')) {
    await t.api('tabs.remove', t.id(name));
  }
  await t.settle();

  await drop(t, { to: substance(t, to), at, data });

  await assertWindows(t, [[t.windowId, expected]], { originals });
}
testDropTreeWithTabClosedWhileDragging.params = {
  'the first one':                     { closed: 'D', to: 'A', at: 0.1, expected: 'P! E F^E A B C' },
  'a middle one':                      { closed: 'E', to: 'A', at: 0.1, expected: 'P! D F^D A B C' },
  'the first one, to the pinned area': { closed: 'D', to: 'P', at: 0.5, expected: 'P! E! F! A B C' },
  'a middle one, to the pinned area':  { closed: 'E', to: 'P', at: 0.5, expected: 'P! D! F! A B C' },
  'all of them':                       { closed: 'D E F', to: 'A', at: 0.1, expected: 'P! A B C' },
};

// Nothing is changed when tabs are dragged from the tab bar of Firefox across
// private browsing.
export async function testDropNativeTabAcrossPrivateBrowsing(t, { fromPrivate, grouped, pinned, to }) {
  await t.device.grantPermissions(['internal:privateBrowsingAllowed']);
  const url = 'about:blank?X';
  const source = await t.openWindow(fromPrivate ? { incognito: true } : {});
  const destination = await t.openWindow(fromPrivate ? {} : { incognito: true });
  const groupNames = new Map();

  t.windowId = source;
  await t.openTabs('X\nY', { urls: { X: url }, verify: false });
  if (grouped)
    groupNames.set(await t.api('tabs.group', { tabIds: t.idsOf(['X', 'Y']), createProperties: { windowId: source } }), 'S');
  await t.api('tabs.update', t.id('X'), { active: true, ...(pinned ? { pinned } : {}) });

  t.windowId = destination;
  await openSidebar(t);
  await t.openTabs(`
    P pinned
  `, { verify: false });
  await t.openTabs(`
    D index=99
    E index=99
  `, { verify: false });
  const groupId = await t.api('tabs.group', { tabIds: t.idsOf(['D', 'E']), createProperties: { windowId: destination } });
  groupNames.set(groupId, 'G');
  await t.ready();

  const describe = async () => [
    await describeTabs(t, source, { groupNames }),
    await describeTabs(t, destination, { groupNames }),
  ];
  const before = await describe();
  await drop(t, {
    to:           to == 'header' ? `#group-${groupId} tab-item-substance` : substance(t, to),
    internalData: { 'text/x-moz-text-internal': url },
    dropEffect:   'link',
  });

  assert.deepStrictEqual(await describe(), before);
}
testDropNativeTabAcrossPrivateBrowsing.params = Object.fromEntries([true, false].flatMap(fromPrivate => Object.entries({
  'a pinned tab on a tab':           { pinned: true, to: 'E' },
  'an unpinned tab on a pinned tab': { to: 'P' },
  'a grouped tab on a group header': { grouped: true, to: 'header' },
}).map(([name, params]) => [`${fromPrivate ? 'from' : 'to'} a private window, ${name}`, { ...params, fromPrivate }])));
