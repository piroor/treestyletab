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
