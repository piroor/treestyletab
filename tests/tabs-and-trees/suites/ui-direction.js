/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of menus, dialogs, panels and pages of TST depending on left and right,
// in left-to-right and right-to-left languages. See also sidebar-direction.js.
//
// Positions are often compared in "logical" coordinates, measured from the start
// side of the window: the same ones are expected in both directions.
import assert from 'assert';
import http from 'http';
import {
  inBothDirections,
  oppositeSide,
  sideOfPosition,
  positionConfig,
  openPopupSidebar,
  inSidebar,
  withActualSidebar,
} from '../direction.js';

export const windowParams = { width: 800, height: 600 };

const substance = (t, name) => `#tab-${t.id(name)} tab-item-substance`;

// the key toward the end side
const endKey = rtl => rtl ? 'ArrowLeft' : 'ArrowRight';
const startKey = rtl => rtl ? 'ArrowRight' : 'ArrowLeft';

// dispatches a "keydown" event on the focused element
const press = (t, key) => inSidebar(t, (view, [key]) => {
  view.document.activeElement.dispatchEvent(new view.KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }));
}, [key]);

// Rects of elements in logical coordinates. "start" and "end" are distances from
// the start side of the window.
const logicalRects = (t, rtl, selectors) => inSidebar(t, (view, [rtl, selectors]) => selectors.map(selector => {
  const element = view.document.querySelector(selector);
  if (!element)
    return null;
  const { left, right } = element.getBoundingClientRect();
  const width = view.document.documentElement.clientWidth;
  return rtl ?
    { start: width - right, end: width - left, width } :
    { start: left, end: right, width };
}), [rtl, selectors]);

// Menus overlap the thing they are opened from by some pixels.
const isNear = (value, expected) => Math.abs(value - expected) <= 8;

// ===== menus =====

const MENU_WIDTH = 900;

async function openMenuSidebar(t, rtl) {
  await t.configure({ emulateDefaultContextMenu: true });
  await t.openTabs(`
    A
    B
  `);
  await openPopupSidebar(t, { width: MENU_WIDTH });
  await t.assertDirection(rtl);
}

// Opens a context menu at the distance from the start side.
async function openContextMenu(t, rtl, { selector, distance, init = {} }) {
  const [{ width }] = await logicalRects(t, rtl, ['body']);
  const x = distance < 0 ? width + distance : distance;
  await t.command('sidebarDom', {
    windowId: t.windowId,
    selector,
    events:   [{ type: 'contextmenu', init: { button: 2, clientX: rtl ? width - x : x, clientY: 100, ...init } }],
  });
  await t.sleep(1000);
  return x;
}

// A menu is opened from the pointer toward the end side, or toward the start side
// without enough room.
export async function testMenuAtPointer(t, { distance, rtl }) {
  await openMenuSidebar(t, rtl);
  const x = await openContextMenu(t, rtl, { selector: '#tabbar .newtab-button', distance });
  const [menu] = await logicalRects(t, rtl, ['#newTabButtonContextMenu.open']);
  assert(menu, 'the menu must be opened');
  const hasRoom = menu.width - x >= menu.end - menu.start;
  assert(menu.start >= 0 && menu.end <= menu.width, `inside of the sidebar: ${JSON.stringify(menu)}`);
  assert(isNear(hasRoom ? menu.start : menu.end, x), `next to the pointer at ${x}: ${JSON.stringify(menu)}`);
}
testMenuAtPointer.params = inBothDirections({
  'in the middle':     { distance: 450 },
  'near the end side': { distance: -20 },
});

