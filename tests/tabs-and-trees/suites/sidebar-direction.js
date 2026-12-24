/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of things depending on left and right, in left-to-right and
// right-to-left languages, with the sidebar at either side of the window.
//
// Items of "params" with "rtl" run on Firefox for a right-to-left language. The
// regular position of the sidebar is the start side of the window: left there
// is right in left-to-right languages.
import assert from 'assert';
import {
  inBothDirections,
  oppositeSide,
  sideOfPosition,
  positionConfig,
  openPopupSidebar,
  inSidebar,
  withActualSidebar,
  pressArrowShortcut,
} from '../direction.js';

const substance = (t, name) => `#tab-${t.id(name)} tab-item-substance`;

export const windowParams = { width: 800, height: 600 };

const rootClasses = async t => (await t.command('sidebarDom', { windowId: t.windowId, selector: ':root' })).classes;

const assertPositionClasses = async (t, rtl, inverted) => {
  const expected = inverted ? ['inverted', 'right'] : ['regular', 'left'];
  const classes = await t.waitFor(() => rootClasses(t), classes => expected.every(name => classes.includes(name)));
  assert.deepStrictEqual(
    classes.filter(name => /^(regular|inverted|left|right|rtl)$/.test(name)).sort(),
    [...expected, ...(rtl ? ['rtl'] : [])].sort()
  );
};

// ===== position of the sidebar =====

export async function testSidebarPositionClasses(t, { position, side, rtl }) {
  await t.configure({ sidebarPosition: positionConfig(t, position), sidebarPositionInvertedNotificationShown: true });
  await withActualSidebar(t, side, async () => {
    const inverted = position == 'auto' ?
      side != sideOfPosition('regular', rtl) :
      position == 'inverted';
    await assertPositionClasses(t, rtl, inverted);
  });
}
testSidebarPositionClasses.params = inBothDirections(Object.fromEntries(['auto', 'regular', 'inverted'].flatMap(position =>
  ['left', 'right'].map(side => [`${position}, at the ${side}`, { position, side }]))));

// The position is confirmed only if the sidebar is at the unexpected side.
export async function testSidebarPositionConfirmation(t, { side, rtl }) {
  await t.configure({ sidebarPosition: positionConfig(t, 'auto'), sidebarPositionInvertedNotificationShown: false });
  await withActualSidebar(t, side, async () => {
    const dialog = () => t.command('sidebarDom', { windowId: t.windowId, selector: '.rich-confirm' });
    if (side == sideOfPosition('regular', rtl)) {
      await t.sleep(1000);
      assert.strictEqual(await dialog(), null);
      await assertPositionClasses(t, rtl, false);
      return;
    }
    assert(await t.waitFor(dialog, found => !!found, 5000), 'the confirmation must be shown');
    await t.sleep(500);
    // the second button: "keep the regular appearance"
    await t.command('sidebarDom', { windowId: t.windowId, selector: '.rich-confirm-buttons button:nth-of-type(2)', events: [{ type: 'click' }] });
    const position = await t.waitFor(() => t.command('getConfig', { key: 'sidebarPosition' }), value => value == positionConfig(t, 'regular'), 5000);
    assert.strictEqual(position, positionConfig(t, 'regular'));
    await assertPositionClasses(t, rtl, false);
  });
}
testSidebarPositionConfirmation.params = inBothDirections({
  'at the left':  { side: 'left' },
  'at the right': { side: 'right' },
});
for (const name of ['at the right', 'at the left, in RTL']) {
  testSidebarPositionConfirmation.params[name].todo = 'the sidebar gets classes of both positions, after "regular" is chosen (sidebar/sidebar.js)';
}

// ===== layout =====

// Opens a sidebar page in another window with a tree "A > B".
async function openTree(t, { position, rtl }) {
  await t.configure({ sidebarPosition: positionConfig(t, position) });
  await t.openTabs(`
    A
      B
  `);
  await openPopupSidebar(t);
  await t.assertDirection(rtl);
  await t.sleep(500);
}

// The direction of the indent of a child tab.
const measureIndentSide = t => inSidebar(t, (view, [ids]) => {
  const [parent, child] = ids.map(id => view.document.querySelector(`#tab-${id} tab-item-substance`).getBoundingClientRect());
  return child.left > parent.left + 1 ? 'right' : child.right < parent.right - 1 ? 'left' : null;
}, [t.idsOf(['A', 'B'])]);

