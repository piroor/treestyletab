/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of dropping on the sidebar. The sidebar page is opened in another window,
// and drag and drop operations are emulated with synthesized events, because drag
// sessions cannot be started by emulated mouse operations.
import assert from 'assert';
import http from 'http';
import { setup as openSidebar } from './sidebar.js';

export const windowParams = { width: 800, height: 600 };

const substance = (t, name) => `#tab-${t.id(name)} tab-item-substance`;

export async function setup(t) {
  await openSidebar(t);
  await t.configure({ autoCollapseExpandSubtreeOnAttach: false });
  await t.openTabs(`
    A
    B
    C
  `);
  await t.sleep(500);
}

async function drop(t, params) {
  const result = await t.command('sidebarDragAndDrop', { windowId: t.windowId, ...params });
  await t.sleep(300);
  await t.settle();
  return result;
}

// Pinned tabs are laid out from the right in right-to-left languages, so a
// horizontal position has the opposite meaning there. This gives the case which
// must have the same result. The exact middle (0.5) is on the boundary, so cases
// at it, which are after the boundary, are mirrored to just before the middle.
const mirrored = params => ({ ...params, rtl: true, atX: 1 - (params.atX ?? 0.55) });
const mirroredName = name => name.replace(/\b(left|right)\b/, side => side == 'left' ? 'right' : 'left');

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
  await t.sleep(500);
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

// Firefox doesn't notify changes of groups of tabs moved across windows, so the
// sidebar of the source window could be kept blocked and the tree could be lost.
// See also https://github.com/piroor/treestyletab/issues/4011
export async function testDropTreeOnAnotherWindowWithTabGroup(t, { from, discarded }) {
  const destination = t.windowId;
  const group = async names => t.api('tabs.group', { tabIds: t.idsOf(names), createProperties: { windowId: t.windowId } });
  const destinationGroupId = from == 'ungrouped' ? await group(['A', 'B', 'C']) : -1;

  const source = await t.openWindow({});
  t.windowId = source;
  await openSidebar(t);
  const names = ['D', 'E', 'F', 'G'];
  await t.openTabs(`
    D
      E
        F
        G
    H
  `, { urls: Object.fromEntries(names.map(name => [name, `${t.origin}/?${name}`])), verify: false });
  if (from == 'grouped')
    await group(names);
  await t.sleep(1000); // wait until they are loaded
  if (discarded)
    await t.discard('F', 'G');
  const dragFrom = { windowId: source, selector: substance(t, 'D') };

  t.windowId = destination;
  await drop(t, { dragFrom, to: substance(t, 'C'), at: 0.1 });

  const getResult = async () => ({
    tabs: (await t.tabs())
      .filter(tab => names.some(name => tab.id == t.id(name)))
      .map(tab => `${t.nameOf(tab.id)}${tab.parentId ? `^${t.nameOf(tab.parentId)}` : ''} in ${tab.groupId}`),
    moving:  await t.command('internalMovingTabs'),
    blocked: (await t.command('sidebarDom', { windowId: source, selector: 'html' })).classes.filter(name => name.includes('blocking')),
  });
  const expected = {
    tabs:    ['D', 'E^D', 'F^E', 'G^E'].map(tab => `${tab} in ${destinationGroupId}`),
    moving:  [],
    blocked: [],
  };
  assert.deepStrictEqual(
    await t.waitFor(getResult, result => JSON.stringify(result) == JSON.stringify(expected), 5000),
    expected
  );
}
testDropTreeOnAnotherWindowWithTabGroup.params = {
  'into a group':              { from: 'ungrouped', discarded: false },
  'into a group, discarded':   { from: 'ungrouped', discarded: true },
  'out of a group':            { from: 'grouped', discarded: false },
  'out of a group, discarded': { from: 'grouped', discarded: true },
};

// Tabs of a window like "A B^A@G": "originals" gives names of tabs, "!" means
// pinned, and "@" is followed by the name of the group. Copies are named like
// D', and groups not listed in "groupNames" are named "N".
async function describeTabs(t, windowId, { originals = t.ids, groupNames = new Map() } = {}) {
  const tabs = await t.tabs(windowId);
  const nameOf = id => {
    const original = [...originals].find(([_name, tabId]) => tabId == id);
    if (original)
      return original[0];
    const name = tabs.find(tab => tab.id == id)?.url.split('?')[1];
    return originals.has(name) ? `${name}'` : null;
  };
  return tabs.filter(tab => !!nameOf(tab.id)).map(tab =>
    `${nameOf(tab.id)}${tab.pinned ? '!' : ''}${tab.parentId ? `^${nameOf(tab.parentId)}` : ''}${tab.groupId == -1 ? '' : `@${groupNames.get(tab.groupId) || 'N'}`}`
  ).join(' ');
}

// whether the order tracked by TST differs from the real one
async function isOrderBroken(t, windowId) {
  return JSON.stringify(await t.command('internalOrder', { windowId })) != JSON.stringify((await t.tabs(windowId)).map(tab => tab.id));
}

async function assertResult(t, getResult, expected) {
  assert.deepStrictEqual(
    await t.waitFor(getResult, result => JSON.stringify(result) == JSON.stringify(expected), 8000),
    expected
  );
}

// "expected" is a list of [window ID, tabs described by describeTabs()].
async function assertWindows(t, expected, options) {
  const getResult = async () => {
    const result = [];
    for (const [windowId] of expected) {
      result.push([windowId, await describeTabs(t, windowId, options), await isOrderBroken(t, windowId)]);
    }
    return result;
  };
  await assertResult(t, getResult, expected.map(([windowId, tabs]) => [windowId, tabs, false]));
}

// A tab closed while TST is grouping tabs must not stop the drop, nor keep the
// sidebar blocked.
export async function testDropTreeIntoTabGroupWithTabClosedWhileGrouping(t) {
  // TST waits for this long, because tabs are not moved by grouping in this case
  await t.configure({ nativeTabGroupModificationDetectionTimeoutAfterTabMove: 3000 });
  const groupId = await t.api('tabs.group', { tabIds: t.idsOf(['A', 'B', 'C']), createProperties: { windowId: t.windowId } });
  await t.openTabs(`
    D index=99
      E index=99
      F index=99
  `, { verify: false });
  await t.collapse('D'); // to drag the whole tree

  await drop(t, { from: substance(t, 'D'), to: substance(t, 'C'), at: 0.1 });
  const tabOf = async name => (await t.tabs()).find(tab => tab.id == t.id(name));
  await t.waitFor(() => tabOf('F'), tab => tab?.groupId == groupId, 5000);
  await t.api('tabs.remove', t.id('F'));

  const getResult = async () => ({
    tree:    [await tabOf('D'), await tabOf('E')].map(tab => tab && `${t.nameOf(tab.parentId) || ''} in ${tab.groupId}`),
    order:   (await t.tabs()).map(tab => t.nameOf(tab.id)).filter(name => !!name).join(' '),
    blocked: (await t.command('sidebarDom', { windowId: t.windowId, selector: 'html' })).classes.filter(name => name.includes('blocking')),
  });
  const expected = {
    tree:    [` in ${groupId}`, `D in ${groupId}`],
    order:   'A B D E C',
    blocked: [],
  };
  assert.deepStrictEqual(
    await t.waitFor(getResult, result => JSON.stringify(result) == JSON.stringify(expected), 8000),
    expected
  );
}

// Copying tabs into or out of tab groups must not touch the original tabs.
export async function testCopyTreeWithTabGroup(t, { sameWindow, sourceGroup, destinationGroup, ownGroup, to, at, init, expected, expectedSource }) {
  await t.configure({ enlargeDropAreaToCreateNewGroupWithShiftKey: true });
  const destination = t.windowId;
  const groups = new Map();
  const group = async (name, members) => {
    groups.set(await t.api('tabs.group', { tabIds: t.idsOf(members), createProperties: { windowId: t.windowId } }), name);
  };
  if (destinationGroup)
    await group('G', ['A', 'B', 'C']);

  const source = sameWindow ? destination : await t.openWindow({});
  t.windowId = source;
  if (!sameWindow)
    await openSidebar(t);
  await t.openTabs(`
    D index=99
      E index=99
  `, { verify: false });
  if (sourceGroup)
    await group('S', ['D', 'E']);
  if (ownGroup)
    await t.api('tabs.group', { tabIds: t.idsOf(['D', 'E']), groupId: [...groups.keys()][0] });
  await t.collapse('D'); // to drag the whole tree
  const originals = new Map([...t.ids]);

  t.windowId = destination;
  const target = to == 'G' ?
    `#group-${[...groups].find(([_id, name]) => name == to)[0]} tab-item-substance` :
    substance(t, to);
  const sidebarTabs = (await t.tabs()).length;
  await drop(t, {
    dragFrom:   { windowId: source, selector: substance(t, 'D') },
    to:         target,
    at,
    dropEffect: 'copy',
    init:       { ctrlKey: true, ...init },
  });
  await t.waitFor(() => t.tabs(), tabs => tabs.length >= sidebarTabs + 2, 5000);
  await t.settle();

  await assertWindows(t, [
    [destination, expected],
    ...(sameWindow ? [] : [[source, expectedSource]]),
  ], { originals, groupNames: groups });
}
testCopyTreeWithTabGroup.params = {
  'into a group of another window': {
    destinationGroup: true,
    to:               'C',
    at:               0.1,
    expected:         "A@G B@G D'@G E'^D'@G C@G",
    expectedSource:   'D E^D',
  },
  'into a group of the same window': {
    sameWindow:       true,
    destinationGroup: true,
    to:               'C',
    at:               0.1,
    expected:         "A@G B@G D'@G E'^D'@G C@G D E^D",
  },
  'within their own group': {
    sameWindow:       true,
    destinationGroup: true,
    ownGroup:         true,
    to:               'C',
    at:               0.1,
    expected:         "A@G B@G D'@G E'^D'@G C@G D@G E^D@G",
  },
  'to create a group in another window': {
    to:             'C',
    at:             0.5,
    init:           { shiftKey: true },
    expected:       "A B C@N D'@N E'^D'@N",
    expectedSource: 'D E^D',
  },
  'to create a group in the same window': {
    sameWindow: true,
    to:         'C',
    at:         0.5,
    init:       { shiftKey: true },
    expected:   "A B C@N D'@N E'^D'@N D E^D",
  },
  'from a group to a group header of another window': {
    sourceGroup:      true,
    destinationGroup: true,
    to:               'G',
    at:               0.5,
    expected:         "A@G B@G C@G D'@G E'^D'@G",
    expectedSource:   'D@S E^D@S',
  },
  'from a group to a group header of the same window': {
    sameWindow:       true,
    sourceGroup:      true,
    destinationGroup: true,
    to:               'G',
    at:               0.5,
    expected:         "A@G B@G C@G D'@G E'^D'@G D@S E^D@S",
  },
  'from a group to out of any group of another window': {
    sourceGroup:    true,
    to:             'B',
    at:             0.1,
    expected:       "A D' E'^D' B C",
    expectedSource: 'D@S E^D@S',
  },
  'from a group to out of any group of the same window': {
    sameWindow:  true,
    sourceGroup: true,
    to:          'B',
    at:          0.1,
    expected:    "A D' E'^D' B C D@S E^D@S",
  },
};

