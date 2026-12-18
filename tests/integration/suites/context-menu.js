/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of the context menu opened with the mouse.
import assert from 'assert';

const menuOf = t => t.inWindow(t.windowId, `const popup = win.SidebarController.browser.contentDocument.getElementById('contentAreaContextMenu');
  // the menu is created when it is opened at first
  if (!popup)
    return { state: 'closed', items: [] };
  return {
    state: popup.state,
    items: Array.from(popup.children)
      .filter(item => !item.hidden && item.localName != 'menuseparator')
      .map(item => ({ id: item.id, label: item.getAttribute('label') })),
  };`);

// The sub panel sends "override-context" when the right button is pressed.
export async function testOverrideContextWhileRightButtonPressed(t, { duration }) {
  await t.openTabs('A');
  const panel = await t.waitFor(() => t.dom('#subpanel'), found => found?.src?.includes('panel.html'), 10000);
  assert(panel?.src?.includes('panel.html'), 'the sub panel must be loaded');
  await t.sleep(2000);

  const [x, y] = await t.pointOf('#subpanel');
  await t.assertOperable([x, y]);
  // the sub panel gets the information of the window on "mouseover"
  await t.moveTo([x - 30, y]);
  await t.glide([x - 30, y], [x, y], 6);
  await t.press('right');
  await t.sleep(duration);
  await t.release('right');

  const menu = await t.waitFor(() => menuOf(t), menu => menu.state == 'open', 5000);
  assert.strictEqual(menu.state, 'open', 'the menu must be opened');
  assert(menu.items.some(item => item.label?.startsWith('item of the sub panel')),
         `the menu for the tab must be opened: ${JSON.stringify(menu.items)}`);
  assert.deepStrictEqual(menu.items.filter(item => /^context-(navigation|savepage|selectall)/.test(item.id)), [],
                         'the menu of the page must not be opened');
  await t.inWindow(t.windowId, `win.SidebarController.browser.contentDocument.getElementById('contentAreaContextMenu').hidePopup();`);
}
testOverrideContextWhileRightButtonPressed.withHelper = true;
testOverrideContextWhileRightButtonPressed.params = {
  'released immediately':    { duration: 50 },
  'released after a second': { duration: 1000 },
};
