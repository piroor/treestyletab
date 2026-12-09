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