// The sidebar gives only positions, not items, on dropping on its blank area.
export async function testDropTabGroupOnBlankArea(t, { sameWindow, tabs, groups, collapsedTree, collapsedGroup, activeTab, at = 0.9, expected, moveIndexes }) {
  const destination = t.windowId;
  const groupNames = new Map();
  const group = async (name, members) => {
    const id = await t.api('tabs.group', { tabIds: t.idsOf(members.split(' ')), createProperties: { windowId: t.windowId } });
    groupNames.set(id, name);
    return id;
  };
  if (tabs)
    await t.openTabs(tabs, { verify: false });
  for (const [name, members] of Object.entries(groups || {})) {
    await group(name, members);
  }
  if (collapsedTree)
    await t.collapse(collapsedTree);

  const source = sameWindow ? destination : await t.openWindow({});
  t.windowId = source;
  if (!sameWindow) {
    await openSidebar(t);
    await t.openTabs(`
      X
      Y
    `);
  }
  const movedGroup = await group('S', sameWindow || 'X Y');
  // A collapsed group with the active tab is followed by the counter of its
  // other members.
  if (activeTab)
    await t.api('tabs.update', t.id(activeTab), { active: true });
  if (collapsedGroup)
    await t.api('tabGroups.update', [...groupNames].find(([_id, name]) => name == collapsedGroup)[0], { collapsed: true });
  await t.sleep(500);
  const dragFrom = { windowId: source, selector: `#group-${movedGroup} tab-item-substance` };
  t.windowId = destination;
  await t.command('recordAPICalls', { method: 'tabGroups.move' });
  await drop(t, { dragFrom, to: '#tabbar', at });

  const getResult = async () => {
    const result = (await t.tabs()).filter(tab => !!t.nameOf(tab.id));
    const groupId = name => result.find(tab => tab.id == t.id(name)).groupId;
    // the ID of a group is changed when it is moved across windows
    if (!sameWindow && result.some(tab => tab.id == t.id('X')))
      groupNames.set(groupId('X'), 'S');
    return {
      tabs:        await describeTabs(t, destination, { groupNames }),
      orderBroken: await isOrderBroken(t, destination),
    };
  };
  await assertResult(t, getResult, { tabs: expected, orderBroken: false });
  if (moveIndexes)
    assert.deepStrictEqual((await t.command('recordedAPICalls', {})).map(([_id, { index }]) => index), moveIndexes);
}
testDropTabGroupOnBlankArea.params = {
  'below a tab': {
    sameWindow: 'A B',
    expected:   'C A@S B@S',
  },
  'below a collapsed tree': {
    sameWindow:    'A B',
    tabs:          'D index=99\n  E index=99',
    collapsedTree: 'D',
    expected:      'C D E^D A@S B@S',
  },
  'below a group with a collapsed tree': {
    sameWindow:    'A B',
    tabs:          'D index=99\n  E index=99',
    groups:        { T: 'C D E' },
    collapsedTree: 'D',
    expected:      'C@T D@T E^D@T A@S B@S',
  },
  'below a collapsed group': {
    sameWindow:     'A B',
    groups:         { T: 'C' },
    collapsedGroup: 'T',
    expected:       'C@T A@S B@S',
  },
  'below a collapsed group with the active tab': {
    sameWindow:     'A B',
    tabs:           'D index=99',
    groups:         { T: 'C D' },
    activeTab:      'C',
    collapsedGroup: 'T',
    expected:       'C@T D@T A@S B@S',
    moveIndexes:    [3],
  },
  'below a collapsed group with the active tab of another window': {
    tabs:           'D index=99',
    groups:         { T: 'C D' },
    activeTab:      'C',
    collapsedGroup: 'T',
    expected:       'A B C@T D@T X@S Y@S',
    moveIndexes:    [5],
  },
  'below itself collapsed with the active tab': {
    sameWindow:     'B C',
    activeTab:      'B',
    collapsedGroup: 'S',
    expected:       'A B@S C@S',
    moveIndexes:    [],
  },
  'below itself': {
    sameWindow: 'B C',
    expected:   'A B@S C@S',
  },
  'above the first tab': {
    sameWindow: 'B C',
    at:         -0.01,
    expected:   'B@S C@S A',
  },
  'above a pinned tab': {
    sameWindow: 'B C',
    tabs:       'P pinned',
    at:         -0.01,
    expected:   'P! B@S C@S A',
  },
  'below a tab of another window': {
    expected: 'A B C X@S Y@S',
  },
  'below a group with a collapsed tree of another window': {
    tabs:          'D index=99\n  E index=99',
    groups:        { T: 'C D E' },
    collapsedTree: 'D',
    expected:      'A B C@T D@T E^D@T X@S Y@S',
  },
  'above the first tab of another window': {
    at:       -0.01,
    expected: 'X@S Y@S A B C',
  },
};

// Copying tabs between the pinned area and others must pin or unpin only the
// copies, not the original tabs.
export async function testCopyTabToPinOrUnpin(t, { sameWindow, drag, selected, to, at, atX, onlyPinned, native, fromOtherProfile, rtl, expected, expectedSource }) {
  const destination = t.windowId;
  await t.openTabs(`
    P pinned
    Q pinned
  `, { verify: false });
  // to drop above pinned tabs
  if (onlyPinned) {
    const others = (await t.tabs()).filter(tab => !tab.pinned).map(tab => tab.id);
    await t.api('tabs.update', t.id('P'), { active: true });
    await t.api('tabs.remove', others);
  }

  const source = sameWindow ? destination : await t.openWindow({});
  t.windowId = source;
  if (!sameWindow)
    await openSidebar(t);
  if (!sameWindow)
    await t.openTabs(`
      R pinned
      S pinned
    `, { verify: false });
  if (!onlyPinned)
    await t.openTabs(`
      D index=99
        E index=99
    `, { verify: false });
  if (drag == 'D')
    await t.collapse('D'); // to drag the whole tree
  // Tabs dragged from the tab bar of Firefox are found as active ones, and
  // selected tabs are dragged with the active one.
  if (native || selected)
    await t.api('tabs.update', t.id(drag), { active: true });
  if (selected)
    await t.api('tabs.update', t.id(selected), { highlighted: true, active: false });
  const url = (await t.tab(drag)).url;
  const originals = new Map([...t.ids]);
  await t.sleep(500);

  t.windowId = destination;
  const count = (await t.tabs()).length;
  await t.assertDirection(rtl);
  await drop(t, {
    ...(native ?
      { internalData: { 'text/x-moz-text-internal': url } } :
      { dragFrom: { windowId: source, selector: substance(t, drag) } }),
    to:         to == 'blank' ? '#tabbar' : substance(t, to),
    at,
    atX,
    fromOtherProfile,
    dropEffect: 'copy',
    init:       { ctrlKey: true },
  });
  await t.waitFor(() => t.tabs(), tabs => tabs.length >= count + (selected ? 2 : 1), 5000);
  await t.settle();

  await assertWindows(t, [
    [destination, expected],
    ...(sameWindow ? [] : [[source, expectedSource]]),
  ], { originals });
}
testCopyTabToPinOrUnpin.params = {
  'to pin in the same window': {
    sameWindow: true,
    drag:       'D',
    to:         'P',
    at:         0.5,
    expected:   "P! D'! E'! Q! A B C D E^D",
  },
  'to pin from another window': {
    drag:           'D',
    to:             'P',
    at:             0.5,
    expected:       "P! D'! E'! Q! A B C",
    expectedSource: 'R! S! D E^D',
  },
  'to unpin in the same window': {
    sameWindow: true,
    drag:       'Q',
    to:         'B',
    at:         0.1,
    expected:   "P! Q! A Q' B C D E^D",
  },
  'to unpin from another window': {
    drag:           'R',
    to:             'B',
    at:             0.1,
    expected:       "P! Q! A R' B C",
    expectedSource: 'R! S! D E^D',
  },
  // Copies of pinned tabs are not pinned by themselves.
  ...Object.fromEntries([false, true].flatMap(native => Object.entries({
    'at the left of a pinned tab in the same window':   { sameWindow: true, drag: 'Q', to: 'P', atX: 0.1, expected: "Q'! P! Q! A B C D E^D" },
    'at the middle of a pinned tab in the same window': { sameWindow: true, drag: 'Q', to: 'P', expected: "P! Q'! Q! A B C D E^D" },
    'at the right of a pinned tab in the same window':  { sameWindow: true, drag: 'Q', to: 'P', atX: 0.9, expected: "P! Q'! Q! A B C D E^D" },
    'above pinned tabs in the same window':             { sameWindow: true, onlyPinned: true, drag: 'Q', to: 'blank', at: -0.02, expected: "Q'! P! Q!" },
    'two tabs in the same window':                      { sameWindow: true, drag: 'Q', selected: 'P', to: 'P', atX: 0.1, expected: "P'! Q'! P! Q! A B C D E^D" },
    'at the left of a pinned tab from another window':  { drag: 'R', to: 'P', atX: 0.1, expected: "R'! P! Q! A B C", expectedSource: 'R! S! D E^D' },
    'at the right of a pinned tab from another window': { drag: 'R', to: 'P', atX: 0.9, expected: "P! R'! Q! A B C", expectedSource: 'R! S! D E^D' },
    'above pinned tabs from another window':            { onlyPinned: true, drag: 'R', to: 'blank', at: -0.02, expected: "R'! P! Q!", expectedSource: 'R! S!' },
    'two tabs from another window':                     { drag: 'R', selected: 'S', to: 'P', atX: 0.1, expected: "R'! S'! P! Q! A B C", expectedSource: 'R! S! D E^D' },
  }).map(([name, params]) => [`a pinned tab, ${name}${native ? ', from the tab bar' : ''}`, { ...params, native }]))),
  'a pinned tab of another profile, on a pinned tab': {
    fromOtherProfile: true,
    drag:             'R',
    to:               'P',
    atX:              0.1,
    expected:         "R'! P! Q! A B C",
    expectedSource:   'R! S! D E^D',
  },
};
// Only drops on pinned tabs depend on the direction.
Object.assign(testCopyTabToPinOrUnpin.params, Object.fromEntries(Object.entries(testCopyTabToPinOrUnpin.params)
  .filter(([_name, params]) => params.to == 'P')
  .map(([name, params]) => [`${mirroredName(name)}, in RTL`, mirrored(params)])));

// A copy closed while TST is pinning copies must not stop the drop.
export async function testCopyPinnedTabsWithCopyClosed(t, { sameWindow, single, expected, expectedSource }) {
  const destination = t.windowId;
  await t.openTabs('P pinned', { verify: false });
  const source = sameWindow ? destination : await t.openWindow({});
  t.windowId = source;
  if (!sameWindow)
    await openSidebar(t);
  await t.openTabs(single ? 'R pinned' : `
    R pinned
    S pinned
  `, { verify: false });
  await t.api('tabs.update', t.id('R'), { active: true });
  if (!single)
    await t.api('tabs.update', t.id('S'), { highlighted: true, active: false });
  const originals = new Map([...t.ids]);
  t.windowId = destination;
  await t.sleep(500);

  const errorsBefore = (await t.command('dragDropErrors')).length;
  await t.command('closeTabOnAPICall', { method: 'tabs.update', changedKey: 'pinned' });
  await drop(t, {
    dragFrom:   { windowId: source, selector: substance(t, 'R') },
    to:         substance(t, 'P'),
    atX:        0.1,
    dropEffect: 'copy',
    init:       { ctrlKey: true },
  });
  await t.sleep(1000);

  await assertWindows(t, [
    [destination, expected],
    ...(sameWindow ? [] : [[source, expectedSource]]),
  ], { originals });
  assert.deepStrictEqual((await t.command('dragDropErrors')).slice(errorsBefore), []);
}
testCopyPinnedTabsWithCopyClosed.params = {
  'in the same window':                { sameWindow: true, expected: "S'! P! R! S! A B C" },
  'from another window':               { expected: "S'! P! A B C", expectedSource: 'R! S!' },
  'the only copy in the same window':  { single: true, sameWindow: true, expected: 'P! R! A B C' },
  'the only copy from another window': { single: true, expected: 'P! A B C', expectedSource: 'R!' },
};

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
  await t.sleep(500);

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
  await t.sleep(1000);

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
  await t.sleep(500);

  const errorsBefore = (await t.command('dragDropErrors')).length;
  await t.command('closeTabOnAPICall', { method: 'tabs.move', closeId: t.id('E'), after: true });
  await drop(t, {
    dragFrom: { windowId: source, selector: substance(t, 'D') },
    to:       substance(t, 'C'),
    at:       0.9,
  });
  await t.sleep(1000);

  await assertWindows(t, [[destination, 'A B C D F G']], { originals });
  assert.deepStrictEqual((await t.command('dragDropErrors')).slice(errorsBefore), []);
}

