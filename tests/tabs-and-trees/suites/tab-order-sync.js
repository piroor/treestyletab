/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Synchronization of the order of tabs moved by TST to the native tabs, which is
// done with delay.
import assert from 'assert';
import { setup as openSidebar } from './sidebar.js';

export async function setup(t) {
  await t.openTabs(`
    A
    B
    C
    D
    E
  `);
}

const nativeOrder = async t => (await t.tabs()).map(tab => t.nameOf(tab.id)).filter(name => !!name).join(' ');

export async function testOpenTabWhileSynchronizing(t, { movedAgain }) {
  const result = await t.command('openWhileSynchronizing', {
    windowId:       t.windowId,
    firstMove:      t.idsOf(['D', 'B']),
    secondMove:     movedAgain ? t.idsOf(['C', 'A']) : null,
    insertBeforeId: t.id('E'),
  });
  assert.strictEqual(result, true, 'the tab must be opened');
}
testOpenTabWhileSynchronizing.params = {
  'no more move':                       { movedAgain: false },
  'moved again before synchronization': { movedAgain: true },
};

// Ones waiting for the synchronization are released even if it fails.
export async function testOpenTabWhileSynchronizationFails(t, { movedAgain }) {
  await t.command('failAPICall', { method: 'tabs.query', calledFrom: 'tabs-move.js', message: 'failure for a test' });
  await testOpenTabWhileSynchronizing(t, { movedAgain });
}
testOpenTabWhileSynchronizationFails.params = testOpenTabWhileSynchronizing.params;

export async function testSynchronizedAfterFailure(t) {
  await t.command('failAPICall', { method: 'tabs.query', calledFrom: 'tabs-move.js', message: 'failure for a test' });
  await t.command('moveBeforeByTST', { tabId: t.id('D'), referenceTabId: t.id('B') });
  await t.sleep(1000);
  await t.command('moveBeforeByTST', { tabId: t.id('E'), referenceTabId: t.id('A') });
  await t.waitFor(() => nativeOrder(t), order => order == 'E A D B C', 5000);
  assert.strictEqual(await nativeOrder(t), 'E A D B C');
}

const ids = async t => (await t.tabs()).map(tab => tab.id);
const internalOrder = t => t.command('internalOrder', { windowId: t.windowId });
const movesCount = async t => (await t.command('recordedAPICalls')).length;

const waitForGivingUp = async t => {
  const errors = await t.waitFor(() => t.command('consoleErrors'),
                                 errors => errors.some(error => /gave up to synchronize/.test(error)), 10000);
  assert(errors.some(error => /gave up to synchronize/.test(error)), `an error must be printed: ${errors}`);
  await t.settle({ quiet: 500 });
};

