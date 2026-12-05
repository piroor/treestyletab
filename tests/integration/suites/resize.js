// Tests of resizing areas of the sidebar with the mouse.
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

export async function testResizeSubPanel(t, params) {
  await t.openTabs('A');
  await t.waitFor(() => t.dom('#subpanel'), found => found?.src?.includes('panel.html'), 10000);
  await t.sleep(1000);
  const height = async () => (await t.dom('#subpanel-container')).height;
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
