/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of synchronization of the tree to sidebars, while changes are grouped
// into a transaction. Sidebar pages are opened in other windows, instead of the
// actual sidebars.
import assert from 'assert';

async function openSidebar(t, windowId) {
  await t.openWindow({
    url:    `${t.k.kSHORTHAND_URIS.tabbar}?windowId=${windowId}`,
    type:   'popup',
    width:  600,
    height: 500,
  });
  const pong = await t.waitFor(
    () => t.send({ type: t.k.kCOMMAND_PING_TO_SIDEBAR, windowId }).catch(() => null),
    pong => !!pong,
    5000
  );
  assert(pong, 'failed to initialize sidebar within 5 sec');
}

// opens tabs into a new window with a sidebar
async function openWindowWithTabs(t, tree) {
  const mainWindowId = t.windowId;
  const windowId = await t.openWindow();
  t.windowId = windowId;
  await t.openTabs(tree);
  t.windowId = mainWindowId;
  await openSidebar(t, windowId);
  return windowId;
}

async function assertParentInSidebar(t, windowId, child, parent, message) {
  const selector = `tab-item[data-tab-id="${t.id(child)}"][data-parent-id="${t.id(parent)}"]`;
  const found = await t.waitFor(
    () => t.command('sidebarDom', { windowId, selector }),
    found => !!found
  );
  assert(found, message);
}

async function prepare(t) {
  await t.openTabs(`
    A
    B
  `);
  await openSidebar(t, t.windowId);
}

const startTransaction  = (t, child, parent) => t.command('startTreeTransaction', { childId: t.id(child), parentId: t.id(parent) });
const finishTransaction = (t, params = {}) => t.command('finishTreeTransaction', params);

// Changes must be applied in the order, even if older ones need to wait for tabs.
export async function testTreeChangeAfterOneWithClosedTab(t) {
  await t.openTabs(`
    A
      B
    C
  `);
  await openSidebar(t, t.windowId);
  await t.command('attachAfterChangeWithClosedTab', { parentId: t.id('A'), childIds: [t.id('B')], newChildId: t.id('C') });
  await t.idle();
  await assertParentInSidebar(t, t.windowId, 'B', 'A', 'the old child must be kept');
  await assertParentInSidebar(t, t.windowId, 'C', 'A', 'the new child must not be detached by the older change');
}

// This confirms that other tests can detect changes of the tree in sidebars.
export async function testTreeChangeInTransaction(t) {
  await prepare(t);
  await startTransaction(t, 'B', 'A');
  await finishTransaction(t);
  await assertParentInSidebar(t, t.windowId, 'B', 'A', 'the sidebar must be updated');
}

// changes in two windows, made while a transaction is open for one of them
export async function testTreeChangeInAnotherWindowDuringTransaction(t, { changedWindow }) {
  await prepare(t);
  const otherWindowId = await openWindowWithTabs(t, `
    C
    D
  `);
  await startTransaction(t, 'B', 'A');
  try {
    await t.send({ type: 'treestyletab:api:attach', parent: t.id('C'), child: t.id('D') });
  }
  finally {
    await finishTransaction(t);
  }
  await t.settle();
  if (changedWindow == 'transaction')
    await assertParentInSidebar(t, t.windowId, 'B', 'A', 'the sidebar of the window must be updated');
  else
    await assertParentInSidebar(t, otherWindowId, 'D', 'C', 'the sidebar of another window must be updated');
}
testTreeChangeInAnotherWindowDuringTransaction.params = {
  'window of the transaction': { changedWindow: 'transaction' },
  'another window':            { changedWindow: 'another' },
};

export async function testTreeChangeSentWhenTransactionFails(t) {
  await prepare(t);
  await startTransaction(t, 'B', 'A');
  await finishTransaction(t, { fail: true });
  await t.settle();
  // the tree in the background is not reverted
  assert.strictEqual((await t.tab('B')).parentId, t.id('A'));
  await assertParentInSidebar(t, t.windowId, 'B', 'A', 'the sidebar must agree with the background');
}