// Moves of multiple tabs together, including ones of split views, must be
// applied to native tabs and must not leave expected moves, otherwise a later
// move by others can be treated as one by TST.
export async function testExpectedIndicesOfTabsMovedTogether(t, { pinned = [], splits = [], group, moved, before, after, expected, adopted, calls }) {
  await t.openTabs(`
    A
    B
    C
    D
    E
    F
    G
  `);
  for (const name of pinned) {
    await t.update(name, { pinned: true });
  }
  for (const pair of splits) {
    await t.split(...pair);
  }
  if (group)
    await t.api('tabs.group', { tabIds: t.idsOf(group), createProperties: { windowId: t.windowId } });
  await t.settle();
  await t.command('recordConsoleErrors');
  await t.command('recordAPICalls', { method: 'tabs.move' });
  await t.command('moveTogetherByTST', { tabIds: t.idsOf(moved), referenceTabId: t.id(before || after), after: !!after });
  if (expected) {
    await t.waitFor(() => nativeOrder(t), order => order == expected, 5000);
    await t.sleep(1000);
    assert.strictEqual(await nativeOrder(t), expected);
    if (calls) // without retries
      assert.strictEqual(await movesCount(t), calls);
  }
  else {
    await waitForGivingUp(t);
    // the order of native tabs is adopted, and split views stay as they are
    assert.strictEqual(await nativeOrder(t), adopted);
    assert.deepStrictEqual(await internalOrder(t), await ids(t));
    await t.assertValidTree();
  }
  assert.deepStrictEqual(await t.command('expectedMoves', { windowId: t.windowId }),
                         { moving: [], already: [] });
}
testExpectedIndicesOfTabsMovedTogether.params = {
  'forward':                                  { moved: ['A', 'B'], before: 'G', expected: 'C D E F A B G' },
  'backward':                                 { moved: ['F', 'G'], before: 'B', expected: 'A F G B C D E' },
  'apart from each other':                    { moved: ['A', 'C'], before: 'G', expected: 'B D E F A C G' },
  'from the both directions':                 { moved: ['A', 'G'], before: 'D', expected: 'B C A G D E F' },
  'the first one from behind':                { moved: ['F', 'A'], before: 'D', expected: 'B C F A D E G' },
  'to the end, from the both directions':     { moved: ['A', 'G', 'C'], after: 'G', expected: 'B D E F A G C' },
  'with a pinned tab left':                   { pinned: ['A', 'B'], moved: ['C', 'A', 'D'], before: 'G', expected: 'A B E F C D G' },
  'into a native tab group':                  { group: ['C', 'D', 'E'], moved: ['A', 'G'], before: 'D', expected: 'B C A G D E F' },
  'out of a native tab group':                { group: ['C', 'D', 'E'], moved: ['D', 'G'], before: 'B', expected: 'A D G B C E F' },
  'a split view forward':                     { splits: [['B', 'C']], moved: ['B', 'C'], before: 'G', expected: 'A D E F B C G', calls: 1 },
  'a split view backward':                    { splits: [['E', 'F']], moved: ['E', 'F'], before: 'B', expected: 'A E F B C D G', calls: 1 },
  'a split view to the end':                  { splits: [['B', 'C']], moved: ['B', 'C'], after: 'G', expected: 'A D E F G B C', calls: 1 },
  'a split view reversed and moved':          { splits: [['B', 'C']], moved: ['C', 'B'], before: 'F', expected: 'A D E C B F G', calls: 1 },
  'a split view before another one':          { splits: [['A', 'B'], ['F', 'G']], moved: ['A', 'B'], before: 'F', expected: 'C D E A B F G', calls: 1 },
  'a split view backward before another one': { splits: [['B', 'C'], ['F', 'G']], moved: ['F', 'G'], before: 'B', expected: 'A F G B C D E', calls: 1 },
  'a split view after adjacent one':          { splits: [['B', 'C'], ['D', 'E']], moved: ['B', 'C'], before: 'F', expected: 'A D E B C F G', calls: 1 },
  'a split view just after the next tab':     { splits: [['B', 'C']], moved: ['B', 'C'], before: 'E', expected: 'A D B C E F G', calls: 1 },
  'two split views forward':                  { splits: [['B', 'C'], ['D', 'E']], moved: ['B', 'C', 'D', 'E'], before: 'G', expected: 'A F B C D E G' },
  'two split views from the both directions': { splits: [['B', 'C'], ['F', 'G']], moved: ['F', 'G', 'B', 'C'], before: 'D', expected: 'A F G B C D E' },
  'two split views reversed and moved':       { splits: [['B', 'C'], ['E', 'F']], moved: ['C', 'B', 'F', 'E'], before: 'G', expected: 'A D C B F E G' },
  'a split view reversed and moved backward': { splits: [['E', 'F']], moved: ['F', 'E'], before: 'B', expected: 'A F E B C D G' },
  'one of a split view to the other side':    { splits: [['C', 'D']], moved: ['C'], after: 'D', expected: 'A B D C E F G' },
  'a split view and a tab':                   { splits: [['B', 'C']], moved: ['B', 'C', 'E'], before: 'G', expected: 'A D F B C E G' },
  'a split view and a tab from the both directions': { splits: [['D', 'E']], moved: ['B', 'D', 'E'], before: 'C', expected: 'A B D E C F G' },
  'a split view unsplit by the request':      { splits: [['C', 'D']], moved: ['C', 'G', 'D'], before: 'B', expected: 'A C G D B E F' },
  // These orders can't be applied to the native tabs, so only expected moves
  // are checked.
  'one of a split view forward':              { splits: [['C', 'D']], moved: ['C'], before: 'G', expected: null, adopted: 'A B C D E F G' },
  'one of a split view backward':             { splits: [['C', 'D']], moved: ['D'], before: 'B', expected: null, adopted: 'A D C B E F G' },
  'swapped in a split view':                  { splits: [['C', 'D']], moved: ['D'], before: 'C', expected: 'A B D C E F G' },
  'into a split view':                        { splits: [['C', 'D']], moved: ['F'], before: 'D', expected: null, adopted: 'A B C D F E G' },
  'into a split view forward':                { splits: [['D', 'E']], moved: ['B'], before: 'E', expected: null, adopted: 'A C B D E F G' },
};

// Moves expected by TST must not be left, otherwise a later move by the user is
// treated as one by TST and the tree is not fixed up.
export async function testNoExpectedMoveLeft(t, { moves, ...options }) {
  await t.openTabs(`
    A
      B
      C
    D
    E
  `);
  await t.command('movesByTST', { moves: moves.map(move => t.idsOf(move)), ...options });
  await t.sleep(2000);
  await t.settle();
  assert.deepStrictEqual(await t.command('expectedMoves', { windowId: t.windowId }),
                         { moving: [], already: [] });

  // the user moves D between B and C
  await t.api('tabs.move', t.id('D'), { index: -1 });
  await t.sleep(500);
  await t.settle();
  await t.api('tabs.move', t.id('D'), { index: (await t.tab('C')).index });
  await t.sleep(500);
  await t.settle();
  const parentId = (await t.tabs()).find(tab => tab.id == t.id('D')).parentId;
  assert.strictEqual(parentId, t.id('A'), 'D must be attached to A');
}
testNoExpectedMoveLeft.params = {
  'a move':                              { moves: [['D', 'C']] },
  'two moves before synchronization':    { moves: [['D', 'C'], ['D', 'B']] },
  'moved back to the original position': { moves: [['D', 'C'], ['D', 'E']] },
  'moved while synchronizing':           { moves: [['D', 'C'], ['D', 'B']], whileSynchronizing: true },
  'moved immediately':                   { moves: [['D', 'C']], doNotOptimize: true },
  'moved immediately while synchronizing': { moves: [['D', 'C'], ['D', 'B']], whileSynchronizing: true, immediateFrom: 1 },
};