// Children are indented toward the content area, and the scrollbar and twisties
// are at the other side.
export async function testTreeLayout(t, { position, rtl }) {
  await openTree(t, { position, rtl });
  const contentSide = oppositeSide(sideOfPosition(position, rtl));
  assert.strictEqual(await measureIndentSide(t), contentSide, 'indent');

  const layout = async () => inSidebar(t, (view, [id]) => {
    const { document } = view;
    const substance = document.querySelector(`#tab-${id} tab-item-substance`);
    const box = substance.getBoundingClientRect();
    const twisty = substance.querySelector('tab-twisty').getBoundingClientRect();
    // the pseudo element is a down arrow, rotated while the tree is collapsed
    const transform = view.getComputedStyle(substance.querySelector('tab-twisty'), '::before').transform;
    const [, , c] = (transform.match(/matrix\((.+)\)/)?.[1] || '1, 0, 0').split(',').map(Number);
    return {
      twisty:    (twisty.left + twisty.right) < (box.left + box.right) ? 'left' : 'right',
      // the vertical scrollbar of a box is at the left side if it is "rtl"
      scrollbar: view.getComputedStyle(document.querySelector('#normal-tabs-container')).direction == 'rtl' ? 'left' : 'right',
      // the direction of the tip of the arrow
      arrow:     Math.abs(c) < 0.5 ? 'down' : c < 0 ? 'left' : 'right',
    };
  }, [t.id('A')]);
  const expanded = await layout();
  await t.collapse('A');
  await t.sleep(1000);
  const collapsed = await layout();

  assert.strictEqual(expanded.twisty, oppositeSide(contentSide), 'side of the twisty');
  assert.strictEqual(expanded.scrollbar, oppositeSide(contentSide), 'side of the scrollbar');
  assert.strictEqual(expanded.arrow, 'down', 'arrow of an expanded tree');
  assert.strictEqual(collapsed.arrow, contentSide, 'arrow of a collapsed tree');
}
testTreeLayout.params = inBothDirections({
  'regular':  { position: 'regular' },
  'inverted': { position: 'inverted' },
});

// Custom styles with physical properties must be applied to the same sides.
export async function testTabMarginsOfCustomStyles(t, { rtl }) {
  await openTree(t, { position: 'regular', rtl });
  const margins = await inSidebar(t, view => {
    const { documentElement } = view.document;
    const tab = view.document.querySelector('#normal-tabs-container tab-item');
    const read = () => {
      const style = view.getComputedStyle(tab);
      return ['--tab-margin-inline-start', '--tab-margin-inline-end'].map(name => style.getPropertyValue(name).trim());
    };
    documentElement.style.setProperty('--tab-margin-left', '7px');
    documentElement.style.setProperty('--tab-margin-right', '13px');
    return read();
  });
  // "inline-start" is the right side in right-to-left languages
  assert.deepStrictEqual(margins, rtl ? ['13px', '7px'] : ['7px', '13px']);
}
testTabMarginsOfCustomStyles.params = inBothDirections({ 'physical margins': {} });

// Extra contents of other addons are placed with offsets from the start and end
// sides of tabs.
export async function testOffsetsOfTabElements(t, { position, rtl }) {
  // The position is changed after the sidebar is initialized.
  await openTree(t, { position: 'regular', rtl });
  await t.configure({ sidebarPosition: positionConfig(t, position) });
  await assertPositionClasses(t, rtl, position == 'inverted');
  await t.sleep(500);
  const { offsets, rects } = await inSidebar(t, view => {
    const { document } = view;
    const tab = document.querySelector('#dummy-tab');
    const style = view.getComputedStyle(document.documentElement);
    const rectOf = selector => {
      const { left, right } = tab.querySelector(selector).getBoundingClientRect();
      return { left, right };
    };
    const offsets = {};
    for (const name of ['favicon', 'label', 'closebox']) {
      offsets[name] = ['start', 'end'].map(side => parseFloat(style.getPropertyValue(`--tab-${name}-${side}-offset`)));
    }
    return {
      offsets,
      rects: {
        substance: rectOf('tab-item-substance'),
        favicon:   rectOf('tab-favicon'),
        label:     rectOf('tab-label'),
        closebox:  rectOf('tab-closebox'),
      },
    };
  });
  const { substance, ...elements } = rects;
  for (const [name, rect] of Object.entries(elements)) {
    const expected = rtl ?
      [substance.right - rect.right, rect.left - substance.left] :
      [rect.left - substance.left, substance.right - rect.right];
    expected.forEach((value, i) => assert(
      Math.abs(offsets[name][i] - value) < 1,
      `${name}: ${JSON.stringify(offsets[name])}, expected: ${JSON.stringify(expected)}`
    ));
  }
}
testOffsetsOfTabElements.params = inBothDirections({
  'regular':  { position: 'regular' },
  'inverted': { position: 'inverted' },
});
for (const name of ['inverted', 'inverted, in RTL']) {
  testOffsetsOfTabElements.params[name].todo = 'offsets are not updated when the position is changed (sidebar/sidebar.js)';
}

