// Ranges of the order of a window, used by ordered queries without copying the order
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

// The straightforward implementation which copies the order.
function referenceSliceOrder(win, startId, endId, reversed) {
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

function iterateRange([begin, end, step]) {
  const result = [];
  for (let i = begin; i != end; i += step)
    result.push(win.order[i]);
  return result;
}

const UNKNOWN = 999999;
const UNORDERED = 'unordered';

function resolve(name) {
  if (!name)
    return undefined;
  if (name == UNORDERED) // tracked, but not in the order
    return ids.C;
  return name == 'unknown' ? UNKNOWN : ids[name];
}

function* combinations() {
  for (const reversed of [false, true]) {
    for (const startName of [null, 'A', 'B', 'E', 'unknown', UNORDERED]) {
      for (const endName of [null, 'A', 'B', 'D', 'E', 'unknown', UNORDERED]) {
        yield { reversed, startName, endName };
      }
    }
  }
}

function checkAll(check) {
  for (const { reversed, startName, endName } of combinations()) {
    // The tab C is left in win.tabs, but removed from the order.
    if (startName == UNORDERED || endName == UNORDERED)
      win.order.splice(win.order.indexOf(ids.C), 1);
    try {
      check(resolve(startName), resolve(endName), reversed, `reversed=${reversed} start=${startName} end=${endName}`);
    }
    finally {
      if (startName == UNORDERED || endName == UNORDERED)
        win.order.splice(2, 0, ids.C);
    }
  }
}

export function testSliceOrderIsSameAsCopying() {
  checkAll((startId, endId, reversed, label) => {
    assert.deepStrictEqual(win.sliceOrder(startId, endId, reversed), referenceSliceOrder(win, startId, endId, reversed), label);
  });
}

export function testRangeIsSameAsCopying() {
  checkAll((startId, endId, reversed, label) => {
    assert.deepStrictEqual(iterateRange(win.getOrderRange(startId, endId, reversed)), referenceSliceOrder(win, startId, endId, reversed), label);
  });
}

export function testRangeOfEmptyOrder() {
  win.order.length = 0;
  for (const reversed of [false, true]) {
    assert.deepStrictEqual(iterateRange(win.getOrderRange(undefined, undefined, reversed)), []);
    assert.deepStrictEqual(iterateRange(win.getOrderRange(ids.A, undefined, reversed)), referenceSliceOrder(win, ids.A, undefined, reversed));
    assert.deepStrictEqual(iterateRange(win.getOrderRange(ids.A, ids.B, reversed)), referenceSliceOrder(win, ids.A, ids.B, reversed));
  }
}

export function testRangeDoesNotCopyOrder() {
  const order = win.order;
  win.getOrderRange(ids.B, ids.D, true);
  assert.strictEqual(win.order, order);
  assert.deepStrictEqual(win.order, [ids.A, ids.B, ids.C, ids.D, ids.E]);
}

export function testOrderedTabsGetters() {
  const names = tabs => w.namesOf(tabs);
  assert.strictEqual(names(win.getOrderedTabs()), 'A B C D E');
  assert.strictEqual(names(win.getOrderedTabs(ids.B, ids.D)), 'B C D');
  assert.strictEqual(names(win.getReversedOrderedTabs()), 'E D C B A');
  assert.strictEqual(names(win.getReversedOrderedTabs(ids.D, ids.B)), 'D C B');
}

// Queries must give the same results as ones with the copied order.
export function testQueriesAreSameAsCopying({ options, startName, endName }) {
  const reversed = !!(options.reversed || options.last);
  const fromId = resolve(startName);
  const toId = resolve(endName);
  const expectedIds = referenceSliceOrder(win, fromId, toId, reversed);
  const query = () => ({ windowId: w.windowId, ordered: true, skipMatching: true, ...options, fromId, toId });
  const expected = options.first || options.last ? expectedIds.slice(0, 1) : expectedIds;
  assert.deepStrictEqual(TabsStore.queryAll(query()).map(tab => tab.id), expected);
  assert.deepStrictEqual(Array.from(TabsStore.queryAll({ ...query(), iterator: true }), tab => tab.id), expected);
  assert.strictEqual(TabsStore.query(query())?.id, expectedIds[0]);
}
testQueriesAreSameAsCopying.parameters = Object.fromEntries(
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