// A copy closed while TST is grouping copies must not stop the drop.
export async function testCopyTreeIntoTabGroupWithCopyClosed(t, { closeNth, at, expected }) {
  const groupId = await t.api('tabs.group', { tabIds: t.idsOf(['A', 'B', 'C']), createProperties: { windowId: t.windowId } });
  await t.openTabs(`
    D index=99
      E index=99
  `, { verify: false });
  await t.collapse('D'); // to drag the whole tree
  const originals = new Map([...t.ids]);

  await t.command('closeTabOnAPICall', { method: 'tabs.group', closeNth, after: true });
  await drop(t, {
    from:       substance(t, 'D'),
    to:         substance(t, 'C'),
    at,
    dropEffect: 'copy',
    init:       { ctrlKey: true },
  });

  await assertWindows(t, [[t.windowId, expected]], { originals, groupNames: new Map([[groupId, 'G']]) });
}
testCopyTreeIntoTabGroupWithCopyClosed.params = {
  'the root':          { closeNth: 0, at: 0.1, expected: "A@G B@G E'@G C@G D E^D" },
  'a child':           { closeNth: 1, at: 0.1, expected: "A@G B@G D'@G C@G D E^D" },
  'the root on a tab': { closeNth: 0, at: 0.5, expected: "A@G B@G C@G E'^C@G D E^D" },
  'a child on a tab':  { closeNth: 1, at: 0.5, expected: "A@G B@G C@G D'^C@G D E^D" },
};

// No group must be created if the dragged tab is closed before it is moved.
export async function testDropClosedTabToCreateGroup(t) {
  await t.configure({ enlargeDropAreaToCreateNewGroupWithShiftKey: true });
  await t.command('closeTabOnAPICall', { method: 'tabs.get', firstArg: t.id('C'), closeId: t.id('C') });
  await drop(t, { from: substance(t, 'C'), to: substance(t, 'B'), at: 0.5, init: { shiftKey: true } });
  await t.sleep(1000); // to detect a group created wrongly
  await assertWindows(t, [[t.windowId, 'A B']]);
}

// The tab to create a group with can be closed before or while the drop is
// processed. No group must be created only with the dragged tab.
export async function testDropTabToCreateGroupWithTargetClosed(t, { method, fromAnotherWindow, expected }) {
  await t.configure({ enlargeDropAreaToCreateNewGroupWithShiftKey: true });
  const destination = t.windowId;
  let source = destination;
  if (fromAnotherWindow) {
    source = await t.openWindow({});
    t.windowId = source;
    await openSidebar(t);
    await t.openTabs(`
      D
    `);
    t.windowId = destination;
  }
  await t.sleep(500);

  const errorsBefore = (await t.command('dragDropErrors')).length;
  if (method)
    await t.command('closeTabOnAPICall', { method, closeId: t.id('B') });
  else
    await t.command('closeTabBeforeDrop', { tabId: t.id('B') });
  await drop(t, {
    dragFrom: { windowId: source, selector: substance(t, fromAnotherWindow ? 'D' : 'C') },
    to:       substance(t, 'B'),
    at:       0.5,
    init:     { shiftKey: true },
  });
  await t.sleep(1000); // to detect a group created wrongly

  await assertWindows(t, [[destination, expected]]);
  if (fromAnotherWindow)
    assert((await t.tab('D')).active, 'the dropped tab must be activated');
  assert.deepStrictEqual((await t.command('dragDropErrors')).slice(errorsBefore), []);
}
testDropTabToCreateGroupWithTargetClosed.params = {
  'before processing':                     { expected: 'A C' },
  'before processing from another window': { fromAnotherWindow: true, expected: 'A D C' },
  'while moving':                          { method: 'tabs.move', fromAnotherWindow: true, expected: 'A D C' },
  'while grouping':                        { method: 'tabs.group', expected: 'A C' },
};

// No group must be created if the tab to create it with is closed just before
// grouping.
export async function testDropTabToCreateGroupWithTargetClosedBeforeGrouping(t) {
  await t.configure({ enlargeDropAreaToCreateNewGroupWithShiftKey: true });
  const errorsBefore = (await t.command('dragDropErrors')).length;
  await t.command('closeTabOnAPICall', { method: 'tabs.get', firstArg: t.id('B'), closeId: t.id('B') });
  await drop(t, { from: substance(t, 'C'), to: substance(t, 'B'), at: 0.5, init: { shiftKey: true } });
  await t.sleep(1000); // to detect a group created wrongly

  await assertWindows(t, [[t.windowId, 'A C']]);
  assert.deepStrictEqual((await t.command('dragDropErrors')).slice(errorsBefore), []);
}

// Pinned tabs cannot be in a tree.
export async function testDropTreeToPinnedArea(t, { sameWindow, fromOtherProfile, copy, expected, expectedSource }) {
  const destination = t.windowId;
  await t.openTabs(`
    P pinned
  `, { verify: false });
  const source = sameWindow ? destination : await t.openWindow({});
  t.windowId = source;
  if (!sameWindow)
    await openSidebar(t);
  await t.openTabs(`
    D index=99
      E index=99
  `, { verify: false });
  await t.collapse('D'); // to drag the whole tree
  const originals = new Map([...t.ids]);
  await t.sleep(500);

  t.windowId = destination;
  const count = (await t.tabs()).length;
  await drop(t, {
    dragFrom: { windowId: source, selector: substance(t, 'D') },
    to:       substance(t, 'P'),
    at:       0.5,
    fromOtherProfile,
    ...(copy || fromOtherProfile ? { dropEffect: 'copy', init: { ctrlKey: true } } : {}),
  });
  await t.waitFor(() => t.tabs(), tabs => tabs.length >= count + (sameWindow && !copy ? 0 : 2), 5000);
  await t.settle();

  await assertWindows(t, [
    [destination, expected],
    ...(expectedSource ? [[source, expectedSource]] : []),
  ], { originals });
}
testDropTreeToPinnedArea.params = {
  'in the same window': {
    sameWindow: true,
    expected:   'P! D! E! A B C',
  },
  'from another window': {
    expected: 'P! D! E! A B C',
  },
  'copied from another window': {
    copy:           true,
    expected:       "P! D'! E'! A B C",
    expectedSource: 'D E^D',
  },
  'imported from another profile': {
    fromOtherProfile: true,
    expected:         "P! D'! E'! A B C",
    expectedSource:   'D E^D',
  },
};

// A tab closed while TST is pinning or unpinning tabs must not stop the drop.
export async function testDropTabsWithOneClosedWhilePinning(t, { pinned, expected }) {
  const destination = t.windowId;
  await t.openTabs(`
    P pinned
  `, { verify: false });
  // Tabs to be pinned are dragged from another window, because they are moved
  // to near the destination by pinning itself.
  const source = pinned ? destination : await t.openWindow({});
  t.windowId = source;
  if (!pinned)
    await openSidebar(t);
  await t.openTabs(pinned ? `
    D pinned
    E pinned
  ` : `
    D index=99
      E index=99
  `, { verify: false });
  if (!pinned)
    await t.collapse('D'); // to drag the whole tree
  else
    await t.api('tabs.highlight', { windowId: source, tabs: [(await t.tab('D')).index, (await t.tab('E')).index] });
  await t.sleep(500);

  await t.command('closeTabOnAPICall', { method: 'tabs.update', firstArg: t.id('E'), closeId: t.id('E'), changedKey: 'pinned' });
  t.windowId = destination;
  await drop(t, {
    dragFrom: { windowId: source, selector: substance(t, 'D') },
    to:       substance(t, pinned ? 'B' : 'P'),
    at:       pinned ? 0.1 : 0.5,
  });

  await assertWindows(t, [[destination, expected]]);
}
testDropTabsWithOneClosedWhilePinning.params = {
  'pinning':   { pinned: false, expected: 'P! D! A B C' },
  'unpinning': { pinned: true, expected: 'P! A D B C' },
};

// The end of the tab list can be the header of a group or the counter of its
// collapsed members, but tabs dropped on the blank area must not be grouped.
export async function testDropTabOnBlankAreaNextToGroup(t, { sameWindow, copy, activeTab, at = 0.9, grouped = 'B C', expected, expectedSource }) {
  const destination = t.windowId;
  const groupNames = new Map();
  if (!sameWindow) {
    const source = await t.openWindow({});
    t.windowId = source;
    await openSidebar(t);
    await t.openTabs(`
      D
    `);
  }
  const source = t.windowId;
  const name = sameWindow ? 'A' : 'D';
  t.windowId = destination;
  const groupId = await t.api('tabs.group', { tabIds: t.idsOf(grouped.split(' ')), createProperties: { windowId: destination } });
  groupNames.set(groupId, 'G');
  if (activeTab)
    await t.api('tabs.update', t.id(activeTab), { active: true });
  await t.api('tabGroups.update', groupId, { collapsed: true });
  await t.sleep(500);
  const originals = new Map([...t.ids]);

  await drop(t, {
    dragFrom: { windowId: source, selector: substance(t, name) },
    to:       '#tabbar',
    at,
    ...(copy ? { dropEffect: 'copy', init: { ctrlKey: true } } : {}),
  });
  await t.sleep(1000); // to detect a group created wrongly

  await assertWindows(t, [
    [destination, expected],
    ...(expectedSource ? [[source, expectedSource]] : []),
  ], { originals, groupNames });
}
testDropTabOnBlankAreaNextToGroup.params = {
  'below a collapsed group': {
    sameWindow: true,
    expected:   'B@G C@G A',
  },
  'below a collapsed group with the active tab': {
    sameWindow: true,
    activeTab:  'B',
    expected:   'B@G C@G A',
  },
  'below a collapsed group, from another window': {
    expected: 'A B@G C@G D',
  },
  'below a collapsed group, copied from another window': {
    copy:           true,
    expected:       "A B@G C@G D'",
    expectedSource: 'D',
  },
  'below a collapsed group with the active tab, from another window': {
    activeTab: 'B',
    expected:  'A B@G C@G D',
  },
  'above a collapsed group, from another window': {
    at:       -0.01,
    grouped:  'A B',
    expected: 'D A@G B@G C',
  },
};

// The tab below the drop target can be in a group, but the new group must be
// kept.
export async function testDropTabToCreateGroupAboveAnotherGroup(t, { copy, expected }) {
  await t.configure({ enlargeDropAreaToCreateNewGroupWithShiftKey: true });
  const groupId = await t.api('tabs.group', { tabIds: t.idsOf(['C']), createProperties: { windowId: t.windowId } });
  await t.openTabs(`
    D index=99
  `, { verify: false });
  const originals = new Map([...t.ids]);
  await t.sleep(500);

  await drop(t, {
    from: substance(t, 'D'),
    to:   substance(t, 'B'),
    at:   0.5,
    ...(copy ? { dropEffect: 'copy' } : {}),
    init: { shiftKey: true, ctrlKey: copy },
  });
  await t.sleep(1500); // to detect a group broken after it is created

  await assertWindows(t, [[t.windowId, expected]], { originals, groupNames: new Map([[groupId, 'G']]) });
}
testDropTabToCreateGroupAboveAnotherGroup.params = {
  'moved':  { copy: false, expected: 'A B@N D@N C@G' },
  'copied': { copy: true, expected: "A B@N D'@N C@G D" },
};

