/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of the API for other addons to follow dragging on tabs:
// https://github.com/piroor/treestyletab/wiki/API-for-other-addons
// The sidebar receives mouse events while the button is pressed, even outside of
// it. Dragging is started by an addon with "start-custom-drag", typically after a
// long press on a tab (like Multiple Tab Handler does).
import assert from 'assert';

const TABS = `
  A
  B
  C
  D
`;

const LISTENING_TYPES = [
  'tab-dragstart',
  'tab-dragenter',
  'tab-dragexit',
  'tab-dragend',
  'tab-mousedown',
  'tab-mouseup',
  'tab-mouseover',
  'tab-mousemove',
  'tab-mouseout',
];

// longer than "longPressDuration" of TST
const LONG_PRESS = 1000;

const closebox = (t, name) => `#tab-${t.id(name)} tab-closebox`;

async function setUp(t, tabs = TABS, types = LISTENING_TYPES) {
  await t.openTabs(tabs);
  await t.activate('A');
  await t.listen(types);
}

// names of tabs of notifications, without continuous repetitions
const namesOf = (t, messages) => messages
  .map(message => message.tab ? t.nameOf(message.tab.id) : null)
  .filter((name, i, names) => i == 0 || name != names[i - 1]);

// Drags through points, starting a custom drag after a long press.
async function longPressAndDrag(t, points, { whileDragging } = {}) {
  await t.assertOperable(...points);
  const [first, ...rest] = points;
  await t.moveTo(first);
  await t.sleep(300);
  await t.press('left');
  await t.sleep(LONG_PRESS);
  await t.request({ type: 'start-custom-drag', windowId: t.windowId });
  await t.sleep(100);
  let last = first;
  for (const point of rest) {
    await t.glide(last, point);
    last = point;
  }
  await whileDragging?.();
  await t.release('left');
  await t.sleep(1000);
  await t.settle();
}

export async function testDragOnTabs(t) {
  await setUp(t);
  const [a, b, c] = [await t.tabPoint('A'), await t.tabPoint('B'), await t.tabPoint('C')];
  await t.clearNotifications();
  await longPressAndDrag(t, [a, b, c]);

  const all = await t.notifications();
  const of = type => all.filter(message => message.type == type);

  const [start, ...otherStarts] = of('tab-dragstart');
  assert(start, 'dragging must be started');
  assert.deepStrictEqual(otherStarts, []);
  assert.strictEqual(start.tab.id, t.id('A'));
  assert.strictEqual(start.windowId, t.windowId);
  assert.strictEqual(start.startOnClosebox, false);

  const entered = namesOf(t, of('tab-dragenter'));
  assert.deepStrictEqual(entered.filter(name => name != 'A'), ['B', 'C'], `entered: ${entered}`);
  const exited = namesOf(t, of('tab-dragexit'));
  assert(exited.includes('A') && exited.includes('B') && !exited.includes('C'), `exited: ${exited}`);

  const [end, ...otherEnds] = of('tab-dragend');
  assert(end, 'dragging must be ended');
  assert.deepStrictEqual(otherEnds, []);
  assert.strictEqual(end.tab?.id, t.id('C'), 'the tab under the pointer');

  assert.strictEqual(of('tab-mouseup')[0]?.tab?.id, t.id('C'));
  // pointer events are notified also while dragging
  for (const type of ['tab-mouseover', 'tab-mousemove', 'tab-mouseout']) {
    const dragging = of(type).filter(message => message.dragging);
    const names = namesOf(t, dragging);
    assert(names.includes('B'), `${type}: ${names}`);
  }

  // operations of tabs are not performed
  await t.assertTree(TABS);
  await t.assertActive('A');
}

export async function testDragOnCloseboxes(t) {
  await setUp(t);
  // close boxes are shown on hovering
  await t.assertOperable(await t.tabPoint('B'));
  await t.moveTo(await t.tabPoint('B'));
  await t.sleep(500);
  const [x] = await t.pointOf(closebox(t, 'B'));
  const points = [];
  for (const name of ['B', 'C', 'D']) {
    points.push([x, (await t.tabPoint(name))[1]]);
  }
  await t.clearNotifications();
  // the middle of tabs is passed through at last, which is not notified
  await longPressAndDrag(t, [...points, await t.tabPoint('A')]);

  const all = await t.notifications();
  const of = type => all.filter(message => message.type == type);
  assert.strictEqual(of('tab-dragstart')[0]?.tab.id, t.id('B'));
  assert.strictEqual(of('tab-dragstart')[0]?.startOnClosebox, true);
  const entered = namesOf(t, of('tab-dragenter'));
  assert.deepStrictEqual(entered.filter(name => name != 'B'), ['C', 'D'], `entered: ${entered}`);
  assert.strictEqual(of('tab-dragend').length, 1);

  await t.assertTree(TABS);
}