// A move which can never be applied to native tabs is given up after retries,
// and the order of native tabs is adopted.
export async function testGiveUpUnplaceableTab(t) {
  await openSidebar(t);
  for (const name of ['A', 'B'])
    await t.update(name, { pinned: true });
  await t.command('recordConsoleErrors');
  await t.command('recordAPICalls', { method: 'tabs.move' });
  await t.command('moveBeforeByTST', { tabId: t.id('B'), referenceTabId: t.id('A'), thenUpdate: { pinned: false } });
  await waitForGivingUp(t);
  const count = await movesCount(t);
  assert(count <= 6, `tabs.move() must be called only at most 6 times: ${count}`);
  await t.sleep(1000);
  assert.strictEqual(await movesCount(t), count, 'no more retry');

  assert.deepStrictEqual(await internalOrder(t), await ids(t), 'the background');
  const expectedOrder = await ids(t);
  const sidebarOrder = await t.waitFor(() => t.command('sidebarOrder', { windowId: t.windowId }),
                                       order => order.join() == expectedOrder.join(), 5000);
  assert.deepStrictEqual(sidebarOrder, await ids(t), 'the sidebar');

  await t.command('moveBeforeByTST', { tabId: t.id('E'), referenceTabId: t.id('C') });
  await t.waitFor(() => nativeOrder(t), order => order == 'A B E C D', 5000);
  assert.strictEqual(await nativeOrder(t), 'A B E C D', 'a move after that is synchronized as usual');
}

export async function testTreeAfterGivingUp(t) {
  await t.command('recordConsoleErrors');
  await t.command('failAPICall', { method: 'tabs.move', calledFrom: 'tabs-move.js', message: 'failure for a test', times: 1000 });
  await t.send({ type: 'treestyletab:api:attach', parent: t.id('A'), child: t.id('D') });
  await waitForGivingUp(t);
  assert.deepStrictEqual(await internalOrder(t), await ids(t));
  await t.assertTree(`
    A
    B
    C
    D
    E
  `);
}

// A move requested while the synchronization is running is retried as many times
// as ones requested at other times.
export async function testRetryCountResetByNewMove(t) {
  await t.command('recordConsoleErrors');
  await t.command('failMovesWithNewMove', { during: 4, tabId: t.id('E'), referenceTabId: t.id('B') });
  await t.command('moveBeforeByTST', { tabId: t.id('D'), referenceTabId: t.id('B') });
  await t.waitFor(() => t.command('consoleErrors'),
                  errors => errors.some(error => /gave up to synchronize/.test(error)), 10000);
  // D and E are moved by one call: 4 calls until the new move is requested, and
  // the first try and 5 retries of it
  assert.strictEqual(await t.command('failedMovesCount'), 10);
}

// The reverted order can be one in which a parent is in the middle of its own
// tree. The tab must not be moved back, and the tree must be fixed up.
export async function testParentAmongItsChildrenAfterGivingUp(t) {
  await t.configure({ parentTabOperationBehaviorMode: t.k.kPARENT_TAB_OPERATION_BEHAVIOR_MODE_CONSISTENT });
  // the order is "B C A D E"
  await t.api('tabs.move', t.id('A'), { index: (await t.tab('C')).index });
  await t.settle();
  await t.command('recordConsoleErrors');
  await t.command('ignoreTabMoves');
  for (const name of ['B', 'C', 'D']) {
    await t.send({ type: 'treestyletab:api:attach', parent: t.id('A'), child: t.id(name) });
  }
  await waitForGivingUp(t);
  assert.deepStrictEqual(await t.command('expectedMoves', { windowId: t.windowId }),
                         { moving: [], already: [] });
  assert.deepStrictEqual(await internalOrder(t), await ids(t));
  await t.assertValidTree();
  await t.assertTree(`
    B
    C
    A
      D
    E
  `);
}

export async function testRecoverFromTemporaryFailure(t) {
  await t.command('recordConsoleErrors');
  await t.command('failAPICall', { method: 'tabs.move', calledFrom: 'tabs-move.js', message: 'failure for a test', times: 2 });
  await t.command('moveBeforeByTST', { tabId: t.id('D'), referenceTabId: t.id('B') });
  await t.waitFor(() => nativeOrder(t), order => order == 'A D B C E', 5000);
  await t.sleep(1000);
  assert.strictEqual(await nativeOrder(t), 'A D B C E');
  const errors = await t.command('consoleErrors');
  assert(!errors.some(error => /gave up to synchronize/.test(error)), `must not give up: ${errors}`);
}