// Moving a group on its own header must not make TST ignore later moves of the
// group by others.
export async function testDropTabGroupOnItsHeader(t) {
  await t.openTabs(`
    D index=99
    E index=99
      F index=99
  `, { verify: false });
  const groupId = await t.api('tabs.group', { tabIds: t.idsOf(['B', 'C']), createProperties: { windowId: t.windowId } });
  await t.sleep(500);
  const header = `#group-${groupId} tab-item-substance`;
  await drop(t, { from: header, to: header, at: 0.9 });
  await t.sleep(1000);

  // moved into the middle of a tree, like on the horizontal tab bar
  await t.api('tabGroups.move', groupId, { index: (await t.tab('F')).index - 2 });

  const getResult = async () => describeTabs(t, t.windowId, { groupNames: new Map([[groupId, 'G']]) });
  // TST moves it out of the tree.
  await assertResult(t, getResult, 'A D B@G C@G E F^E');
}

// A tab to be referred can be closed while TST is grouping dropped tabs.
export async function testDropTreeIntoTabGroupWithReferenceTabClosed(t, { fromAnotherWindow, at, expected }) {
  const destination = t.windowId;
  const groupId = await t.api('tabs.group', { tabIds: t.idsOf(['A', 'B', 'C']), createProperties: { windowId: t.windowId } });
  const source = fromAnotherWindow ? await t.openWindow({}) : destination;
  t.windowId = source;
  if (fromAnotherWindow)
    await openSidebar(t);
  await t.openTabs(`
    D index=99
      E index=99
  `, { verify: false });
  await t.collapse('D'); // to drag the whole tree
  await t.sleep(500);

  // closes B while TST is moving or grouping tabs
  await t.command('closeTabOnAPICall', { method: fromAnotherWindow ? 'tabs.move' : 'tabs.group', closeId: t.id('B'), after: true });
  t.windowId = destination;
  await drop(t, { dragFrom: { windowId: source, selector: substance(t, 'D') }, to: substance(t, 'B'), at });
  await t.sleep(1000);

  await assertWindows(t, [[destination, expected]], { groupNames: new Map([[groupId, 'G']]) });
  // Like Firefox, a tab dropped from another window is activated after all.
  if (fromAnotherWindow)
    assert((await t.tab('D')).active, 'the dropped tab must be activated');
}
testDropTreeIntoTabGroupWithReferenceTabClosed.params = {
  'the new parent':                    { at: 0.5, expected: 'A@G D@G E^D@G C@G' },
  'the new parent, from other window': { fromAnotherWindow: true, at: 0.5, expected: 'A@G D@G E^D@G C@G' },
  'the next tab':                      { at: 0.1, expected: 'A@G D@G E^D@G C@G' },
};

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
  await t.sleep(500);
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

// Tabs of another window, with the dragged ones at indices smaller or larger
// than ones of the destination.
const EARLIER_TABS = 'X\nY';
const LATER_TABS = 'S\nT\nU\nV\nW\nZ\nX\nY';

// Dropping a tab group next to another group must not move it away from the
// position. Only positions in the middle of a group are avoided.
export async function testDropTabGroupNextToAnotherGroup(t, { tabs = 'D\nE\nF\nG\nH\nI', split, groups, collapsedTree, activeTab, collapsedGroup, drag = 'G', sourceTabs = LATER_TABS, to, at, expected }) {
  const destination = t.windowId;
  const groupNames = new Map();
  const groupIds = new Map();
  const group = async (name, members) => {
    const id = await t.api('tabs.group', { tabIds: t.idsOf(members.split(' ')), createProperties: { windowId: t.windowId } });
    groupNames.set(id, name);
    groupIds.set(name, id);
  };
  await t.openTabs(tabs.split('\n').map(line => `${line} index=99`).join('\n'), { verify: false });
  if (split)
    await t.split(...split.split(' '));
  for (const [name, members] of Object.entries(groups)) {
    await group(name, members);
  }
  if (collapsedTree)
    await t.collapse(collapsedTree);
  if (activeTab)
    await t.api('tabs.update', t.id(activeTab), { active: true });
  if (collapsedGroup)
    await t.api('tabGroups.update', groupIds.get(collapsedGroup), { collapsed: true });

  // the dragged group is in another window, if it is not in this window
  const source = groupIds.has(drag) ? destination : await t.openWindow({});
  if (source != destination) {
    t.windowId = source;
    await openSidebar(t);
    await t.openTabs(sourceTabs, { verify: false });
    await group(drag, 'X Y');
    t.windowId = destination;
  }
  await t.sleep(500);

  const header = name => `#group-${groupIds.get(name)} tab-item-substance`;
  // "#" means the header of a group, and "+" means the counter of collapsed members
  const onCounter = to == '+';
  const result = await drop(t, {
    dragFrom: { windowId: source, selector: header(drag) },
    to:       onCounter ? 'tab-item[type="group-collapsed-members-counter"] tab-item-substance' :
      to.startsWith('#') ? header(to.slice(1)) : substance(t, to),
    at,
  });
  // TST calculates the position of the counter from its group, so the drop
  // position is not asserted.
  if (onCounter && drag != collapsedGroup)
    assert.deepStrictEqual(
      result.dropPositions.map(position => position.split(':')[0]),
      ['group-collapsed-members-counter']
    );
  // the result can be same to the initial state
  await t.sleep(1000);

  const getResult = async () => {
    const tabs = await t.tabs();
    // the ID of a group is changed when it is moved across windows
    const moved = source != destination && tabs.find(tab => tab.id == t.id('X'));
    if (moved && !groupNames.has(moved.groupId))
      groupNames.set(moved.groupId, drag);
    return {
      tabs:        await describeTabs(t, destination, { groupNames }),
      orderBroken: await isOrderBroken(t, destination),
    };
  };
  await assertResult(t, getResult, { tabs: expected, orderBroken: false });
}
{
  // "P H G" and "G P H" are orders of groups.
  const PHG = { P: 'D E', H: 'F G', G: 'H I' };
  const GPH = { G: 'D E', P: 'F G', H: 'H I' };
  const unmoved = 'A B C D@P E@P F@H G@H H@G I@G';
  const betweenPAndH = 'A B C D@P E@P H@G I@G F@H G@H';
  const aboveP = 'A B C H@G I@G D@P E@P F@H G@H';
  const belowP = 'A B C F@P G@P D@G E@G H@H I@H';
  // A collapsed group shows its active tab and the counter of other members, and
  // a group dropped there is placed just below it like on the tab bar of Firefox.
  const collapsed = { collapsedGroup: 'P' };
  const COUNTER_BELOW = { ...collapsed, tabs: 'D\nE\nF\nG\nH\nI\nJ', groups: { P: 'D E F', H: 'G H', G: 'I J' }, expected: 'A B C D@P E@P F@P I@G J@G G@H H@H' };
  const COUNTER_ABOVE = { ...collapsed, tabs: 'D\nE\nF\nG\nH\nI\nJ', groups: { G: 'D E', P: 'F G H', H: 'I J' }, expected: 'A B C F@P G@P H@P D@G E@G I@H J@H' };
  const COUNTER_OTHER_WINDOW = { ...collapsed, tabs: 'D\nE\nF\nG\nH', groups: { P: 'D E F', H: 'G H' }, expected: 'A B C D@P E@P F@P X@G Y@G G@H H@H' };
  testDropTabGroupNextToAnotherGroup.params = {
    'above the counter, from below':                                { ...COUNTER_BELOW, activeTab: 'E', to: '+', at: 0.1 },
    'below the counter, from below':                                { ...COUNTER_BELOW, activeTab: 'E', to: '+', at: 0.9 },
    'above the counter, from above':                                { ...COUNTER_ABOVE, activeTab: 'G', to: '+', at: 0.1 },
    'below the counter, from above':                                { ...COUNTER_ABOVE, activeTab: 'G', to: '+', at: 0.9 },
    'above the counter, from another window':                       { ...COUNTER_OTHER_WINDOW, activeTab: 'E', to: '+', at: 0.1 },
    'below the counter, from another window':                       { ...COUNTER_OTHER_WINDOW, activeTab: 'E', to: '+', at: 0.9 },
    'below the first active tab of a collapsed group, from below':  { ...COUNTER_BELOW, activeTab: 'D', to: 'D', at: 0.9 },
    'below the middle active tab of a collapsed group, from below': { ...COUNTER_BELOW, activeTab: 'E', to: 'E', at: 0.9 },
    'below the first active tab of a collapsed group, from above':  { ...COUNTER_ABOVE, activeTab: 'F', to: 'F', at: 0.9 },
    'below the middle active tab of a collapsed group, from above': { ...COUNTER_ABOVE, activeTab: 'G', to: 'G', at: 0.9 },
    'above its own counter':                                        { ...collapsed, groups: PHG, activeTab: 'D', drag: 'P', to: '+', at: 0.1, expected: unmoved },
    'below its own counter':                                        { ...collapsed, groups: PHG, activeTab: 'D', drag: 'P', to: '+', at: 0.9, expected: unmoved },
    'above a header, from below':                                   { groups: PHG, to: '#H', at: 0.1, expected: betweenPAndH },
    'above a header, from above':                                   { groups: GPH, to: '#H', at: 0.1, expected: belowP },
    'above a header below a collapsed group':                       { groups: PHG, collapsedGroup: 'P', to: '#H', at: 0.1, expected: betweenPAndH },
    'above its own header':                                         { groups: PHG, drag: 'H', to: '#H', at: 0.1, expected: unmoved },
    'above a header, from another window':                          {
      tabs:     'D\nE\nF\nG',
      groups:   { P: 'D E', H: 'F G' },
      to:       '#H',
      at:       0.1,
      expected: 'A B C D@P E@P X@G Y@G F@H G@H',
    },
    'below a header':                               { groups: PHG, to: '#H', at: 0.9, expected: betweenPAndH },
    'below the last tab of a group':                { groups: PHG, to: 'E', at: 0.9, expected: betweenPAndH },
    'below a collapsed tree at the end of a group': {
      tabs:          'D\nE\n  F\nG\nH\nI\nJ',
      groups:        { P: 'D E F', H: 'G H', G: 'I J' },
      collapsedTree: 'E',
      to:            'E',
      at:            0.9,
      expected:      'A B C D@P E@P F^E@P I@G J@G G@H H@H',
    },
    'below a split view at the end of a group': {
      tabs:     'D\nE\nF\nG\nH\nI\nJ',
      split:    'E F',
      groups:   { P: 'D E F', H: 'G H', G: 'I J' },
      to:       'E',
      at:       0.9,
      expected: 'A B C D@P E@P F@P I@G J@G G@H H@H',
    },
    'below the first tab of a group, from below': { groups: PHG, to: 'D', at: 0.9, expected: aboveP },
    'above the last tab of a group, from below':  { groups: PHG, to: 'E', at: 0.1, expected: aboveP },
    'below the first tab of a group, from above': { groups: GPH, to: 'F', at: 0.9, expected: belowP },
    'above the last tab of a group, from above':  { groups: GPH, to: 'G', at: 0.1, expected: belowP },
  };
  const otherWindow = { tabs: 'D\nE\nF\nG', groups: { P: 'D E', H: 'F G' } };
  const aboveDestination = 'A B C X@G Y@G D@P E@P F@H G@H';
  const collapsedTarget = { tabs: 'D\nE\nF\nG\nH', groups: { P: 'D E F', H: 'G H' }, collapsedGroup: 'P', activeTab: 'E' };
  const tree = { tabs: 'D\n  E\n  F\nG', groups: {} };
  const aboveTree = 'A B C X@G Y@G D E^D F^D G';
  const merged = { ...otherWindow, to: '#P', at: 0.5, expected: 'A B C D@P E@P X@P Y@P F@H G@H' };
  for (const [label, sourceTabs] of [['with smaller indices', EARLIER_TABS], ['with larger indices', LATER_TABS]]) {
    Object.assign(testDropTabGroupNextToAnotherGroup.params, {
      [`below the first tab of a group, from another window ${label}`]:            { ...otherWindow, sourceTabs, to: 'D', at: 0.9, expected: aboveDestination },
      [`above the last tab of a group, from another window ${label}`]:             { ...otherWindow, sourceTabs, to: 'E', at: 0.1, expected: aboveDestination },
      [`above the first tab of a group, from another window ${label}`]:            { ...otherWindow, sourceTabs, to: 'D', at: 0.1, expected: aboveDestination },
      [`above the active tab of a collapsed group, from another window ${label}`]: {
        ...collapsedTarget, sourceTabs, to: 'E', at: 0.1, expected: 'A B C X@G Y@G D@P E@P F@P G@H H@H',
      },
      [`below a child of a tree, from another window ${label}`]: { ...tree, sourceTabs, to: 'E', at: 0.9, expected: aboveTree },
      [`above a child of a tree, from another window ${label}`]: { ...tree, sourceTabs, to: 'F', at: 0.1, expected: aboveTree },
      [`onto a header, from another window ${label}`]:           { ...merged, sourceTabs },
    });
  }
  Object.assign(testDropTabGroupNextToAnotherGroup.params, {
    'below a child of a tree, from below': {
      tabs:     'D\n  E\n  F\nG\nH',
      groups:   { G: 'G H' },
      to:       'E',
      at:       0.9,
      expected: 'A B C G@G H@G D E^D F^D',
    },
    'above a child of a tree, from above': {
      tabs:     'D\nE\nF\n  G\n  H',
      groups:   { G: 'D E' },
      to:       'H',
      at:       0.1,
      expected: 'A B C F G^F H^F D@G E@G',
    },
  });
}

