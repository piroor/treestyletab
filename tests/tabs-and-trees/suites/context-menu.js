/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

export const configs = { warnOnCloseTabs: false };

const clickMenu = async (t, menuItemId, name) => {
  await t.send({ type: t.k.kCONTEXT_MENU_CLICK, info: { menuItemId } }, { sanitizedTab: t.id(name) });
  await t.settle();
};

export async function testCloseTabsToTopTabs(t) {
  await t.openTabs(`
    A
    B
    C
    D
    P pinned
  `, { verify: false });
  await clickMenu(t, 'context_closeTabsToTheStart', 'C');
  await t.assertClosed(['A', 'B'], 'tabs must be closed');
  await t.assertOpen(['P', 'C', 'D'], 'specified tabs and pinned tabs must be open');
}

export async function testCloseTabsToBottomTabs(t) {
  await t.openTabs(`
    A
    B
    C
    D
    P1 pinned
    P2 pinned
  `, { verify: false });
  await clickMenu(t, 'context_closeTabsToTheEnd', 'B');
  await t.assertClosed(['C', 'D'], 'tabs must be closed');
  await t.assertOpen(['P1', 'P2', 'A', 'B'], 'specified tab must be open');

  await clickMenu(t, 'context_closeTabsToTheEnd', 'P1');
  await t.assertClosed(['A', 'B'], 'tabs must be closed');
  await t.assertOpen(['P1', 'P2'], 'pinned tabs must be open');
}

export async function testCloseOtherTabs(t) {
  await t.openTabs(`
    A
    B
    C
    D
  `, { verify: false });
  await clickMenu(t, 'context_closeOtherTabs', 'B');
  await t.assertClosed(['A', 'C', 'D'], 'tabs must be closed');
  await t.assertOpen(['B'], 'specified tab must be open');
}
