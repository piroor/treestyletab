/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Synchronization of the order of tabs moved by TST to the native tabs, which is
// done with delay.
import assert from 'assert';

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

export async function testSynchronizedAfterFailure(t) {
  await t.command('failAPICall', { method: 'tabs.query', calledFrom: 'tabs-move.js', message: 'failure for a test' });
  await t.command('moveBeforeByTST', { tabId: t.id('D'), referenceTabId: t.id('B') });
  await t.sleep(1000);
  await t.command('moveBeforeByTST', { tabId: t.id('E'), referenceTabId: t.id('A') });
  await t.waitFor(() => nativeOrder(t), order => order == 'E A D B C', 5000);
  assert.strictEqual(await nativeOrder(t), 'E A D B C');
}