export async function testSubmenu(t, { distance, rtl }) {
  await openMenuSidebar(t, rtl);
  await openContextMenu(t, rtl, { selector: substance(t, 'A'), distance, init: { ctrlKey: true } });
  await inSidebar(t, view => {
    const item = view.document.querySelector('#tabContextMenu > li.has-submenu:not(.disabled)');
    item.dispatchEvent(new view.MouseEvent('mouseover', { bubbles: true }));
  });
  await t.sleep(1000);
  const [item, submenu] = await logicalRects(t, rtl, ['#tabContextMenu > li.has-submenu.open', '#tabContextMenu > li.has-submenu.open > ul']);
  assert(item && submenu, 'the submenu must be opened');
  const hasRoom = item.width - item.end >= submenu.end - submenu.start;
  assert(submenu.start >= 0 && submenu.end <= submenu.width, `inside of the sidebar: ${JSON.stringify(submenu)}`);
  assert(isNear(hasRoom ? submenu.start : submenu.end, hasRoom ? item.end : item.start),
         `next to the item: ${JSON.stringify({ item, submenu })}`);
}
testSubmenu.params = inBothDirections({
  'at the start side': { distance: 20 },
  'in the middle':     { distance: 450 },
  'at the end side':   { distance: -20 },
});

// The arrow key toward the submenu opens it, and the other one closes it.
export async function testKeysForSubmenu(t, { rtl }) {
  await openMenuSidebar(t, rtl);
  await openContextMenu(t, rtl, { selector: substance(t, 'A'), distance: 100, init: { ctrlKey: true } });
  const isSubmenuItemFocused = () => inSidebar(t, view => !!view.document.activeElement.matches('li.has-submenu'));
  for (let i = 0; i < 30 && !await isSubmenuItemFocused(); i++) {
    await press(t, 'ArrowDown');
  }
  assert(await isSubmenuItemFocused(), 'an item with a submenu must be focused');
  const isOpen = () => inSidebar(t, view => !!view.document.querySelector('#tabContextMenu li.has-submenu.open'));

  await press(t, endKey(rtl));
  await t.sleep(500);
  assert.strictEqual(await isOpen(), true, `opened by ${endKey(rtl)}`);
  const [item, submenu] = await logicalRects(t, rtl, ['#tabContextMenu > li.has-submenu.open', '#tabContextMenu > li.has-submenu.open > ul']);
  assert(submenu.start > item.start, 'the submenu is at the end side');

  await press(t, startKey(rtl));
  await t.sleep(500);
  assert.strictEqual(await isOpen(), false, `closed by ${startKey(rtl)}`);
}
testKeysForSubmenu.params = inBothDirections({ 'the context menu': {} });

// A menu opened from a button is aligned with its start edge, or its end edge
// without enough room.
export async function testMenuFromButton(t, { distance, rtl }) {
  await openPopupSidebar(t, { width: MENU_WIDTH });
  await t.assertDirection(rtl);
  const anchor = '#tabbar .newtab-action-selector-anchor';
  // like custom style rules, to see other positions than the default one
  if (distance !== undefined)
    await inSidebar(t, (view, [anchor, distance]) => {
      view.document.querySelector(anchor).setAttribute('style', `position: fixed; inset-inline-start: ${distance}px; width: 20px;`);
    }, [anchor, distance]);
  await inSidebar(t, (view, [anchor]) => {
    view.document.querySelector(anchor).dispatchEvent(new view.MouseEvent('mousedown', { bubbles: true, button: 0 }));
  }, [anchor]);
  await t.sleep(1000);
  const [button, menu] = await logicalRects(t, rtl, [anchor, '#newtab-action-selector.open']);
  assert(menu, 'the menu must be opened');
  const hasRoom = menu.width - button.start >= menu.end - menu.start;
  assert(menu.start >= 0 && menu.end <= menu.width, `inside of the sidebar: ${JSON.stringify(menu)}`);
  assert(isNear(hasRoom ? menu.start : menu.end, hasRoom ? button.start : button.end),
         `aligned with the button: ${JSON.stringify({ button, menu })}`);
}
testMenuFromButton.params = inBothDirections({
  'at the default position': {},
  'in the middle':           { distance: 400 },
});

// ===== dialogs =====

