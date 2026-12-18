/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of the height of the area for pinned tabs. Each pinned tab is a row, with
// "faviconizePinnedTabs: false". Resizing with the mouse is emulated with
// synthesized events: see also tests/integration/suites/resize.js.
import assert from 'assert';

export { setup, windowParams } from './sidebar.js';

export const configs = {
  faviconizePinnedTabs:            false,
  maxPinnedTabsRowsAreaPercentage: 50,
};

const RESIZER = '#pinned-tabs-container-resizer';

const dom = (t, selector, events) => t.command('sidebarDom', { windowId: t.windowId, selector, events });

const areaHeight = async t => (await dom(t, '#pinned-tabs-container')).height;

// waits until the height satisfies the condition, and returns the height
async function waitHeight(t, condition) {
  await t.sleep(300);
  return t.waitFor(() => areaHeight(t), condition);
}

async function assertHeight(t, expected, message) {
  const height = await waitHeight(t, height => Math.abs(height - expected) <= 1);
  assert(Math.abs(height - expected) <= 1, `${message}: ${height}, expected: ${expected}`);
}

const pinnedNames = count => Array.from({ length: count }, (_value, i) => `P${i}`);

// Opens pinned tabs, and returns the height of a row and the other height of the
// area.
async function openPinnedTabs(t, count) {
  await t.openTabs([...pinnedNames(count).map(name => `${name} pinned`), 'A'].join('\n'), { verify: false });
  const row = (await dom(t, `#tab-${t.id('P0')}`)).height;
  const height = await waitHeight(t, height => height > 0);
  // "offset" is a margin included in the height for all rows
  return { row, offset: Math.max(0, height - (row * count)) };
}

async function addPinnedTabs(t, ...names) {
  for (const name of names) {
    await t.open(name, { pinned: true, active: false });
  }
  await t.settle();
}

// drags the resizer vertically
async function resize(t, distance) {
  const { center } = await dom(t, RESIZER);
  const init = clientY => ({ button: 0, clientY });
  await dom(t, RESIZER, [
    { type: 'mousedown', init: init(center.y) },
    { type: 'mousemove', init: init(center.y + distance) },
    { type: 'mouseup', init: init(center.y + distance) },
  ]);
}

// the height given for many rows, which is limited by the ratio
async function maxAutoHeight(t, row) {
  const height = await areaHeight(t);
  const tabbar = (await dom(t, '#tabbar-container')).height;
  assert(height <= (tabbar * 0.5) + 1, `limited by the ratio: ${height} of ${tabbar}`);
  assert(height > (tabbar * 0.5) - row - 1, `as large as possible: ${height} of ${tabbar}`);
  return height;
}

export async function testHeightForRows(t) {
  const { row, offset } = await openPinnedTabs(t, 3);
  await assertHeight(t, (row * 3) + offset, 'all rows are shown');
}

export async function testExpandAutomatically(t) {
  const { row, offset } = await openPinnedTabs(t, 2);
  await addPinnedTabs(t, 'Q');
  await assertHeight(t, (row * 3) + offset, 'expanded for a new row');
}

export async function testLimitOfAutomaticExpansion(t) {
  const { row } = await openPinnedTabs(t, 2);
  await addPinnedTabs(t, ...pinnedNames(20).map(name => `Q${name}`));
  await waitHeight(t, height => height > row * 3);
  const height = await maxAutoHeight(t, row);
  assert(height < row * 22, 'not all rows are shown');
  assert(await dom(t, '#pinned-tabs-container.overflow'), 'overflowed');
}

export async function testShrinkAutomatically(t, { operation }) {
  const { row, offset } = await openPinnedTabs(t, 4);
  await operation(t, 'P3');
  await assertHeight(t, (row * 3) + offset, 'shrunk for the removed row');
}
const closeTab = (t, name) => t.close(name);
const unpinTab = (t, name) => t.update(name, { pinned: false });
const moveTabToAnotherWindow = async (t, name) => {
  const windowId = await t.openWindow({});
  await t.api('tabs.move', t.id(name), { windowId, index: 0 });
  await t.settle();
};
testShrinkAutomatically.params = {
  'closed':                  { operation: closeTab },
  'unpinned':                { operation: unpinTab },
  'moved to another window': { operation: moveTabToAnotherWindow },
};

export async function testNoAreaWithoutPinnedTabs(t) {
  await openPinnedTabs(t, 1);
  await t.close('P0');
  await assertHeight(t, 0, 'no area');
}

export async function testResize(t) {
  const { row } = await openPinnedTabs(t, 4);
  await resize(t, -row * 2);
  await assertHeight(t, row * 2, 'shrunk');
}

