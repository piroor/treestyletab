/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// States about tabs TST expects to be opened by itself. Tabs opened by others
// must not be treated as them.
import assert from 'assert';

const NOTHING_EXPECTED = { positioned: 0, orphan: 0, duplicating: 0, duplicatingIds: 0, attached: 0, detached: 0 };

const expectedTabs = t => t.command('pendingTabs', { windowId: t.windowId });

async function setupTabs(t) {
  await t.openTabs(`
    A
    X
    Y
  `);
}

export async function testTabClosedImmediately(t) {
  await setupTabs(t);
  await t.command('removeNextCreatedTab');
  await t.command('openInTabs', { windowId: t.windowId, uris: ['about:blank?tst'], insertBeforeId: t.id('X'), timeout: 3000 });
  await t.sleep(1000);
  await t.settle();
  assert.deepStrictEqual(await expectedTabs(t), NOTHING_EXPECTED, 'no expected tab must be left');
  await t.open('N', { openerTabId: t.id('X'), url: 'about:blank?N', index: 100, active: false });
  await t.settle();
  await t.assertTree(['X', 'X => N', 'Y'], 'a child of X must be placed just after X');
}

export async function testDuplicatedTabClosedImmediately(t) {
  await setupTabs(t);
  await t.command('removeNextCreatedTab');
  // The duplication may be never finished, because the copy is closed.
  t.command('moveTabs', { tabIds: [t.id('X')], windowId: t.windowId, duplicate: true }).catch(() => {});
  await t.sleep(3000);
  await t.settle();
  assert.deepStrictEqual(await expectedTabs(t), NOTHING_EXPECTED, 'no expected tab must be left');
}

// "delay" is the time from the request to TST to the creation by others.
export async function testCreatedAtSameTimeByOthers(t, { delay }) {
  await setupTabs(t);
  await t.command('openByTSTAndOthers', { windowId: t.windowId, insertBeforeId: t.id('A'), openerTabId: t.id('X'), delay });
  await t.sleep(1000);
  await t.settle();
  assert.deepStrictEqual(await expectedTabs(t), NOTHING_EXPECTED, 'no expected tab must be left, and counters must not be negative');
  const tabs = await t.tabs();
  const other = tabs.find(tab => tab.url == 'about:blank?other');
  assert.strictEqual(other?.parentId && t.nameOf(other.parentId), 'X', 'the tab of another addon must be placed as a child of X');
}
testCreatedAtSameTimeByOthers.params = {
  'immediately': { delay: -1 },
  'after 0ms':   { delay: 0 },
  'after 10ms':  { delay: 10 },
  'after 30ms':  { delay: 30 },
};

export async function testOpeningOfClosedTabFinishes(t) {
  await setupTabs(t);
  await t.command('removeNextCreatedTab');
  const result = await t.command('openInTabs', { windowId: t.windowId, uris: ['about:blank?tst'], insertBeforeId: t.id('X'), timeout: 3000 });
  assert.match(String(result.error), /tab is already closed/);
}