// Buttons are laid out in the reversed order on Linux and macOS. Both layouts are
// tested on all platforms.
export async function testArrowKeysOnDialogButtons(t, { key, layout, rtl }) {
  // buttons are laid out in a row only with enough width
  await openPopupSidebar(t, { width: 900 });
  await t.assertDirection(rtl);
  await t.command('sendMessage', {
    message: {
      type:     t.k.kCOMMAND_SHOW_DIALOG,
      windowId: t.windowId,
      // buttons of this type are laid out in a row
      params:   { type: 'common-dialog', content: 'test', buttons: ['first', 'second', 'third'] },
    },
    wait: false,
  });
  await t.sleep(1000);
  const center = () => inSidebar(t, view => {
    const { left, right } = view.document.activeElement.getBoundingClientRect();
    return { text: view.document.activeElement.textContent, x: (left + right) / 2 };
  });
  await inSidebar(t, (view, layout) => {
    const buttons = view.document.querySelector('.rich-confirm-buttons');
    buttons.classList.remove('windows', 'mac', 'linux');
    buttons.classList.add(layout);
    buttons.querySelector('button:nth-of-type(2)').focus();
  }, layout);
  const before = await center();
  assert.strictEqual(before.text, 'second');
  await press(t, key);
  const after = await center();
  assert(key == 'ArrowRight' ? after.x > before.x : after.x < before.x, `focus must move by ${key}: ${before.text} => ${after.text}`);
}
testArrowKeysOnDialogButtons.params = inBothDirections({
  'ArrowLeft':                       { key: 'ArrowLeft', layout: 'windows' },
  'ArrowRight':                      { key: 'ArrowRight', layout: 'windows' },
  'ArrowLeft, in reversed buttons':  { key: 'ArrowLeft', layout: 'linux' },
  'ArrowRight, in reversed buttons': { key: 'ArrowRight', layout: 'linux' },
});

// The arrow key toward the indent expands a folder, and the other one collapses
// it.
export async function testArrowKeysOnFolderTree(t, { rtl }) {
  await t.device.grantPermissions(['bookmarks']);
  let folder;
  try {
    await t.configure({ showDialogInSidebar: true });
    folder = await t.api('bookmarks.create', { parentId: 'toolbar_____', title: 'parent folder' });
    await t.api('bookmarks.create', { parentId: folder.id, title: 'child folder' });
    await t.openTabs('A', { verify: false });
    await openPopupSidebar(t, { width: 600, height: 600 });
    await t.assertDirection(rtl);
    await t.command('sendMessage', {
      message:      { type: t.k.kCONTEXT_MENU_CLICK, info: { menuItemId: 'context_bookmarkTab' } },
      sanitizedTab: t.id('A'),
      wait:         false,
    });
    const item = `.parentIdChooserFull li[data-id="toolbar_____"]`;
    const dom = selector => inSidebar(t, (view, [selector]) => !!view.document.querySelector(selector), [selector]);
    assert(await t.waitFor(() => dom('.showAllFolders'), found => found, 5000), 'the dialog must be opened');
    await t.sleep(1000);
    await inSidebar(t, view => view.document.querySelector('.showAllFolders').click());
    await t.sleep(500);
    // focuses the folder of the toolbar
    await inSidebar(t, (view, [item]) => {
      const label = view.document.querySelector(`${item} > label`);
      label.dispatchEvent(new view.MouseEvent('mousedown', { bubbles: true, button: 0 }));
      label.click();
      view.document.querySelector('.parentIdChooserFullTreeContainer').focus();
    }, [item]);
    const isExpanded = () => dom(`${item}.expanded`);
    if (await isExpanded())
      await press(t, startKey(rtl));
    assert.strictEqual(await isExpanded(), false, 'collapsed');

    await press(t, endKey(rtl));
    assert.strictEqual(await t.waitFor(isExpanded, expanded => expanded), true, `expanded by ${endKey(rtl)}`);
    await t.sleep(500);
    const [parent, child] = await logicalRects(t, rtl, [`${item} > label .label-text`, `${item} li > label .label-text`]);
    assert(child.start > parent.start, 'children are indented toward the end side');

    await press(t, startKey(rtl));
    await t.sleep(500);
    assert.strictEqual(await isExpanded(), false, `collapsed by ${startKey(rtl)}`);
  }
  finally {
    if (folder)
      await t.api('bookmarks.removeTree', folder.id).catch(() => {});
    await t.device.revokePermissions(['bookmarks']);
  }
}
testArrowKeysOnFolderTree.params = inBothDirections({ 'the toolbar folder': {} });