// The counter of collapsed members must not accept a tab nor a tab group dragged
// across private and normal windows.
export async function testDropOnCounterAcrossPrivateBrowsing(t, { fromPrivate, dragGroup }) {
  await t.device.grantPermissions(['internal:privateBrowsingAllowed']);
  const normalWindow = t.windowId;
  const privateWindow = await t.openWindow({ incognito: true });
  t.windowId = privateWindow;
  await openSidebar(t);
  await t.openTabs(`
    D index=99
    E index=99
  `, { verify: false });
  const source = fromPrivate ? privateWindow : normalWindow;
  const destination = fromPrivate ? normalWindow : privateWindow;
  const groupNames = new Map();
  const group = async (name, windowId, members) => {
    const id = await t.api('tabs.group', { tabIds: t.idsOf(members), createProperties: { windowId } });
    groupNames.set(id, name);
    return id;
  };
  const normalGroup = await group('N', normalWindow, ['A', 'B']);
  const privateGroup = await group('P', privateWindow, ['D', 'E']);
  const draggedGroup = fromPrivate ? privateGroup : normalGroup;
  const collapsedGroup = fromPrivate ? normalGroup : privateGroup;
  await t.api('tabs.update', t.id(fromPrivate ? 'A' : 'D'), { active: true });
  await t.api('tabGroups.update', collapsedGroup, { collapsed: true });
  await t.sleep(500);
  const getResult = async () => [
    await describeTabs(t, normalWindow, { groupNames }),
    await describeTabs(t, privateWindow, { groupNames }),
  ];
  const before = await getResult();

  t.windowId = destination;
  const result = await drop(t, {
    dragFrom: {
      windowId: source,
      selector: dragGroup ? `#group-${draggedGroup} tab-item-substance` : substance(t, fromPrivate ? 'D' : 'A'),
    },
    to: 'tab-item[type="group-collapsed-members-counter"] tab-item-substance',
  });
  await t.sleep(1000);

  // TST prevents the default action of the event also to refuse a drop
  assert.strictEqual(result.dropEffect, 'none');
  assert.deepStrictEqual(result.dropPositions, []);
  assert.deepStrictEqual(await getResult(), before);
}
testDropOnCounterAcrossPrivateBrowsing.params = {
  'a group from a normal window':  { fromPrivate: false, dragGroup: true },
  'a group from a private window': { fromPrivate: true, dragGroup: true },
  'a tab from a normal window':    { fromPrivate: false, dragGroup: false },
  'a tab from a private window':   { fromPrivate: true, dragGroup: false },
};

// Tabs dropped anywhere on the counter of collapsed members are added to the end
// of the group, like dropping them on the header of an expanded group.
export async function testDropTabOnCounter(t, { tabs = 'D\nE\nF\nG\nH\nI', collapsedTree, highlighted, drag = 'I', at = 0.5, copy, fromAnotherWindow, insertAtTop, expected }) {
  const destination = t.windowId;
  const groupNames = new Map();
  if (insertAtTop)
    await t.configure({ insertDroppedTabsAt: t.k.kINSERT_TOP });
  // pinned tabs cannot have an index after unpinned ones
  await t.openTabs(tabs.split('\n').map(line => line.includes('pinned') ? line : `${line} index=99`).join('\n'), { verify: false });
  for (const [name, members] of Object.entries({ P: 'D E F', H: 'G H' })) {
    groupNames.set(await t.api('tabs.group', { tabIds: t.idsOf(members.split(' ')), createProperties: { windowId: t.windowId } }), name);
  }
  const groupId = [...groupNames.keys()][0];
  if (collapsedTree)
    await t.collapse(collapsedTree);
  await t.api('tabs.update', t.id('E'), { active: true });
  await t.api('tabGroups.update', groupId, { collapsed: true });
  if (highlighted) {
    // the active tab must be the first one
    const current = await t.tabs();
    await t.api('tabs.highlight', {
      windowId: t.windowId,
      tabs:     ['E', ...highlighted.split(' ')].map(name => current.find(tab => tab.id == t.id(name)).index),
      populate: false,
    });
  }

  let source = destination;
  if (fromAnotherWindow) {
    source = await t.openWindow({});
    t.windowId = source;
    await openSidebar(t);
    await t.openTabs(`
      X
      Y
    `);
    t.windowId = destination;
  }
  await t.sleep(500);
  const originals = new Map([...t.ids]);

  const result = await drop(t, {
    dragFrom: { windowId: source, selector: substance(t, drag) },
    to:       'tab-item[type="group-collapsed-members-counter"] tab-item-substance',
    at,
    ...(copy ? { dropEffect: 'copy', init: { ctrlKey: true } } : {}),
  });
  assert.strictEqual(result.dropEffect, copy ? 'copy' : 'move');
  assert.deepStrictEqual(result.dropPositions, ['group-collapsed-members-counter:self']);
  await t.sleep(1000);

  await assertWindows(t, [[destination, expected]], { originals, groupNames });
  assert((await t.api('tabGroups.get', groupId)).collapsed, 'the group must be kept collapsed');
}
{
  const appended = 'A B C D@P E@P F@P I@P G@H H@H';
  testDropTabOnCounter.params = {
    'on the top':                          { at: 0.1, expected: appended },
    'on the middle':                       { at: 0.5, expected: appended },
    'on the bottom':                       { at: 0.9, expected: appended },
    'from above':                          { drag: 'A', expected: 'B C D@P E@P F@P A@P G@H H@H I' },
    'just after the group':                { drag: 'G', expected: 'A B C D@P E@P F@P G@P H@H I' },
    'of another group':                    { drag: 'H', expected: 'A B C D@P E@P F@P H@P G@H I' },
    'the active tab of the group':         { drag: 'E', expected: 'A B C D@P F@P E@P G@H H@H I' },
    // the active tab of the group is selected together
    'multiselected':                       { drag: 'A', highlighted: 'A C', expected: 'B D@P F@P A@P C@P E@P G@H H@H I' },
    'a tree':                              { tabs: 'D\nE\nF\nG\nH\nI\n  J', collapsedTree: 'I', expected: 'A B C D@P E@P F@P I@P J^I@P G@H H@H' },
    'after the group ending with a child': { tabs: 'D\nE\n  F\nG\nH\nI', expected: 'A B C D@P E@P F^E@P I@P G@H H@H' },
    'a pinned tab':                        { tabs: 'I pinned\nD\nE\nF\nG\nH', expected: 'A B C D@P E@P F@P I@P G@H H@H' },
    'to be copied':                        { copy: true, expected: 'A B C D@P E@P F@P I\'@P G@H H@H I' },
    'from another window':                 { drag: 'X', fromAnotherWindow: true, expected: 'A B C D@P E@P F@P X@P G@H H@H I' },
    'with tabs to be inserted at the top': { insertAtTop: true, expected: appended },
  };
}

// Tabs dragged from the tab bar of Firefox don't have the drag data of TST, only
// the URL of the tab.
export async function testDropNativeTabOnCounter(t, { at, link = false, known = true, tabUrl = url => url, droppedUrl = url => url, pinned = false, onHeader = false, expected }) {
  const destination = t.windowId;
  // to give a URL with a port
  const server = http.createServer((request, response) => response.end());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/?native`;
  await t.openTabs(`
    D index=99
    E index=99
    F index=99
    G index=99
  `, { verify: false });
  const groupId = await t.api('tabs.group', { tabIds: t.idsOf(['D', 'E', 'F']), createProperties: { windowId: t.windowId } });
  await t.api('tabs.update', t.id('E'), { active: true });
  await t.api('tabGroups.update', groupId, { collapsed: true });

  // Firefox activates a tab on starting to drag it
  t.windowId = await t.openWindow({});
  await t.openTabs('X', { urls: { X: tabUrl(url) }, verify: false });
  await t.api('tabs.update', t.id('X'), { active: true, pinned });
  t.windowId = destination;
  await t.sleep(1000); // wait until it is loaded
  const existingIds = new Set((await t.tabs()).map(tab => tab.id));

  const dropped = known ? droppedUrl(tabUrl(url)) : url.replace('native', 'unknown');
  await drop(t, {
    to: onHeader ? `#group-${groupId} tab-item-substance` :
      'tab-item[type="group-collapsed-members-counter"] tab-item-substance',
    at,
    ...(link ? { data: { 'text/uri-list': dropped } } : { internalData: { 'text/x-moz-text-internal': dropped } }),
    dropEffect: 'link',
  });
  await t.sleep(1000);

  const getResult = async () => (await t.tabs())
    .filter(tab => !!t.nameOf(tab.id) || !existingIds.has(tab.id))
    .map(tab => `${t.nameOf(tab.id) || 'new'}${tab.groupId == -1 ? '' : tab.groupId == groupId ? '@P' : '@N'}`)
    .join(' ');
  try {
    await assertResult(t, getResult, expected);
  }
  finally {
    server.closeAllConnections();
    server.close();
  }
}
{
  const moved = 'A B C D@P E@P F@P X@P G';
  const opened = 'A B C D@P E@P F@P new@P G';
  testDropNativeTabOnCounter.params = {
    'a tab, on the top':           { at: 0.1, expected: moved },
    'a tab, on the middle':        { at: 0.5, expected: moved },
    'a tab, on the bottom':        { at: 0.9, expected: moved },
    // like a tab of another profile
    'an unknown tab':              { at: 0.5, known: false, expected: opened },
    // the same URL except the port is not of the tab
    'another port':                { at: 0.5, droppedUrl: url => url.replace(/:\d+/, ':1'), expected: opened },
    'without the port':            { at: 0.5, droppedUrl: url => url.replace(/:\d+/, ''), expected: opened },
    'another fragment':            { at: 0.5, droppedUrl: url => `${url}#x`, expected: moved },
    'a tab with fragment':         { at: 0.5, tabUrl: url => `${url}#x`, expected: moved },
    'an about: page':              { at: 0.5, tabUrl: () => 'about:blank?native', expected: moved },
    'a pinned tab':                { at: 0.5, pinned: true, expected: moved },
    'a pinned tab, on the header': { at: 0.5, pinned: true, onHeader: true, expected: moved },
    'a link':                      { at: 0.5, link: true, known: false, expected: opened },
  };
}

