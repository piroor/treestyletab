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

// The panel with the tree of a collapsed tree must be kept for a while after
// the mouse pointer leaves the tab, to allow moving the pointer onto the panel.
// It must not depend on the state of the tab, which can be reset after the
// panel is shown.
export async function testTooltipOfCollapsedTreeIsKeptAfterLeave(t) {
  await t.configure({
    showCollapsedDescendantsByTooltip: true,
    tabPreviewTooltipRenderIn:         1, // kIN_CONTENT_PANEL_RENDER_IN_SIDEBAR
    tabPreviewTooltipDelayMsec:        0,
  });
  await t.openTabs(`
    A
      B
  `, { verify: false });
  await t.collapse('A');

  const substanceSelector = `#tab-${t.id('A')} tab-item-substance`;
  const panelSelector = '.in-content-panel-root.tab-preview-panel.extended .in-content-panel.open';
  const isPanelOpen = async () => {
    try {
      return !!(await t.command('sidebarDom', { windowId: t.windowId, selector: panelSelector }));
    }
    catch(_error) {
      return false;
    }
  };

  try {
    await t.device.grantPermissions([], ALL_URLS);
    await t.sleep(200);
    await t.command('sidebarDom', {
      windowId: t.windowId,
      selector: substanceSelector,
      events:   [{ type: 'mouseenter' }],
    });
    assert(await t.waitFor(isPanelOpen, open => open, 5000),
           'the panel should be shown when the pointer enters the collapsed tree');

    await t.command('sidebarDom', {
      windowId: t.windowId,
      selector: substanceSelector,
      events:   [{ type: 'mouseleave' }],
    });
    await t.sleep(150);
    assert(await isPanelOpen(),
           'the panel should be kept just after the pointer leaves the tab');
    assert(await t.waitFor(async () => !(await isPanelOpen()), closed => closed, 3000),
           'the panel should be hidden after the delay');
  }
  finally {
    await t.device.revokePermissions([], ALL_URLS);
  }
}

// The delayed hide for a tab must not reset the state for another tab hovered
// while it is waiting.
export async function testTooltipOfCollapsedTreeIsKeptAfterLeaveOfAnotherTree(t) {
  await t.configure({
    showCollapsedDescendantsByTooltip: true,
    tabPreviewTooltipRenderIn:         1, // kIN_CONTENT_PANEL_RENDER_IN_SIDEBAR
    tabPreviewTooltipDelayMsec:        0,
  });
  await t.openTabs(`
    A
      A1
    B
      B1
  `, { verify: false });
  await t.collapse('*');

  const panelSelector = '.in-content-panel-root.tab-preview-panel.extended .in-content-panel.open';
  const isPanelOpen = async () => {
    try {
      return !!(await t.command('sidebarDom', { windowId: t.windowId, selector: panelSelector }));
    }
    catch(_error) {
      return false;
    }
  };
  const dispatch = (name, type) => t.command('sidebarDom', {
    windowId: t.windowId,
    selector: `#tab-${t.id(name)} tab-item-substance`,
    // mouseleave of the tab must not bubble up to the tab bar, as the actual one
    events:   [{ type, init: { bubbles: false } }],
  });

  try {
    await t.device.grantPermissions([], ALL_URLS);
    await t.sleep(200);
    await dispatch('A', 'mouseenter');
    assert(await t.waitFor(isPanelOpen, open => open, 5000),
           'the panel should be shown for the first tree');
    const leftAt = Date.now();
    await dispatch('A', 'mouseleave');
    await dispatch('B', 'mouseenter');
    assert(await t.waitFor(isPanelOpen, open => open, 5000),
           'the panel should be shown for the second tree');
    // Wait until the delayed hide for the first tree is done.
    await t.sleep(Math.max(0, 700 - (Date.now() - leftAt)));
    assert(await isPanelOpen(),
           'the panel for the second tree should not be hidden by the delayed hide for the first tree');

    await dispatch('B', 'mouseleave');
    await t.sleep(150);
    assert(await isPanelOpen(),
           'the panel should be kept just after the pointer leaves the second tree');
    assert(await t.waitFor(async () => !(await isPanelOpen()), closed => closed, 3000),
           'the panel should be hidden after the delay');
  }
  finally {
    await t.device.revokePermissions([], ALL_URLS);
  }
}