// ===== panels =====

const ALL_URLS = ['<all_urls>'];

export async function testPanelInSidebar(t, { side, rtl }) {
  await t.configure({
    tabPreviewTooltip:                 true,
    showCollapsedDescendantsByTooltip: true,
    tabPreviewTooltipRenderIn:         t.k.kIN_CONTENT_PANEL_RENDER_IN_SIDEBAR,
    tabPreviewTooltipDelayMsec:        0,
  });
  await t.openTabs(`
    A
      B
  `);
  await t.collapse('A');
  await t.device.grantPermissions([], ALL_URLS);
  try {
    await withActualSidebar(t, side, async () => {
      await t.command('sidebarDom', { windowId: t.windowId, selector: substance(t, 'A'), events: [{ type: 'mouseenter', init: { bubbles: false } }] });
      const panel = await t.waitFor(
        () => t.command('sidebarDom', { windowId: t.windowId, selector: '.in-content-panel-root.tab-preview-panel .in-content-panel.open' }),
        panel => !!panel,
        5000
      );
      assert(panel, 'the panel must be shown');
      assert.strictEqual(panel.attributes['data-align'], side, 'the panel is at the side of the sidebar');
      assert.strictEqual(panel.classes.includes('rtl'), rtl, 'the direction of the panel');
    });
  }
  finally {
    await t.device.revokePermissions([], ALL_URLS);
  }
}
testPanelInSidebar.params = inBothDirections({
  'sidebar at the left':  { side: 'left' },
  'sidebar at the right': { side: 'right' },
});

