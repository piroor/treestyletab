/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Results of ordered queries: ranges (from/to), reversed order and first/last
import assert from 'assert';
import { TabsStore, openWindow, closeAllWindows } from '../lib/tabs.js';

let w;
let win;
let ids;

export function setUp() {
  w = openWindow(`
    A
    B
    C
    D
    E
  `);
  win = TabsStore.windows.get(w.windowId);
  ids = Object.fromEntries(Object.entries(w.tabs).map(([name, tab]) => [name, tab.id]));
}

export function tearDown() {
  closeAllWindows();
}

// The expected IDs of an ordered range, computed in the most straightforward way.
function expectedOrderedIds(win, startId, endId, reversed) {
  let orderedIds = reversed ? win.order.slice(0).reverse() : win.order;
  if (startId) {
    if (!win.tabs.has(startId))
      return [];
    orderedIds = orderedIds.slice(orderedIds.indexOf(startId));
  }
  if (endId) {
    if (!win.tabs.has(endId))
      return [];
    orderedIds = orderedIds.slice(0, orderedIds.indexOf(endId) + 1);
  }
  return orderedIds;
}

const UNKNOWN = 999999;

function resolve(name) {
  if (!name)
    return undefined;
  return name == 'unknown' ? UNKNOWN : ids[name];
}

export function testOrderedTabsGetters() {
  const names = tabs => w.namesOf(tabs);
  assert.strictEqual(names(win.getOrderedTabs()), 'A B C D E');
  assert.strictEqual(names(win.getOrderedTabs(ids.B, ids.D)), 'B C D');
  assert.strictEqual(names(win.getReversedOrderedTabs()), 'E D C B A');
  assert.strictEqual(names(win.getReversedOrderedTabs(ids.D, ids.B)), 'D C B');
}

// Queries must give the tabs between the specified tabs, in the expected order.
export function testQueriesRespectRange({ options, startName, endName }) {
  const reversed = !!(options.reversed || options.last);
  const fromId = resolve(startName);
  const toId = resolve(endName);
  const expectedIds = expectedOrderedIds(win, fromId, toId, reversed);
  const query = () => ({ windowId: w.windowId, ordered: true, skipMatching: true, ...options, fromId, toId });
  const expected = options.first || options.last ? expectedIds.slice(0, 1) : expectedIds;
  assert.deepStrictEqual(TabsStore.queryAll(query()).map(tab => tab.id), expected);
  assert.deepStrictEqual(Array.from(TabsStore.queryAll({ ...query(), iterator: true }), tab => tab.id), expected);
  assert.strictEqual(TabsStore.query(query())?.id, expectedIds[0]);
}
testQueriesRespectRange.parameters = Object.fromEntries(
  [
    [{}, null, null],
    [{}, 'B', null],
    [{}, null, 'D'],
    [{}, 'B', 'D'],
    [{}, 'D', 'B'],
    [{}, 'unknown', null],
    [{}, null, 'unknown'],
    [{ reversed: true }, null, null],
    [{ reversed: true }, 'D', null],
    [{ reversed: true }, null, 'B'],
    [{ reversed: true }, 'D', 'B'],
    [{ reversed: true }, 'B', 'D'],
    [{ last: true }, 'B', null],
    [{ last: true }, 'D', 'B'],
    [{ first: true }, 'B', 'D'],
  ].map(([options, startName, endName]) => [
    `${JSON.stringify(options)} from ${startName} to ${endName}`,
    { options, startName, endName },
  ])
);

export function testIteratorIsLazy() {
  const found = TabsStore.queryAll({ windowId: w.windowId, ordered: true, iterator: true, reversed: true });
  const first = found.next();
  assert.strictEqual(first.value.id, ids.E);
  assert.strictEqual(w.namesOf(found), 'D C B A');
}
