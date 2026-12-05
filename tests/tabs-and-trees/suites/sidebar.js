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