// A panel rendered in a web page is shown in the split view tab next to the
// sidebar. The main one of a split view is at the start side of the window. The
// interface of Firefox itself is not mirrored here, so in RTL this checks the
// decision for a mirrored one, not the actual position of the tabs.
export async function testPanelInSplitView(t, { side, rtl }) {
  const server = http.createServer((request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html' });
    response.end(`<!DOCTYPE html><title>${request.url.slice(1)}</title>`);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  await t.configure({ tabPreviewTooltip: true, tabPreviewTooltipDelayMsec: 0 });
  await t.device.grantPermissions([], ALL_URLS);
  try {
    await t.openTabs(`
      M
      S
      A
    `, { urls: { M: `${origin}/main`, S: `${origin}/sub`, A: `${origin}/other` }, verify: false });
    await t.sleep(2000);
    await t.activate('M');
    await t.split('M', 'S');
    await withActualSidebar(t, side, async () => {
      await t.command('sidebarDom', { windowId: t.windowId, selector: substance(t, 'A'), events: [{ type: 'mouseenter', init: { bubbles: false } }] });
      const hasPanel = path => t.device.runInPage(`${origin}/${path}`, view => !!view.document.querySelector('[class*="tab-preview"], [id*="tab-preview"]') || view.document.documentElement.childElementCount > 2);
      const found = async () => [await hasPanel('main'), await hasPanel('sub')];
      const result = await t.waitFor(found, result => result.includes(true), 5000);
      const nearSidebar = side == sideOfPosition('regular', rtl) ? 'main' : 'sub';
      assert.deepStrictEqual(result, [nearSidebar == 'main', nearSidebar == 'sub']);
    });
  }
  finally {
    await t.device.revokePermissions([], ALL_URLS);
    server.close();
  }
}
testPanelInSplitView.params = inBothDirections({
  'sidebar at the left':  { side: 'left' },
  'sidebar at the right': { side: 'right' },
});

// ===== pages =====

const openPage = async (t, path) => {
  await t.open('page', { url: `${t.origin}${path}`, active: true });
  await t.sleep(2000);
  return (operation, params) => t.device.runInPage(path, operation, params);
};

export async function testPageDirection(t, { path, rtl }) {
  const run = await openPage(t, path);
  const direction = await run(view => view.getComputedStyle(view.document.documentElement).direction);
  assert.strictEqual(direction, rtl ? 'rtl' : 'ltr');
}
testPageDirection.params = inBothDirections({
  'options':           { path: '/options/options.html' },
  'startup':           { path: '/resources/startup.html' },
  'manage containers': { path: '/resources/manage-containers.html' },
  'group tab':         { path: '/resources/group-tab.html' },
});

// Wheel down on the horizontal tree of a group tab reveals the end of it.
export async function testWheelOnGroupTab(t) {
  // enough tabs to be laid out in columns over the width of the page
  const names = Array.from({ length: 40 }, (_value, i) => `T${i}`);
  await t.openTabs(['Z', ...names.map(name => `  ${name}`)].join('\n'),
                   { urls: { Z: `${t.k.kSHORTHAND_URIS.group}?title=Z` } });
  // a small window, to overflow the tree
  await t.api('windows.update', t.windowId, { width: 500, height: 400 });
  await t.activate('Z');
  // the tree is rendered when the page is loaded
  await t.api('tabs.reload', t.id('Z'));
  await t.sleep(3000);
  const scroll = deltaY => t.device.runInPage('/resources/group-tab.html', (view, [deltaY]) => {
    const tabs = view.document.querySelector('#tabs');
    const items = tabs.querySelectorAll('a, span.link');
    const read = () => {
      const box = tabs.getBoundingClientRect();
      const last = items[items.length - 1].getBoundingClientRect();
      return {
        overflow:  tabs.scrollWidth > tabs.clientWidth,
        // the distance from the last item to the edge of the box
        remaining: view.getComputedStyle(tabs).direction == 'rtl' ? box.left - last.left : last.right - box.right,
      };
    };
    const before = read();
    tabs.dispatchEvent(new view.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY }));
    return new view.Promise(resolve => view.setTimeout(() => resolve({ before, after: read() }), 1500));
  }, [deltaY]);
  const { before, after } = await scroll(200);
  assert(before.overflow, 'the tree must be wider than the page');
  assert(after.remaining < before.remaining - 100, `the end must come closer: ${before.remaining} => ${after.remaining}`);
}
testWheelOnGroupTab.params = inBothDirections({ 'down': {} });

// The preview image is shown above the dropdown list, aligned with its start
// edge.
export async function testPreviewImageOnOptions(t, { rtl }) {
  const run = await openPage(t, '/options/options.html');
  const { select, image } = await run(view => {
    for (const collapsed of view.document.querySelectorAll('.collapsed')) {
      collapsed.classList.remove('collapsed');
    }
    const preview = view.document.querySelector('#autoAttachOnOpenedWithOwner ~ .preview-image');
    const container = preview.parentNode;
    const select = container.querySelector('select');
    select.scrollIntoView({ block: 'center' });
    container.dispatchEvent(new view.MouseEvent('mouseover', { bubbles: true }));
    const rectOf = element => {
      const { left, right } = element.getBoundingClientRect();
      return { left, right };
    };
    return { select: rectOf(select), image: rectOf(preview) };
  });
  assert(select.right > select.left, 'the dropdown list must be shown');
  const side = rtl ? 'right' : 'left';
  // there are some pixels of paddings around them
  assert(Math.abs(image[side] - select[side]) <= 10, `the ${side} edge: ${JSON.stringify({ select, image })}`);
}
testPreviewImageOnOptions.params = inBothDirections({ 'the first one': {} });