// Only tabs which are pinned or not like the grabbed one are dragged, and others
// are unselected, like on the tab bar of Firefox.
export async function testDragPinnedAndUnpinnedTabs(t, { grab, to, at = 0.5, active = 'D', highlighted = 'D E P', toAnotherWindow, expected, expectedSelection, expectedSource }) {
  const source = t.windowId;
  await t.openTabs(`
    P pinned
    Q pinned
  `, { verify: false });
  await t.openTabs(`
    D index=99
    E index=99
    F index=99
    G index=99
    H index=99
    I index=99
  `, { verify: false });
  const groupNames = new Map();
  for (const [name, members] of Object.entries({ R: 'F', S: 'G H I' })) {
    groupNames.set(await t.api('tabs.group', { tabIds: t.idsOf(members.split(' ')), createProperties: { windowId: source } }), name);
  }
  const [headerGroup, collapsedGroup] = [...groupNames.keys()];
  await t.api('tabs.update', t.id(active), { active: true });
  if (to == 'counter')
    await t.api('tabGroups.update', collapsedGroup, { collapsed: true });
  const current = await t.tabs();
  await t.api('tabs.highlight', {
    windowId: source,
    // the first one is activated
    tabs:     [active, ...highlighted.split(' ').filter(name => name != active)].map(name => current.find(tab => tab.id == t.id(name)).index),
    populate: false,
  });

  let destination = source;
  if (toAnotherWindow) {
    destination = await t.openWindow({});
    t.windowId = destination;
    await openSidebar(t);
    await t.openTabs(`
      X
      Y
    `);
    t.windowId = source;
  }
  await t.sleep(500);
  const originals = new Map([...t.ids]);

  await drop(t, {
    dragFrom: { windowId: source, selector: substance(t, grab) },
    windowId: destination,
    to:       to == 'counter' ? 'tab-item[type="group-collapsed-members-counter"] tab-item-substance' :
      to == 'header' ? `#group-${headerGroup} tab-item-substance` :
        substance(t, to),
    at,
  });
  await t.sleep(1000);

  const describe = windowId => describeTabs(t, windowId, { originals, groupNames });
  const describeSelection = async () => {
    const result = [];
    for (const windowId of new Set([source, destination])) {
      const tabs = (await t.tabs(windowId)).filter(tab => tab.highlighted);
      result.push(tabs.map(tab => `${[...originals].find(([_name, id]) => id == tab.id)?.[0] || '(another)'}${tab.active ? '*' : ''}`).join(' '));
    }
    return result.join(' / ');
  };
  const getResult = async () => [
    await describe(destination),
    await describeSelection(),
    ...(toAnotherWindow ? [await describe(source)] : []),
  ];
  await assertResult(t, getResult, [expected, expectedSelection, ...(toAnotherWindow ? [expectedSource] : [])]);
}
{
  const rest = 'F@R G@S H@S I@S';
  testDragPinnedAndUnpinnedTabs.params = {
    'grabbing a tab, between tabs':              { grab: 'D', to: 'B', at: 0.1, expected: `P! Q! A D E B C ${rest}`, expectedSelection: 'D* E' },
    'grabbing a tab, on a tab':                  { grab: 'D', to: 'B', expected: `P! Q! A B D^B E^B C ${rest}`, expectedSelection: 'D* E' },
    'grabbing a tab, on a group header':         { grab: 'D', to: 'header', expected: 'P! Q! A B C F@R D@R E@R G@S H@S I@S', expectedSelection: 'D*' },
    // the active tab of the collapsed group is selected together
    'grabbing a tab, on the counter':            { grab: 'D', to: 'counter', active: 'H', highlighted: 'D H P', expected: 'P! Q! A B C E F@R G@S I@S D@S H@S', expectedSelection: 'H*' },
    'grabbing a tab, to another window':         { grab: 'D', to: 'Y', at: 0.9, toAnotherWindow: true, expected: 'X Y D E', expectedSelection: 'F* / D*', expectedSource: `P! Q! A B C ${rest}` },
    'grabbing a tab, to the pinned area':        { grab: 'D', to: 'Q', at: 0.9, expected: `P! Q! D! E! A B C ${rest}`, expectedSelection: 'D* E' },
    // the grabbed tab becomes active, because the active one is unselected
    'grabbing a pinned tab, between tabs':       { grab: 'P', to: 'B', at: 0.1, expected: `Q! A P B C D E ${rest}`, expectedSelection: 'P*' },
    'grabbing a pinned tab, on a tab':           { grab: 'P', to: 'B', expected: `Q! A B P^B C D E ${rest}`, expectedSelection: 'P*' },
    'grabbing a pinned tab, on a group header':  { grab: 'P', to: 'header', expected: 'Q! A B C D E F@R P@R G@S H@S I@S', expectedSelection: 'P*' },
    'grabbing a pinned tab, to another window':  { grab: 'P', to: 'Y', at: 0.9, toAnotherWindow: true, expected: 'X Y P', expectedSelection: '(another)* / P*', expectedSource: `Q! A B C D E ${rest}` },
    'grabbing a pinned tab, to the pinned area': { grab: 'P', to: 'Q', at: 0.9, expected: `Q! P! A B C D E ${rest}`, expectedSelection: 'P*' },
  };
}

// The group around the position can be ungrouped or closed just after a drop,
// or while the drop is processed.
export async function testDropWithGroupRemoved(t, { drag, to, close, during, expected }) {
  await t.openTabs(`
    D index=99
    E index=99
    F index=99
    G index=99
    H index=99
    I index=99
  `, { verify: false });
  const groupNames = new Map();
  for (const [name, members] of Object.entries({ P: 'D E F', R: 'G H' })) {
    groupNames.set(await t.api('tabs.group', { tabIds: t.idsOf(members.split(' ')), createProperties: { windowId: t.windowId } }), name);
  }
  const [groupId, draggedGroupId] = [...groupNames.keys()];
  if (to == 'counter') {
    await t.api('tabs.update', t.id('E'), { active: true });
    await t.api('tabGroups.update', groupId, { collapsed: true });
  }
  await t.sleep(500);
  const originals = new Map([...t.ids]);

  await t.command('removeGroupOnDragDrop', { groupId, close, during });
  await drop(t, {
    from: drag == 'group' ? `#group-${draggedGroupId} tab-item-substance` : substance(t, drag),
    to:   to == 'counter' ? 'tab-item[type="group-collapsed-members-counter"] tab-item-substance' :
      to == 'header' ? `#group-${groupId} tab-item-substance` :
        substance(t, to),
    at: to == 'E' ? 0.1 : 0.5,
  });
  await t.sleep(1000);

  const getResult = async () => [
    await describeTabs(t, t.windowId, { originals, groupNames }),
    await t.command('dragDropErrors'),
    (await t.command('sidebarDom', { windowId: t.windowId, selector: 'html' })).classes.filter(name => name.includes('blocking')),
  ];
  await assertResult(t, getResult, [expected, [], []]);
}
{
  const ungrouped = 'A B C D E F G@R H@R I';
  const closed = 'A B C G@R H@R I';
  const appended = { ungrouped: 'A B C D E F I G@R H@R', closed: 'A B C I G@R H@R' };
  testDropWithGroupRemoved.params = {
    // placed by the members of the group, or not moved without any hint
    'a tab on the counter, ungrouped':               { drag: 'I', to: 'counter', expected: appended.ungrouped },
    'a tab on the counter, closed':                  { drag: 'I', to: 'counter', close: true, expected: appended.closed },
    'a tab on the header, ungrouped':                { drag: 'I', to: 'header', expected: appended.ungrouped },
    'a tab on the header, closed':                   { drag: 'I', to: 'header', close: true, expected: appended.closed },
    'a tab on a member, ungrouped':                  { drag: 'I', to: 'E', expected: 'A B C D I E F G@R H@R' },
    'a tab on a member, closed':                     { drag: 'I', to: 'E', close: true, expected: closed },
    'a group on the counter, ungrouped':             { drag: 'group', to: 'counter', expected: ungrouped },
    'a group on the counter, closed':                { drag: 'group', to: 'counter', close: true, expected: closed },
    'a group on the header, ungrouped':              { drag: 'group', to: 'header', expected: ungrouped },
    'a group on the header, closed':                 { drag: 'group', to: 'header', close: true, expected: closed },
    'a group on a member, ungrouped':                { drag: 'group', to: 'E', expected: 'A B C D G@R H@R E F I' },
    'a group on a member, closed':                   { drag: 'group', to: 'E', close: true, expected: closed },
    'a tab on the header, ungrouped while grouping': { drag: 'I', to: 'header', during: 'tabs.group', expected: appended.ungrouped },
    'a tab on the header, closed while grouping':    { drag: 'I', to: 'header', close: true, during: 'tabs.group', expected: appended.closed },
    'a tab on a member, ungrouped while moving':     { drag: 'I', to: 'E', during: 'tabs.move', expected: 'A B C D I E F G@R H@R' },
    'a tab on a member, closed while moving':        { drag: 'I', to: 'E', close: true, during: 'tabs.move', expected: 'A B C G@R H@R' },
    'a group on the header, closed while moving':    { drag: 'group', to: 'header', close: true, during: 'tabGroups.move', expected: 'A B C I G@R H@R' },
  };
}

// A group of a drop position can be ungrouped while dragged tabs of the group are
// moved in it. The group must not be created again only with them.
export async function testDropTabInOwnGroupUngroupedWhileMoving(t, { to }) {
  await t.openTabs(`
    D index=99
    E index=99
    F index=99
  `, { verify: false });
  const groupId = await t.api('tabs.group', { tabIds: t.idsOf(['D', 'E', 'F']), createProperties: { windowId: t.windowId } });
  await t.sleep(500);
  const originals = new Map([...t.ids]);

  await t.command('removeGroupOnDragDrop', { groupId, during: 'tabs.move' });
  await drop(t, { from: substance(t, 'D'), to: substance(t, to), at: 0.9 });
  await t.sleep(1000);

  const getResult = async () => [
    await describeTabs(t, t.windowId, { originals }),
    await t.command('dragDropErrors'),
  ];
  await assertResult(t, getResult, [to == 'E' ? 'A B C E D F' : 'A B C E F D', []]);
}
testDropTabInOwnGroupUngroupedWhileMoving.params = {
  'below the next member': { to: 'E' },
  'below the last member': { to: 'F' },
};