// The scrollbar hidden automatically appears while the pointer is near it.
export async function testPointerOnScrollbarArea(t, { position, rtl }) {
  await openTree(t, { position, rtl });
  // like overlay scrollbars, with which the pointer is watched
  await inSidebar(t, view => view.document.querySelector('#tabbar').classList.add('scrollbar-autohide'));
  await t.configure({ shiftTabsForScrollbarOnlyOnHover: true });
  await t.sleep(500);
  const move = side => inSidebar(t, (view, [side]) => {
    const tabbar = view.document.querySelector('#tabbar');
    const rect = tabbar.getBoundingClientRect();
    view.document.querySelector('#normal-tabs-container tab-item-substance').dispatchEvent(new view.MouseEvent('mousemove', {
      bubbles: true,
      clientX: side == 'left' ? rect.left + 2 : rect.right - 2,
      clientY: rect.top + 10,
    }));
    return view.document.documentElement.classList.contains('on-scrollbar-area');
  }, [side]);
  // the same side as the sidebar, farside from the content area
  const scrollbar = sideOfPosition(position, rtl);
  assert.strictEqual(await move(scrollbar), true, 'near the scrollbar');
  assert.strictEqual(await move(oppositeSide(scrollbar)), false, 'far from the scrollbar');
}
testPointerOnScrollbarArea.params = inBothDirections({
  'regular':  { position: 'regular' },
  'inverted': { position: 'inverted' },
});
for (const name of ['regular, in RTL', 'inverted, in RTL']) {
  testPointerOnScrollbarArea.params[name].todo = 'the side of the scrollbar area is decided without the direction of the UI (sidebar/mouse-event-listener.js)';
}

// ===== the indent space =====

// A click and a drop on the indent space of a tab are ones on the tab.
export async function testIndentSpace(t, { operation, rtl }) {
  // otherwise the drop on the head of a tab creates a tab group
  await t.configure({ autoCollapseExpandSubtreeOnAttach: false, tabGroupsEnabled: false });
  await openTree(t, { position: 'regular', rtl });
  await t.open('C', { url: 'about:blank?C', active: true });
  await t.sleep(1000);
  const { x, side } = await inSidebar(t, (view, [id]) => {
    const item = view.document.querySelector(`#tab-${id}`);
    const box = item.getBoundingClientRect();
    const substance = item.querySelector('tab-item-substance').getBoundingClientRect();
    return substance.left - box.left > box.right - substance.right ?
      { x: (box.left + substance.left) / 2 - box.left, side: 'left' } :
      { x: (substance.right + box.right) / 2 - box.left, side: 'right' };
  }, [t.id('B')]);
  assert.strictEqual(side, rtl ? 'right' : 'left', 'the indent space is at the start side');

  if (operation == 'click') {
    await inSidebar(t, (view, [id, x]) => {
      const box = view.document.querySelector(`#tab-${id}`).getBoundingClientRect();
      const clientX = box.left + x;
      const clientY = box.top + (box.height / 2);
      const target = view.document.elementFromPoint(clientX, clientY);
      const init = { bubbles: true, cancelable: true, composed: true, view, detail: 1, button: 0, clientX, clientY };
      target.dispatchEvent(new view.MouseEvent('mousedown', init));
      return new view.Promise(resolve => view.setTimeout(() => {
        target.dispatchEvent(new view.MouseEvent('mouseup', init));
        target.dispatchEvent(new view.MouseEvent('click', init));
        resolve(null);
      }, 50));
    }, [t.id('B'), x]);
    await t.sleep(500);
    await t.settle();
    await t.assertActive('B');
  }
  else {
    const width = await inSidebar(t, (view, [id]) => view.document.querySelector(`#tab-${id}`).getBoundingClientRect().width, [t.id('B')]);
    await t.command('sidebarDragAndDrop', {
      windowId: t.windowId,
      from:     `#tab-${t.id('C')} tab-item-substance`,
      to:       `#tab-${t.id('B')}`,
      atX:      x / width,
    });
    await t.sleep(500);
    await t.settle();
    await t.assertTree(`
      A
        B
          C
    `);
  }
}
testIndentSpace.params = inBothDirections({
  'click': { operation: 'click' },
  'drop':  { operation: 'drop' },
});

// ===== dropping on the head of a tab =====