export async function testReleaseOutsideOfSidebar(t) {
  await setUp(t);
  const a = await t.tabPoint('A');
  const b = await t.tabPoint('B');
  const outside = [b[0] + await t.pixels(500), b[1]];
  await t.clearNotifications();
  await longPressAndDrag(t, [a, b, outside]);

  const all = await t.notifications();
  const ends = all.filter(message => message.type == 'tab-dragend');
  assert.strictEqual(ends.length, 1, 'dragging must be ended');
  assert(!ends[0].tab, 'there is no tab under the pointer');
  await t.assertTree(TABS);

  // events are not captured anymore
  await t.clearNotifications();
  await t.glide(outside, await t.tabPoint('C'));
  const over = (await t.notifications()).filter(message => message.type == 'tab-mouseover');
  assert(over.length > 0 && over.every(message => !message.dragging), JSON.stringify(over.map(message => message.dragging)));
}

// Dragging ends also when the pointer is released on the sub panel, which is a
// frame of another addon.
export async function testReleaseOnSubPanel(t, { selector }) {
  await setUp(t);
  await t.waitFor(() => t.dom('#subpanel'), found => found?.src?.includes('panel.html'), 10000);
  await t.sleep(1000);
  const height = async () => (await t.dom('#subpanel-container')).height;
  const before = await height();
  const a = await t.tabPoint('A');
  const subPanel = await t.pointOf(selector, { reachable: false });
  await t.clearNotifications();
  await longPressAndDrag(t, [a, subPanel]);

  const ends = (await t.notifications()).filter(message => message.type == 'tab-dragend');
  assert.strictEqual(ends.length, 1, 'dragging must be ended');
  assert.strictEqual(await height(), before, 'the sub panel is not resized');

  await t.clearNotifications();
  await t.glide(subPanel, await t.tabPoint('C'));
  const over = (await t.notifications()).filter(message => message.type == 'tab-mouseover');
  assert(over.length > 0 && over.every(message => !message.dragging), JSON.stringify(over.map(message => message.dragging)));
}
testReleaseOnSubPanel.withHelper = true;
testReleaseOnSubPanel.params = {
  'content': { selector: '#subpanel' },
  'header':  { selector: '#subpanel-header' },
};

// TST itself does not start custom dragging by long press.
export async function testLongPressWithoutCustomDrag(t) {
  await setUp(t);
  const b = await t.tabPoint('B');
  await t.clearNotifications();
  await t.assertOperable(b);
  await t.moveTo(b);
  await t.sleep(300);
  await t.press('left');
  await t.sleep(LONG_PRESS);
  await t.release('left');
  await t.sleep(1000);
  await t.settle();

  const types = (await t.notifications()).map(message => message.type);
  assert(!types.some(type => type.startsWith('tab-drag')), `${types}`);
  // treated as a click
  await t.assertActive('B');
  await t.assertTree(TABS);
}

export async function testScrollWhileDragging(t) {
  const names = Array.from({ length: 40 }, (_value, i) => `T${i}`);
  // only a type, because there are too many notifications of others
  await setUp(t, ['A', ...names].join('\n'), ['tab-dragenter']);
  await t.api('tabs.update', t.id('A'), { active: true });
  const scrollTop = async () => (await t.dom('#normal-tabs-container')).scrollTop;
  const before = await scrollTop();
  const a = await t.tabPoint('T1');
  const box = await t.pointOf('#normal-tabs-container', { at: 1, reachable: false });
  const edge = [a[0], box[1] - await t.pixels(5)];
  await t.clearNotifications();
  await longPressAndDrag(t, [a, edge], {
    // it is scrolled to the end, even while the pointer stays
    async whileDragging() {
      await t.sleep(5000);
    },
  });
  const last = names[names.length - 1];
  assert((await t.dom(`#tab-${t.id(last)}`))?.reachable, `scrolled from ${before} to ${await scrollTop()}`);
  // Tabs coming under the pointer are notified. Some of them can be skipped while
  // scrolling fast, and the very last one can stay above the pointer, so only
  // that tabs near the end are notified is checked.
  const entered = namesOf(t, (await t.notifications()).filter(message => message.type == 'tab-dragenter'));
  assert(names.slice(-5).some(name => entered.includes(name)), `entered: ${entered}`);
}

for (const test of [testDragOnTabs, testDragOnCloseboxes, testReleaseOutsideOfSidebar, testReleaseOnSubPanel, testLongPressWithoutCustomDrag, testScrollWhileDragging]) {
  test.withApiHelper = true;
}