export async function testDropGroupOnInconsistentGroup(t, { state, to, at, expected }) {
  await t.openTabs(`
    D index=99
    E index=99
    F index=99
    G index=99
    H index=99
    I index=99
  `, { verify: false });
  const groupNames = new Map();
  for (const [name, members] of Object.entries({ P: 'D E F', R: 'G H' })) {
    groupNames.set(await t.api('tabs.group', { tabIds: t.idsOf(members.split(' ')), createProperties: { windowId: t.windowId } }), name);
  }
  const [groupId, draggedGroupId] = [...groupNames.keys()];
  await t.sleep(500);
  const originals = new Map([...t.ids]);

  await t.command('breakGroupOnDragDrop', { groupId, state });
  await drop(t, {
    from: `#group-${draggedGroupId} tab-item-substance`,
    to:   to == 'header' ? `#group-${groupId} tab-item-substance` : substance(t, to),
    at,
  });
  await t.sleep(1500);

  const getResult = async () => [
    await describeTabs(t, t.windowId, { originals, groupNames }),
    await t.command('dragDropErrors'),
  ];
  await assertResult(t, getResult, [expected, []]);
}
testDropGroupOnInconsistentGroup.params = {
  'below a member of an untracked group': { state: 'untracked', to: 'E', at: 0.9, expected: 'A B C D E G@R H@R F I' },
  'above a member of an untracked group': { state: 'untracked', to: 'E', at: 0.1, expected: 'A B C D G@R H@R E F I' },
  'below a member of an emptied group':   { state: 'emptied', to: 'E', at: 0.9, expected: 'A B C G@R H@R I' },
  'above a member of an emptied group':   { state: 'emptied', to: 'E', at: 0.1, expected: 'A B C G@R H@R I' },
  'on the header of an emptied group':    { state: 'emptied', to: 'header', at: 0.5, expected: 'A B C G@R H@R I' },
};

// The area to pin tabs appears while a tab is dragged near the top edge of the
// sidebar, above the tabs.
const PIN_DROP_HOVER = { to: '#tabbar', at: 0.01, duration: 1500 };

// Tabs dragged from the tab bar of Firefox are pinned or unpinned at the same
// positions as tabs dragged in the sidebar.
export async function testDropTabToPinnedOrUnpinnedPosition(t, { native, copy, pinned, to, at, atX, onlyPinned, noPinned, grouped, collapsed, bundled, faviconize = true, rtl, expected }) {
  const url = 'about:blank?X';
  const destination = bundled ? await t.openWindow({}) : t.windowId;
  t.windowId = destination;
  if (!faviconize)
    await t.configure({ faviconizePinnedTabs: false });
  if (!noPinned)
    await t.openTabs('P pinned', { verify: false });
  if (onlyPinned) {
    const others = (await t.tabs()).filter(tab => !tab.pinned).map(tab => tab.id);
    await t.api('tabs.update', t.id('P'), { active: true });
    await t.api('tabs.remove', others);
  }
  const groupNames = new Map();
  let groupId;
  if (grouped) {
    groupId = await t.api('tabs.group', { tabIds: t.idsOf(['B', 'C']), createProperties: { windowId: destination } });
    groupNames.set(groupId, 'G');
    if (collapsed) {
      // the counter is shown for a collapsed group with the active tab
      await t.api('tabs.update', t.id('B'), { active: true });
      await t.api('tabGroups.update', groupId, { collapsed: true });
    }
  }
  if (bundled) {
    await t.configure({ autoGroupNewTabsFromPinned: true });
    await t.openAll(['Q', 'R'].map(name => [name, { openerTabId: t.id('P'), url: `about:blank?${name}`, active: false }]), { parallel: true });
    const groupTab = await t.waitFor(async () => (await t.tabs()).find(tab => tab.url.includes('group-tab')), tab => !!tab, 5000);
    t.ids.set('GT', groupTab.id);
    await openSidebar(t);
  }

  const source = await t.openWindow({});
  t.windowId = source;
  await openSidebar(t);
  await t.openTabs('X', { urls: { X: url }, verify: false });
  await t.api('tabs.update', t.id('X'), { active: true, pinned });
  t.windowId = destination;
  await t.sleep(1000);

  const selectors = {
    blank:      '#tabbar',
    pinnedArea: '#pinned-tabs-container',
    pinDrop:    '#pinned-tabs-container',
    header:     `#group-${groupId} tab-item-substance`,
    counter:    'tab-item[type="group-collapsed-members-counter"] tab-item-substance',
  };
  await t.assertDirection(rtl);
  await drop(t, {
    ...(native ?
      { internalData: { 'text/x-moz-text-internal': url }, dropEffect: 'link' } :
      { dragFrom: { windowId: source, selector: substance(t, 'X') } }),
    ...(to == 'pinDrop' ? { hover: PIN_DROP_HOVER } : {}),
    ...(copy ? { dropEffect: 'copy', init: { ctrlKey: true } } : {}),
    to: selectors[to] || substance(t, to),
    at,
    atX,
  });
  await t.sleep(1000);

  const originals = bundled ? new Map([...t.ids].filter(([name]) => !['A', 'B', 'C'].includes(name))) : t.ids;
  await assertWindows(t, [
    [destination, copy ? expected.replace(/X/, "X'") : expected],
    // only copies must be pinned or unpinned
    [source, copy ? `X${pinned ? '!' : ''}` : ''],
  ], { originals, groupNames });
}
// Drops on the blank area next to pinned tabs are treated as ones above the first
// unpinned tab. Ones above pinned tabs happen only if there is no visible
// unpinned tab. The result depends only on the position, not on the dragged tab,
// except on a pinned tab with a bundled group tab: a pinned tab cannot be its
// child, so it is placed before or after the pinned tab.
testDropTabToPinnedOrUnpinnedPosition.params = Object.fromEntries(Object.entries({
  'at the left of a pinned tab':                         { to: 'P', atX: 0.1, expected: 'X! P! A B C' },
  'at the middle of a pinned tab':                       { to: 'P', expected: 'P! X! A B C' },
  'at the right of a pinned tab':                        { to: 'P', atX: 0.9, expected: 'P! X! A B C' },
  'before the middle of a pinned tab':                   { to: 'P', atX: 0.45, expected: 'X! P! A B C' },
  'after the middle of a pinned tab':                    { to: 'P', atX: 0.55, expected: 'P! X! A B C' },
  'next to pinned tabs':                                 { to: 'pinnedArea', atX: 0.9, expected: 'P! X A B C' },
  'above pinned tabs':                                   { to: 'blank', at: -0.02, onlyPinned: true, expected: 'X! P!' },
  'above the first unpinned tab':                        { to: 'A', at: 0.1, expected: 'P! X A B C' },
  'on a tab':                                            { to: 'B', expected: 'P! A B X^B C' },
  'below the last tab':                                  { to: 'blank', at: 0.95, expected: 'P! A B C X' },
  'below pinned tabs':                                   { to: 'blank', at: 0.95, onlyPinned: true, expected: 'P! X' },
  'on a group header':                                   { to: 'header', grouped: true, expected: 'P! A B@G C@G X@G' },
  'on the counter of a collapsed group':                 { to: 'counter', grouped: true, collapsed: true, expected: 'P! A B@G C@G X@G' },
  'before the middle of a bundled group tab':            { to: 'P', atX: 0.45, bundled: true, expected: 'P! GT Q^GT R^GT X^GT', pinnedExpected: 'X! P! GT Q^GT R^GT' },
  'after the middle of a bundled group tab':             { to: 'P', atX: 0.55, bundled: true, expected: 'P! GT Q^GT R^GT X^GT', pinnedExpected: 'P! X! GT Q^GT R^GT' },
  'above the middle of a bundled group tab in the list': { to: 'P', at: 0.45, faviconize: false, bundled: true, expected: 'P! GT Q^GT R^GT X^GT', pinnedExpected: 'X! P! GT Q^GT R^GT' },
  'below the middle of a bundled group tab in the list': { to: 'P', at: 0.55, faviconize: false, bundled: true, expected: 'P! GT Q^GT R^GT X^GT', pinnedExpected: 'P! X! GT Q^GT R^GT' },
  'on the area to pin tabs':                             { to: 'pinDrop', noPinned: true, expected: 'X! A B C' },
  // Without a bundled group tab, there is no area to drop on the pinned tab itself.
  'on the upper part of a pinned tab in the list':       { to: 'P', at: 0.1, faviconize: false, expected: 'X! P! A B C' },
  'just above the middle of a pinned tab in the list':   { to: 'P', at: 0.4, faviconize: false, expected: 'X! P! A B C' },
  'just below the middle of a pinned tab in the list':   { to: 'P', at: 0.6, faviconize: false, expected: 'P! X! A B C' },
  'on the lower part of a pinned tab in the list':       { to: 'P', at: 0.9, faviconize: false, expected: 'P! X! A B C' },
}).flatMap(([position, params]) => [
  [position, params],
  // Horizontal positions are mirrored in RTL. Cases in the list of pinned tabs
  // check that vertical positions are not inverted there.
  ...(params.atX !== undefined ? [[mirroredName(position), mirrored(params)]] :
    params.faviconize === false ? [[position, { ...params, rtl: true }]] :
      []),
]).flatMap(([position, { pinnedExpected, ...params }]) => [false, true].flatMap(pinned => [
  {},
  { copy: true },
  { native: true },
  // The area to pin tabs doesn't appear for tabs dragged from the tab bar.
].filter(({ native }) => !native || params.to != 'pinDrop').map(operation => [
  `${pinned ? 'a pinned' : 'an unpinned'} tab${operation.copy ? ' copied' : ''} ${position}${operation.native ? ', from the tab bar' : ''}${params.rtl ? ', in RTL' : ''}`,
  { ...params, ...operation, pinned, ...(pinned && pinnedExpected ? { expected: pinnedExpected } : {}) },
]))));

// A pinned tab with or without a bundled group tab in the same window. Pinned
// tabs dropped on it are moved before or after it, and ones dropped on itself
// are not moved. Unpinned ones become children of the group tab if it exists.
export async function testDropTabOnPinnedTabInSameWindow(t, { native, drag, selected, atX, bundled = true, copy, rtl, expected }) {
  const windowId = await t.openWindow({});
  t.windowId = windowId;
  await t.openTabs(`
    P pinned
    O pinned
    N pinned
    M pinned
  `, { verify: false });
  if (bundled) {
    await t.configure({ autoGroupNewTabsFromPinned: true });
    await t.openAll(['Q', 'R'].map(name => [name, { openerTabId: t.id('P'), url: `about:blank?${name}`, active: false }]), { parallel: true });
    const groupTab = await t.waitFor(async () => (await t.tabs()).find(tab => tab.url.includes('group-tab')), tab => !!tab, 5000);
    t.ids.set('GT', groupTab.id);
  }
  await t.openTabs('D index=99', { verify: false });
  await openSidebar(t);
  await t.api('tabs.update', t.id(drag), { active: true });
  if (selected)
    await t.api('tabs.update', t.id(selected), { highlighted: true, active: false });
  await t.sleep(500);
  const originals = new Map([...t.ids].filter(([name]) => !['A', 'B', 'C'].includes(name)));

  await t.assertDirection(rtl);
  await drop(t, {
    ...(native ?
      { internalData: { 'text/x-moz-text-internal': (await t.tab(drag)).url }, dropEffect: 'link' } :
      { dragFrom: { windowId, selector: substance(t, drag) } }),
    ...(copy ? { dropEffect: 'copy', init: { ctrlKey: true } } : {}),
    to: substance(t, 'P'),
    atX,
  });
  await t.sleep(1000);

  await assertWindows(t, [[windowId, expected]], { originals });
}
testDropTabOnPinnedTabInSameWindow.params = (() => {
  const grouped = 'GT Q^GT R^GT';
  return Object.fromEntries(Object.entries({
    'a pinned tab, before the middle':                      { drag: 'N', atX: 0.45, expected: `N! P! O! M! ${grouped} D` },
    'a pinned tab, after the middle':                       { drag: 'N', atX: 0.55, expected: `P! N! O! M! ${grouped} D` },
    'a pinned tab copied':                                  { drag: 'N', atX: 0.45, copy: true, expected: `N'! P! O! N! M! ${grouped} D` },
    'two pinned tabs, before the middle':                   { drag: 'N', selected: 'M', atX: 0.45, expected: `N! M! P! O! ${grouped} D` },
    'two pinned tabs, after the middle':                    { drag: 'N', selected: 'M', atX: 0.55, expected: `P! N! M! O! ${grouped} D` },
    'onto itself, before the middle':                       { drag: 'P', atX: 0.45, expected: `P! O! N! M! ${grouped} D` },
    'onto itself, after the middle':                        { drag: 'P', atX: 0.55, expected: `P! O! N! M! ${grouped} D` },
    'an unpinned tab, before the middle':                   { drag: 'D', atX: 0.45, expected: `P! O! N! M! ${grouped} D^GT` },
    'an unpinned tab, after the middle':                    { drag: 'D', atX: 0.55, expected: `P! O! N! M! ${grouped} D^GT` },
    'a pinned tab, before the middle without group tab':    { drag: 'N', atX: 0.45, bundled: false, expected: 'N! P! O! M! D' },
    'a pinned tab, after the middle without group tab':     { drag: 'N', atX: 0.55, bundled: false, expected: 'P! N! O! M! D' },
    'an unpinned tab, before the middle without group tab': { drag: 'D', atX: 0.45, bundled: false, expected: 'D! P! O! N! M!' },
    'an unpinned tab, after the middle without group tab':  { drag: 'D', atX: 0.55, bundled: false, expected: 'P! D! O! N! M!' },
  }).flatMap(([name, params]) => [false, true].flatMap(native => {
    const label = `${name}${native ? ', from the tab bar' : ''}`;
    return [
      [label, { ...params, native }],
      [`${label}, in RTL`, mirrored({ ...params, native })],
    ];
  })));
})();

