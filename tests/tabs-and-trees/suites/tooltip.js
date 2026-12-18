/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of tooltips of tabs, which depend on the permission for all URLs. The
// sidebar page is opened in another window, instead of the actual sidebar.
import assert from 'assert';

export { setup, windowParams } from './sidebar.js';

export const configs = {
  tabPreviewTooltip:    true,
  faviconizePinnedTabs: true,
};

const ALL_URLS = ['<all_urls>'];

// The sidebar must follow changes of the permission without being reloaded: the
// legacy tooltip is replaced with the tab preview, if it is granted.
export async function testTooltipFollowsPermission(t) {
  await t.openTabs('A pinned', { verify: false });
  // The tooltip is updated when the mouse pointer enters the tab, after it is
  // invalidated by a change of the config.
  let toggled = false;
  const tooltip = async () => {
    toggled = !toggled;
    await t.configure({ showCollapsedDescendantsByTooltip: toggled });
    await t.sleep(200);
    await t.command('sidebarDom', {
      windowId: t.windowId,
      selector: `#tab-${t.id('A')} tab-item-substance`,
      events:   [{ type: 'mouseover' }],
    });
    await t.sleep(200);
    return (await t.command('sidebarDom', { windowId: t.windowId, selector: `#tab-${t.id('A')}` })).title;
  };

  try {
    await t.device.revokePermissions([], ALL_URLS);
    assert(await t.waitFor(tooltip, title => !!title, 5000),
           'the legacy tooltip should be used without the permission');

    await t.device.grantPermissions([], ALL_URLS);
    assert(!await t.waitFor(tooltip, title => !title, 5000),
           'the tab preview should be used with the permission');

    await t.device.revokePermissions([], ALL_URLS);
    assert(await t.waitFor(tooltip, title => !!title, 5000),
           'the legacy tooltip should be used again after the permission is revoked');
  }
  finally {
    await t.device.revokePermissions([], ALL_URLS);
  }
}

const MOUSELEAVE_MAX_DELAY = 500;

// Sets up collapsed trees whose panel is rendered in the sidebar page, and
// returns helpers to operate them. "maxDelay" is the delay to hide the panel
// after the pointer leaves.
async function prepareCollapsedTrees(t, tree, { maxDelay = MOUSELEAVE_MAX_DELAY } = {}) {
  await t.configure({
    showCollapsedDescendantsByTooltip:          true,
    showCollapsedDescendantsMouseleaveMaxDelay: maxDelay,
    tabPreviewTooltipRenderIn:                  1, // kIN_CONTENT_PANEL_RENDER_IN_SIDEBAR
    tabPreviewTooltipDelayMsec:                 0,
  });
  await t.openTabs(tree, { verify: false });
  await t.collapse('*');
  await t.device.grantPermissions([], ALL_URLS);
  await t.sleep(200);

  const panelSelector = '.in-content-panel-root.tab-preview-panel.extended .in-content-panel.open';
  const isPanelOpen = async () => {
    try {
      return !!(await t.command('sidebarDom', { windowId: t.windowId, selector: panelSelector }));
    }
    catch(_error) {
      return false;
    }
  };
  // These events must not bubble up, as the actual ones: a mouseleave of a tab
  // must not reach the tab bar.
  const dispatch = (selector, type) => t.command('sidebarDom', {
    windowId: t.windowId,
    selector,
    events:   [{ type, init: { bubbles: false } }],
  });
  const substance = name => `#tab-${t.id(name)} tab-item-substance`;
  return {
    isPanelOpen,
    enter:         name => dispatch(substance(name), 'mouseenter'),
    leave:         name => dispatch(substance(name), 'mouseleave'),
    leaveTabbar:   () => dispatch('#tabbar', 'mouseleave'),
    waitForOpen:   message => t.waitFor(isPanelOpen, open => open, 5000).then(open => assert(open, message)),
    waitForClosed: message => t.waitFor(async () => !(await isPanelOpen()), closed => closed, 3000 + maxDelay).then(closed => assert(closed, message)),
  };
}

// The panel with the tree of a collapsed tree must be kept for a while after
// the mouse pointer leaves the tab and the sidebar, to allow moving the pointer
// onto the panel. It must not depend on the state of the tab, which can be
// reset after the panel is shown.
export async function testTooltipOfCollapsedTreeIsKeptAfterLeave(t) {
  try {
    // The delay is long enough to check the panel after some operations via
    // the browser, which can take a long time under load.
    const { isPanelOpen, enter, leave, leaveTabbar, waitForOpen, waitForClosed } = await prepareCollapsedTrees(t, `
      A
        B
    `, { maxDelay: 2000 });
    await enter('A');
    await waitForOpen('the panel should be shown when the pointer enters the collapsed tree');

    await leave('A');
    await leaveTabbar();
    await t.sleep(150);
    assert(await isPanelOpen(),
           'the panel should be kept just after the pointer leaves the tab and the sidebar');
    await waitForClosed('the panel should be hidden after the delay');
  }
  finally {
    await t.device.revokePermissions([], ALL_URLS);
  }
}

// The delayed hide for a tab must not reset the state for another tab hovered
// while it is waiting.
export async function testTooltipOfCollapsedTreeIsKeptAfterLeaveOfAnotherTree(t) {
  try {
    const { isPanelOpen, enter, leave, waitForOpen, waitForClosed } = await prepareCollapsedTrees(t, `
      A
        A1
      B
        B1
    `);
    await enter('A');
    await waitForOpen('the panel should be shown for the first tree');
    const leftAt = Date.now();
    await leave('A');
    await enter('B');
    await waitForOpen('the panel should be shown for the second tree');
    // Wait until the delayed hide for the first tree is done.
    await t.sleep(Math.max(0, MOUSELEAVE_MAX_DELAY + 200 - (Date.now() - leftAt)));
    assert(await isPanelOpen(),
           'the panel for the second tree should not be hidden by the delayed hide for the first tree');

    await leave('B');
    await t.sleep(150);
    assert(await isPanelOpen(),
           'the panel should be kept just after the pointer leaves the second tree');
    await waitForClosed('the panel should be hidden after the delay');
  }
  finally {
    await t.device.revokePermissions([], ALL_URLS);
  }
}