export async function testNotSmallerThanOneRow(t) {
  const { row } = await openPinnedTabs(t, 4);
  await resize(t, -row * 10);
  await assertHeight(t, row, 'a row is shown at least');
}

export async function testNotLargerThanRows(t) {
  const { row, offset } = await openPinnedTabs(t, 3);
  await resize(t, row * 5);
  await assertHeight(t, (row * 3) + offset, 'no empty row');
}

// The user can enlarge the area over the limit of automatic expansion.
export async function testResizeOverLimitOfAutomaticExpansion(t) {
  const { row } = await openPinnedTabs(t, 20);
  const before = await maxAutoHeight(t, row);
  await resize(t, row * 2);
  await assertHeight(t, before + (row * 2), 'enlarged');
}

export async function testResetByDoubleClick(t, { count, distance }) {
  const { row } = await openPinnedTabs(t, count);
  const before = await areaHeight(t);
  await resize(t, row * distance);
  await waitHeight(t, height => height != before);
  await dom(t, RESIZER, [{ type: 'dblclick', init: { button: 0, detail: 2 } }]);
  await assertHeight(t, before, 'reset to the automatic height');
}
testResetByDoubleClick.params = {
  'shrunk':   { count: 4, distance: -2 },
  'enlarged': { count: 20, distance: 2 },
};

// the height is adjusted automatically again after it is reset
export async function testExpandAfterResetByDoubleClick(t) {
  const { row, offset } = await openPinnedTabs(t, 3);
  await resize(t, -row);
  await dom(t, RESIZER, [{ type: 'dblclick', init: { button: 0, detail: 2 } }]);
  await addPinnedTabs(t, 'Q');
  await assertHeight(t, (row * 4) + offset, 'expanded');
}

// The height chosen by the user is kept for new rows.
export async function testKeepResizedHeight(t) {
  const { row } = await openPinnedTabs(t, 4);
  await resize(t, -row * 2);
  await addPinnedTabs(t, 'Q');
  await assertHeight(t, row * 2, 'kept');
}

export async function testShrinkResizedAreaForRemovedRows(t, { operation }) {
  const { row, offset } = await openPinnedTabs(t, 4);
  await resize(t, -row);
  await assertHeight(t, row * 3, 'shrunk by the user');
  await operation(t, 'P3');
  await operation(t, 'P2');
  await assertHeight(t, (row * 2) + offset, 'no empty row');
}
testShrinkResizedAreaForRemovedRows.params = {
  'closed':                  { operation: closeTab },
  'unpinned':                { operation: unpinTab },
  'moved to another window': { operation: moveTabToAnotherWindow },
};

// The last row is revealed entirely, when more than half of it is visible.
export async function testSnapToLastRow(t) {
  const { row, offset } = await openPinnedTabs(t, 3);
  await resize(t, -Math.round(row * 0.25) - offset);
  await assertHeight(t, (row * 3) + offset, 'snapped');
}

// The active tab in the visible range must not be scrolled to after the sidebar
// page is reloaded.
export async function testNoScrollToVisibleActivePinnedTabAfterReload(t, { resize: shouldResize }) {
  const { row, offset } = await openPinnedTabs(t, 3);
  if (shouldResize) {
    await resize(t, -row);
    await assertHeight(t, row * 2, 'shrunk to two rows');
  }
  else {
    const tabbar = (await dom(t, '#tabbar-container')).height;
    await t.configure({ maxPinnedTabsRowsAreaPercentage: ((row * 2) + offset + 5) * 100 / tabbar });
    await assertHeight(t, row * 2, 'limited to two rows');
  }
  const before = await areaHeight(t);
  await t.activate('P1');
  assert.strictEqual((await dom(t, '#pinned-tabs-container')).scrollTop, 0, 'not scrolled before reloading');

  await t.command('reloadSidebarPage', { windowId: t.windowId });
  await t.sleep(500);
  await t.waitFor(
    () => t.send({ type: t.k.kCOMMAND_PING_TO_SIDEBAR, windowId: t.windowId }).catch(() => null),
    pong => !!pong,
    5000
  );
  await t.settle();
  await t.waitFor(() => areaHeight(t), height => Math.abs(height - before) <= 1);
  await t.sleep(500); // for a possible smooth scroll
  const { scrollTop, height } = await dom(t, '#pinned-tabs-container');
  assert.strictEqual(scrollTop, 0, `must not be scrolled (height: ${before} => ${height})`);
}
testNoScrollToVisibleActivePinnedTabAfterReload.params = {
  'resized':   { resize: true },
  'automatic': { resize: false },
};