// A tab dropped on the head of a tab, its part at the window edge side, creates
// a tab group with it. Dropped on another part, it becomes a child of the tab.
export async function testDropOnHeadOfTab(t, { side, part }) {
  await t.configure({
    sidebarPosition:                          positionConfig(t, 'auto'),
    sidebarPositionInvertedNotificationShown: true,
    autoCollapseExpandSubtreeOnAttach:        false,
  });
  await t.openTabs(`
    A
    B
  `);
  await withActualSidebar(t, side, async () => {
    const atX = (part == 'head') == (side == 'left') ? 0.02 : 0.98;
    await t.command('sidebarDragAndDrop', { windowId: t.windowId, from: substance(t, 'B'), to: substance(t, 'A'), atX });
    await t.sleep(1000);
    await t.settle();
    const tabs = await t.tabs();
    const [a, b] = ['A', 'B'].map(name => tabs.find(tab => tab.id == t.id(name)));
    if (part == 'head') {
      assert.notStrictEqual(a.groupId, -1, 'a group must be created');
      assert.strictEqual(a.groupId, b.groupId);
    }
    else {
      assert.strictEqual(a.groupId, -1, 'no group must be created');
      assert.strictEqual(b.parentId, a.id);
    }
  });
}
testDropOnHeadOfTab.params = inBothDirections(Object.fromEntries(['left', 'right'].flatMap(side =>
  ['head', 'tail'].map(part => [`the ${part}, at the ${side}`, { side, part }]))));

// ===== arrow keys =====

// The arrow keys on pinned tabs move the focus to the next one at that side,
// and wrap around in each row.
export async function testArrowKeysOnPinnedTabs(t, { from, key, rtl, expected }) {
  await t.configure({ faviconizePinnedTabs: true, maxFaviconizedPinnedTabsInOneRow: 3 });
  const names = Array.from({ length: 8 }, (_value, i) => `P${i}`);
  await t.openTabs([...names.map(name => `${name} pinned`), 'A'].join('\n'), { verify: false });
  await withActualSidebar(t, sideOfPosition('regular', rtl), async () => {
    await t.activate(from);
    await t.sleep(500);
    await pressArrowShortcut(t, key);
    await t.assertActive(expected);
  });
}
// Rows are "P0 P1 P2", "P3 P4 P5" and "P6 P7", laid out from the start side.
testArrowKeysOnPinnedTabs.params = Object.fromEntries([
  ['P0', 'next', 'P1'],
  ['P1', 'previous', 'P0'],
  ['P2', 'next', 'P0'],
  ['P3', 'previous', 'P5'],
  ['P6', 'next', 'P7'],
  ['P7', 'next', 'P6'],
  ['P6', 'previous', 'P7'],
].flatMap(([from, to, expected]) => [false, true].map(rtl => {
  const key = (to == 'next') != rtl ? 'right' : 'left';
  return [`${key} on ${from}${rtl ? ', in RTL' : ''}`, { from, key, rtl, expected }];
})));

// The arrow key toward the indent expands a tree and focuses its first child,
// and the other one collapses it and focuses the parent.
export async function testArrowKeysOnTree(t, { position, rtl }) {
  await t.configure({
    sidebarPosition:                   positionConfig(t, position),
    autoCollapseExpandSubtreeOnSelect: false,
  });
  await t.openTabs(`
    A
      B
        C
  `);
  const side = sideOfPosition(position, rtl);
  await withActualSidebar(t, side, async () => {
    await t.activate('A');
    await t.sleep(500);
    const center = async name => (await t.command('sidebarDom', { windowId: t.windowId, selector: substance(t, name) })).center.x;
    const deeper = await center('B') > await center('A') ? 'right' : 'left';
    assert.strictEqual(deeper, oppositeSide(side), 'the direction of the indent');
    const shallower = oppositeSide(deeper);

    const collapsed = async name => (await t.tab(name)).states.split(' ').includes('subtree-collapsed');
    const press = async (direction, active, isCollapsed) => {
      await pressArrowShortcut(t, direction);
      await t.assertActive(active, `active tab after ${direction}`);
      assert.strictEqual(await collapsed('A'), isCollapsed, `collapsed state of A after ${direction}`);
    };
    await press(shallower, 'A', true);
    await press(deeper, 'A', false);
    await press(deeper, 'B', false);
    await press(shallower, 'B', false);
    assert(await collapsed('B'), 'B must be collapsed');
    await press(shallower, 'A', false);
  });
}
testArrowKeysOnTree.params = inBothDirections({
  'regular':  { position: 'regular' },
  'inverted': { position: 'inverted' },
});
for (const name of ['regular, in RTL', 'inverted, in RTL']) {
  testArrowKeysOnTree.params[name].todo = 'arrow keys are not inverted in right-to-left languages (background/handle-misc.js)';
}