// Images of a theme for the side of the window where the sidebar is must be used.
const THEME = {
  colors:     { frame: '#000000', tab_background_text: '#ffffff' },
  images:     { additional_backgrounds: ['data:image/png;base64,leftimage', 'data:image/png;base64,rightimage'] },
  properties: {
    additional_backgrounds_alignment: ['left top', 'right top'],
    additional_backgrounds_tiling:    ['no-repeat', 'no-repeat'],
  },
};
const imageSides = declarations => {
  const used = declarations.match(/--browser-bg-images:.*/)?.[0] || '';
  return ['left', 'right'].filter(name => used.includes(`${name}image`));
};

export async function testThemeImagesForSide(t, { position, rtl }) {
  await t.configure({ sidebarPosition: positionConfig(t, position) });
  const declarations = await t.command('callModule', {
    module: '/common/browser-theme.js',
    name:   'generateThemeDeclarations',
    args:   [THEME],
  });
  const side = sideOfPosition(position, rtl);
  assert.deepStrictEqual(
    imageSides(declarations),
    [side],
    `images for the sidebar at the ${side}`
  );
}
testThemeImagesForSide.params = inBothDirections({
  'regular':  { position: 'regular' },
  'inverted': { position: 'inverted' },
});

// With "auto", the side is the one where the sidebar actually is. The images
// must be updated also on changes of the position.
export async function testThemeImagesOfActualSidebar(t, { side, rtl }) {
  await t.configure({ sidebarPosition: positionConfig(t, 'auto'), sidebarPositionInvertedNotificationShown: true });
  await withActualSidebar(t, side, async () => {
    const images = expected => t.waitFor(
      async () => imageSides((await t.command('sidebarDom', { windowId: t.windowId, selector: '#browser-theme-definition' })).text),
      sides => sides.join() == expected,
      5000
    );
    try {
      await t.api('theme.update', THEME);
      assert.deepStrictEqual(await images(side), [side], 'on the sidebar');

      // group tabs get declarations from the background page
      await t.open('Z', { url: `${t.k.kSHORTHAND_URIS.group}?title=Z`, active: true });
      await t.sleep(3000);
      const onGroupTab = await t.device.runInPage('/resources/group-tab.html', view =>
        Array.from(view.document.querySelectorAll('style'), style => style.textContent).join('\n'));
      assert.deepStrictEqual(imageSides(onGroupTab), [side], 'on the group tab');

      // an explicit position for the other side
      const otherSide = oppositeSide(side);
      const position = otherSide == sideOfPosition('regular', rtl) ? 'regular' : 'inverted';
      await t.configure({ sidebarPosition: positionConfig(t, position) });
      assert.deepStrictEqual(await images(otherSide), [otherSide], 'after the position is changed');
    }
    finally {
      await t.api('theme.reset');
    }
  });
}
testThemeImagesOfActualSidebar.params = inBothDirections({
  'sidebar at the left':  { side: 'left' },
  'sidebar at the right': { side: 'right' },
});


// The side is already known on startup of the sidebar.
export async function testThemeImagesOnStartup(t, { side }) {
  await t.configure({ sidebarPosition: positionConfig(t, 'auto'), sidebarPositionInvertedNotificationShown: true });
  try {
    await t.api('theme.update', THEME);
    await withActualSidebar(t, side, async () => {
      assert.deepStrictEqual(
        await t.waitFor(
          async () => imageSides((await t.command('sidebarDom', { windowId: t.windowId, selector: '#browser-theme-definition' })).text),
          sides => sides.join() == side,
          5000
        ),
        [side]
      );
    });
  }
  finally {
    await t.api('theme.reset');
  }
}
testThemeImagesOnStartup.params = testThemeImagesOfActualSidebar.params;
