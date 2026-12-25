/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of dropping on the sidebar, about pinned tabs.
//
// The sidebar page is opened in another window, and drag and drop operations are
// emulated with synthesized events, because drag sessions cannot be started by
// emulated mouse operations.
import assert from 'assert';
import {
  assertResult,
  assertWindows,
  describeTabs,
  drop,
  substance,
} from '../drag-and-drop-helpers.js';
import { setup as openSidebar } from './sidebar.js';

export { setup, windowParams } from '../drag-and-drop-helpers.js';

// Pinned tabs are laid out from the right in right-to-left languages, so a
// horizontal position has the opposite meaning there. This gives the case which
// must have the same result. The exact middle (0.5) is on the boundary, so cases
// at it, which are after the boundary, are mirrored to just before the middle.
const mirrored = params => ({ ...params, rtl: true, atX: 1 - (params.atX ?? 0.55) });

const mirroredName = name => name.replace(/\b(left|right)\b/, side => side == 'left' ? 'right' : 'left');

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
  await t.ready();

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
  await t.ready();

  const errorsBefore = (await t.command('dragDropErrors')).length;
  await t.command('closeTabOnAPICall', { method: 'tabs.update', changedKey: 'pinned' });
  await drop(t, {
    dragFrom:   { windowId: source, selector: substance(t, 'R') },
    to:         substance(t, 'P'),
    atX:        0.1,
    dropEffect: 'copy',
    init:       { ctrlKey: true },
  });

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
  await t.ready();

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
  await t.ready();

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
  await t.ready();
  const originals = new Map([...t.ids]);

  await drop(t, {
    dragFrom: { windowId: source, selector: substance(t, grab) },
    windowId: destination,
    to:       to == 'counter' ? 'tab-item[type="group-collapsed-members-counter"] tab-item-substance' :
      to == 'header' ? `#group-${headerGroup} tab-item-substance` :
        substance(t, to),
    at,
  });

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
  await t.waitLoaded(); // a tab dragged from the tab bar is found by its URL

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
  await t.ready();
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
  await t.waitLoaded(); // the dragged tab is found by its URL

  await drop(t, {
    internalData: { 'text/x-moz-text-internal': url },
    dropEffect:   'link',
    to:           substance(t, 'P'),
    atX:          0.45,
  });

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
  await t.idle();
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
  await t.ready();
  const count = (await t.tabs()).length;

  await drop(t, {
    dragFrom: { windowId: source, selector: substance(t, drag) },
    hover:    PIN_DROP_HOVER,
    to:       '#pinned-tabs-container',
    ...(copy ? { dropEffect: 'copy', init: { ctrlKey: true } } : {}),
  });
  if (copy)
    await t.waitFor(() => t.tabs(), tabs => tabs.length > count, 5000);
  await t.idle();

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
  await t.ready();

  t.windowId = destination;
  await drop(t, {
    dragFrom: { windowId: source, selector: `#group-${groupId} tab-item-substance` },
    to:       substance(t, to),
    at,
    atX,
  });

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
  await t.ready();

  await drop(t, { from: substance(t, 'N'), to: '#tabbar', at: -0.02 });

  await assertWindows(t, [[t.windowId, 'N! P! O!']]);
}