// Tabs dragged from the tab bar of Firefox are found by their URL. The position
// is not adjusted to them if it is unknown whether the dragged one is pinned.
export async function testDropNativeTabWithUnknownPinnedState(t) {
  const url = 'about:blank?X';
  const destination = t.windowId;
  await t.openTabs('P pinned', { verify: false });
  for (const [name, pinned] of [['X', false], ['Y', true]]) {
    t.windowId = await t.openWindow({});
    await t.openTabs(name, { urls: { [name]: url }, verify: false });
    await t.api('tabs.update', t.id(name), { active: true, pinned });
  }
  t.windowId = destination;
  await t.sleep(1000);

  await drop(t, {
    internalData: { 'text/x-moz-text-internal': url },
    dropEffect:   'link',
    to:           substance(t, 'P'),
    atX:          0.45,
  });
  await t.sleep(1000);

  // Which of them is moved is not specified, but it goes after the pinned tab.
  const tabs = await t.tabs();
  assert.strictEqual(tabs[0].id, t.id('P'));
  assert.ok([t.id('X'), t.id('Y')].includes(tabs[1].id), `moved tab: ${tabs[1].url}`);
  assert.ok(tabs[1].pinned);
}

// Links dropped on a pinned tab are not affected by whether tabs are pinned.
// Only the indicator tells the side of the tab.
export async function testDropLinkOnPinnedTab(t, { atX, rtl, indicator, expected }) {
  await t.openTabs('P pinned', { verify: false });
  const count = (await t.tabs()).length;
  await t.assertDirection(rtl);
  const { dropPositions } = await drop(t, {
    data:       { 'text/uri-list': 'about:blank?L' },
    dropEffect: 'link',
    to:         substance(t, 'P'),
    atX,
  });
  if (indicator)
    assert.deepStrictEqual(dropPositions, [`tab:${indicator}`]);
  const link = await t.waitFor(async () => (await t.tabs()).find(tab => tab.url == 'about:blank?L'), tab => !!tab, 5000);
  t.ids.set('L', link.id);
  await t.sleep(1000);
  assert.strictEqual((await t.tabs()).length, count + 1);
  await assertWindows(t, [[t.windowId, expected]]);
}
testDropLinkOnPinnedTab.params = {
  'before the middle': { atX: 0.45, expected: 'P! L A B C' },
  'after the middle':  { atX: 0.55, expected: 'P! L A B C' },
  'at the left':       { atX: 0.1, indicator: 'before', expected: 'P! L A B C' },
  'at the right':      { atX: 0.9, indicator: 'after', expected: 'P! L A B C' },
};
Object.assign(testDropLinkOnPinnedTab.params, Object.fromEntries(Object.entries(testDropLinkOnPinnedTab.params)
  .map(([name, params]) => [`${mirroredName(name)}, in RTL`, mirrored(params)])));

// The area to pin tabs appears only in a window without pinned tabs.
export async function testDropTabOnPinDropArea(t, { drag, sameWindow, copy, expected, expectedSource }) {
  const destination = t.windowId;
  const source = sameWindow ? destination : await t.openWindow({});
  t.windowId = source;
  if (!sameWindow)
    await openSidebar(t);
  await t.openTabs(`
    D index=99
      E index=99
  `, { verify: false });
  if (drag == 'D')
    await t.collapse('D'); // to drag the whole tree
  const originals = new Map([...t.ids]);
  t.windowId = destination;
  await t.sleep(1000);
  const count = (await t.tabs()).length;

  await drop(t, {
    dragFrom: { windowId: source, selector: substance(t, drag) },
    hover:    PIN_DROP_HOVER,
    to:       '#pinned-tabs-container',
    ...(copy ? { dropEffect: 'copy', init: { ctrlKey: true } } : {}),
  });
  if (copy)
    await t.waitFor(() => t.tabs(), tabs => tabs.length > count, 5000);
  await t.sleep(1000);

  await assertWindows(t, [
    [destination, expected],
    ...(sameWindow ? [] : [[source, expectedSource]]),
  ], { originals });
}
testDropTabOnPinDropArea.params = {
  'a tab in the same window':          { sameWindow: true, drag: 'C', expected: 'C! A B D E^D' },
  'a tree in the same window':         { sameWindow: true, drag: 'D', expected: 'D! E! A B C' },
  'a tree from another window':        { drag: 'D', expected: 'D! E! A B C', expectedSource: '' },
  'a tab copied in the same window':   { sameWindow: true, copy: true, drag: 'C', expected: "C'! A B C D E^D" },
  'a tree copied from another window': { copy: true, drag: 'D', expected: "D'! E'! A B C", expectedSource: 'D E^D' },
};

// A native tab group cannot be pinned: it is placed below pinned tabs without
// being broken, wherever on a pinned tab it is dropped.
export async function testDropTabGroupOnPinnedTab(t, { sameWindow, faviconize = true, to = 'P', at, atX, bundled, onlyPinned, otherGroup, atTop, tree }) {
  await t.configure({ faviconizePinnedTabs: faviconize });
  const destination = t.windowId;
  await t.openTabs(`
    P pinned
    Q pinned
  `, { verify: false });
  const groupNames = new Map();
  if (bundled) {
    await t.configure({ autoGroupNewTabsFromPinned: true });
    await t.openAll(['R', 'S'].map(name => [name, { openerTabId: t.id('P'), url: `about:blank?${name}`, active: false }]), { parallel: true });
    const groupTab = await t.waitFor(async () => (await t.tabs()).find(tab => tab.url.includes('group-tab')), tab => !!tab, 5000);
    t.ids.set('GT', groupTab.id);
  }
  if (onlyPinned) {
    await t.api('tabs.update', t.id('P'), { active: true });
    await t.api('tabs.remove', t.idsOf(['A', 'B', 'C']));
  }
  if (otherGroup) {
    const otherGroupId = await t.api('tabs.group', { tabIds: t.idsOf(['A', 'B']), createProperties: { windowId: destination } });
    groupNames.set(otherGroupId, 'H');
  }
  const source = sameWindow ? destination : await t.openWindow({});
  t.windowId = source;
  if (!sameWindow)
    await openSidebar(t);
  await t.openTabs(tree ? `
    D index=99
    E index=99
      F index=99
  ` : `
    D index=99
    E index=99
    F index=99
  `, { verify: false });
  const groupId = await t.api('tabs.group', { tabIds: t.idsOf(['E', 'F']), createProperties: { windowId: source } });
  groupNames.set(groupId, 'G');
  if (atTop)
    await t.api('tabGroups.move', groupId, { index: 2 });
  const originals = new Map([...t.ids]);
  await t.sleep(1000);

  t.windowId = destination;
  await drop(t, {
    dragFrom: { windowId: source, selector: `#group-${groupId} tab-item-substance` },
    to:       substance(t, to),
    at,
    atX,
  });
  await t.sleep(1000);

  const group = tree ? 'E@G F^E@G' : 'E@G F@G';
  const others = onlyPinned ? '' :
    bundled ? 'GT R^GT S^GT A B C' :
      otherGroup ? 'A@H B@H C' :
        'A B C';
  await assertWindows(t, [
    [destination, `P! Q! ${group} ${others}${sameWindow ? ' D' : ''}`.replace(/ +/g, ' ').trim()],
    ...(sameWindow ? [] : [[source, 'D']]),
  ], { originals, groupNames });
}
testDropTabGroupOnPinnedTab.params = Object.fromEntries(Object.entries({
  'the left half':                              { atX: 0.1 },
  'the right half':                             { atX: 0.9 },
  'the upper half, in the list':                { faviconize: false, at: 0.1 },
  'the lower half, in the list':                { faviconize: false, at: 0.9 },
  'the right half of the last one':             { to: 'Q', atX: 0.9 },
  'before the middle with a bundled group tab': { atX: 0.45, bundled: true },
  'after the middle with a bundled group tab':  { atX: 0.55, bundled: true },
  'the right half, above another group':        { atX: 0.9, otherGroup: true },
  'the right half, with a group of a tree':     { atX: 0.9, tree: true },
}).flatMap(([name, params]) => [true, false].map(sameWindow => [
  `${name}${sameWindow ? '' : ', from another window'}`,
  { ...params, sameWindow },
])));
// There is no unpinned tab only with a group of another window, and the group
// can be already at the top only in the same window.
Object.assign(testDropTabGroupOnPinnedTab.params, {
  'the right half without unpinned tabs, from another window': { atX: 0.9, onlyPinned: true },
  'the right half, the group at the top':                      { atX: 0.9, atTop: true, sameWindow: true },
});

// A pinned tab dragged above pinned tabs in the same window must be kept pinned.
export async function testDropPinnedTabAbovePinnedTabs(t) {
  await t.openTabs(`
    P pinned
    O pinned
    N pinned
  `, { verify: false });
  const others = (await t.tabs()).filter(tab => !tab.pinned).map(tab => tab.id);
  await t.api('tabs.update', t.id('P'), { active: true });
  await t.api('tabs.remove', others);
  await t.sleep(500);

  await drop(t, { from: substance(t, 'N'), to: '#tabbar', at: -0.02 });

  await assertWindows(t, [[t.windowId, 'N! P! O!']]);
}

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
  await t.sleep(1000);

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
  await t.sleep(1500);

  assert.deepStrictEqual(await describe(), before);
}
testDropNativeTabAcrossPrivateBrowsing.params = Object.fromEntries([true, false].flatMap(fromPrivate => Object.entries({
  'a pinned tab on a tab':           { pinned: true, to: 'E' },
  'an unpinned tab on a pinned tab': { to: 'P' },
  'a grouped tab on a group header': { grouped: true, to: 'header' },
}).map(([name, params]) => [`${fromPrivate ? 'from' : 'to'} a private window, ${name}`, { ...params, fromPrivate }])));
