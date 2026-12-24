/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Helpers for tests about left and right, which depend on the direction of the
// UI and on the side of the sidebar.
import assert from 'assert';

// Adds cases in right-to-left languages to "params".
export const inBothDirections = params => Object.fromEntries(Object.entries(params).flatMap(([name, value]) => [
  [name, { ...value, rtl: false }],
  [`${name}, in RTL`, { ...value, rtl: true }],
]));

export const oppositeSide = side => side == 'left' ? 'right' : 'left';

// The regular position of the sidebar is the start side of the window.
export const sideOfPosition = (position, rtl) => position == 'inverted' ? oppositeSide(rtl ? 'right' : 'left') : (rtl ? 'right' : 'left');

export const positionConfig = (t, position) => ({
  auto:     t.k.kTABBAR_POSITION_AUTO,
  regular:  t.k.kTABBAR_POSITION_REGULAR,
  inverted: t.k.kTABBAR_POSITION_INVERTED,
})[position];

const waitForSidebar = async t => {
  const pong = await t.waitFor(
    () => t.send({ type: t.k.kCOMMAND_PING_TO_SIDEBAR, windowId: t.windowId }).catch(() => null),
    pong => !!pong,
    5000
  );
  assert(pong, 'failed to initialize sidebar within 5 sec');
  await t.sleep(1000);
};

// Opens the sidebar page in another window. It is always at the left side of the
// window.
export async function openPopupSidebar(t, { width = 600, height = 500 } = {}) {
  await t.openWindow({
    url:  `${t.k.kSHORTHAND_URIS.tabbar}?windowId=${t.windowId}`,
    type: 'popup',
    width,
    height,
  });
  await waitForSidebar(t);
}

// runs a function in the sidebar page opened by openPopupSidebar()
export const inSidebar = (t, operation, params) =>
  t.device.runInPage(`/sidebar/sidebar.html?windowId=${t.windowId}`, operation, params);

const chrome = (t, script, ...args) => t.device.call('WebDriver:ExecuteScript', { script, args });

// Opens the actual sidebar at the side of the window, for the things depending
// on the physical position of the sidebar.
export async function withActualSidebar(t, side, task) {
  await chrome(t, `Services.prefs.setBoolPref('sidebar.position_start', arguments[0]);`, side == 'left');
  try {
    await t.device.showSidebar();
    await waitForSidebar(t);
    await task();
  }
  finally {
    await t.device.hideSidebars();
    await chrome(t, `Services.prefs.clearUserPref('sidebar.position_start');`);
  }
}

const SHORTCUT_KEYS = { left: '\uE012', right: '\uE014' };

// presses the default shortcut "Alt+Shift+Left" or "Alt+Shift+Right"
export async function pressArrowShortcut(t, direction) {
  const keys = ['\uE00A', '\uE008', SHORTCUT_KEYS[direction]];
  await t.device.performActions([{
    type:    'key',
    id:      'keyboard',
    actions: [
      ...keys.map(value => ({ type: 'keyDown', value })),
      ...keys.reverse().map(value => ({ type: 'keyUp', value })),
    ],
  }]);
  await t.sleep(500);
  await t.settle();
}
