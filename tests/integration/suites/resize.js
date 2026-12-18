/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of resizing areas of the sidebar with the mouse, and of other mouse
// operations on the elements to resize them.
import assert from 'assert';

// the pointer is released inside or outside of the sidebar
const RELEASED = {
  'released in the sidebar':      { outside: false },
  'released outside the sidebar': { outside: true },
};

// Drags the element vertically, and returns the position where the pointer is
// released.
async function dragVertically(t, selector, distance, { outside }) {
  const from = await t.pointOf(selector);
  const to = [from[0] + (outside ? await t.pixels(500) : 0), from[1] + await t.pixels(distance)];
  await t.drag(from, to);
  return to;
}

// the pointer must not resize the area anymore after it is released
async function assertNotFollowing(t, released, getSize) {
  const size = await getSize();
  await t.glide(released, [released[0], released[1] - await t.pixels(40)]);
  await t.sleep(500);
  assert.strictEqual(await getSize(), size, 'not resized after released');
}

const assertNear = (actual, expected, message) =>
  assert(Math.abs(actual - expected) <= 3, `${message}: ${actual}, expected: ${expected}`);

// opens the sidebar with a sub panel, and returns a function to get its height
async function setUpSubPanel(t) {
  await t.openTabs('A');
  await t.waitFor(() => t.dom('#subpanel'), found => found?.src?.includes('panel.html'), 10000);
  await t.sleep(1000);
  return async () => (await t.dom('#subpanel-container')).height;
}

export async function testResizeSubPanel(t, params) {
  const height = await setUpSubPanel(t);
  const before = await height();

  // dragged downward to shrink, because the height has an upper limit
  const released = await dragVertically(t, '#subpanel-header', 80, params);
  assertNear(await height(), before - 80, 'shrunk');
  // the height of the contents without the header
  assertNear(await t.command('getConfig', { key: 'lastSubPanelHeight' }), (await t.dom('#subpanel')).height, 'saved');
  await assertNotFollowing(t, released, height);
}
testResizeSubPanel.withHelper = true;
testResizeSubPanel.params = RELEASED;

export async function testResizePinnedTabsArea(t, params) {
  await t.openTabs(`
    A pinned
    B pinned
    C pinned
    D pinned
    E
  `);
  await t.sleep(1000);
  const resizer = '#pinned-tabs-container-resizer';
  const position = async () => (await t.dom(resizer)).center.y;
  const rowHeight = (await t.dom(`#tab-${t.id('A')}`)).height;
  const before = await position();

  // dragged upward to shrink
  const released = await dragVertically(t, resizer, -rowHeight * 2, params);
  assertNear(await position(), before - (rowHeight * 2), 'shrunk');
  await assertNotFollowing(t, released, position);
}
testResizePinnedTabsArea.configs = { faviconizePinnedTabs: false };
testResizePinnedTabsArea.params = RELEASED;

// Buttons on the header work, though the header handles the mouse to resize.
export async function testClickButtonsOnSubPanelHeader(t) {
  const height = await setUpSubPanel(t);
  const before = await height();
  const toggle = async () => t.click(await t.pointOf('#subpanel-toggler'));

  await toggle();
  const collapsed = await height();
  assertNear(collapsed, (await t.dom('#subpanel-header')).height, 'collapsed');
  await toggle();
  assertNear(await height(), before, 'expanded');

  await t.click(await t.pointOf('#subpanel-selector-anchor'));
  assert(await t.dom('#subpanel-selector.open'), 'the list of sub panels is opened');
  assertNear(await height(), before, 'not resized');
}
testClickButtonsOnSubPanelHeader.withHelper = true;

export async function testDoubleClickSubPanelHeader(t) {
  const height = await setUpSubPanel(t);
  const before = await height();
  const doubleClick = async () => t.doubleClick(await t.pointOf('#subpanel-header'));

  await doubleClick();
  assertNear(await height(), (await t.dom('#subpanel-header')).height, 'collapsed');
  assert.strictEqual(await t.command('getConfig', { key: 'lastSubPanelHeight' }), 0, 'saved');
  await doubleClick();
  assertNear(await height(), before, 'expanded');
}
testDoubleClickSubPanelHeader.withHelper = true;

export async function testDoubleClickPinnedTabsResizer(t) {
  await t.openTabs(`
    A pinned
    B pinned
    C pinned
    D pinned
    E
  `);
  await t.sleep(1000);
  const resizer = '#pinned-tabs-container-resizer';
  const position = async () => (await t.dom(resizer)).center.y;
  const rowHeight = (await t.dom(`#tab-${t.id('A')}`)).height;
  const before = await position();

  await dragVertically(t, resizer, -rowHeight * 2, { outside: false });
  assertNear(await position(), before - (rowHeight * 2), 'shrunk');
  await t.doubleClick(await t.pointOf(resizer));
  assertNear(await position(), before, 'reset');
}
testDoubleClickPinnedTabsResizer.configs = { faviconizePinnedTabs: false };
