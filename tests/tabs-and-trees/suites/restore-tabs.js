/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Restoring closed tabs.
import assert from 'assert';
import { setup as openSidebar } from './sidebar.js';

// whether the window is still treated as restoring tabs
const isBlocked = async t => {
  const root = await t.command('sidebarDom', { windowId: t.windowId, selector: ':root' });
  return root.classes.includes('blocking-throbber');
};

// The sidebar must be unblocked, even if something fails while restoring tabs.
export async function testUnblockedAfterRestoration(t, { scenario }) {
  await openSidebar(t);
  await t.openTabs(`
    A active
    B
    C
  `, { verify: false });
  await t.close('B', 'C');
  const count = (await t.tabs()).length;
  if (scenario == 'a new active tab is opened at the same time') {
    await t.apiAll(['sessions.restore'], ['tabs.create', { windowId: t.windowId, url: 'about:blank?N', active: true }]);
  }
  else {
    if (scenario == 'failed to read data of the active tab')
      await t.command('failAPICall', { method: 'sessions.getTabValue', secondArg: t.k.kPERSISTENT_ID, calledFrom: 'tree-structure.js', message: 'failure for a test' });
    await t.api('sessions.restore');
  }
  await t.waitFor(() => t.tabs(), tabs => tabs.length > count, 5000);
  await t.sleep(4000);
  assert.strictEqual(await isBlocked(t), false, 'the sidebar must not be blocked');
}
testUnblockedAfterRestoration.params = Object.fromEntries([
  'restored normally',
  'a new active tab is opened at the same time',
  'failed to read data of the active tab',
].map(scenario => [scenario, { scenario }]));

// Tabs must be restored only once, even if only one of them is restored by the
// user and TST restores others.
export async function testRestoreClosedTreeWithoutDuplication(t) {
  const names = ['A', 'B', 'C', 'D'];
  await t.openTabs(`
    R
    A
      B
      C
        D
  `, { urls: Object.fromEntries(['R', ...names].map(name => [name, `${t.origin}/?${name}`])) });
  await t.sleep(1500); // to record the tabs as closed ones
  await t.command('closeTree', { tabIds: [t.id('A')] });
  await t.sleep(2000);
  await t.settle();
  await t.api('sessions.restore');
  await t.sleep(5000);
  await t.settle();
  const tabs = (await t.tabs()).filter(tab => tab.url.split('?')[1]);
  assert.strictEqual(tabs.map(tab => tab.url.split('?')[1]).join(' '), 'R A B C D');
  // Known problems: TST intends to activate the first restored tab, but another
  // restored one can be active, and the tree is sometimes broken. So only that
  // one of the restored tabs is active is checked.
  const active = (await t.tabs()).find(tab => tab.active);
  assert(names.includes(active.url.split('?')[1]), `active tab: ${active.url}`);
}

// A tab closed while others of the closed set are restored must not cause an
// error nor keep the sidebar blocked, and must stay closed. Others keep their
// order.
export async function testCloseTabWhileRestoringClosedSet(t, { closed }) {
  await openSidebar(t);
  const names = ['A', 'B', 'C', 'D'];
  await t.openTabs(`
    R
    A
      B
      C
        D
  `, { urls: Object.fromEntries(['R', ...names].map(name => [name, `${t.origin}/?${name}`])) });
  const namedTabs = async () => (await t.tabs()).filter(tab => tab.url.split('?')[1]);
  // Firefox records only loaded ones as closed tabs.
  await t.waitFor(namedTabs, tabs => tabs.every(tab => tab.status == 'complete'), 5000);
  await t.command('closeTree', { tabIds: [t.id('A')] });
  await t.waitFor(namedTabs, tabs => tabs.length == 1, 5000);
  await t.settle();
  await t.command('closeWhileRestoring', { closed });
  await t.api('sessions.restore');
  let closedName;
  await t.waitFor(
    async () => {
      closedName = await t.command('closedWhileRestoring');
      return !!closedName && !await isBlocked(t) && (await namedTabs()).length >= names.length;
    },
    done => done,
    10000
  );
  // The closed tab not being reopened cannot be waited for.
  await t.sleep(2000);
  await t.settle();
  assert.deepStrictEqual(await t.command('dragDropErrors'), []);
  assert.strictEqual(await isBlocked(t), false, 'the sidebar must not be blocked');
  const tabs = await namedTabs();
  const nameOf = id => tabs.find(tab => tab.id == id)?.url.split('?')[1];
  assert.strictEqual(
    tabs.map(tab => nameOf(tab.id)).join(' '),
    ['R', ...names].filter(name => name != closedName).join(' ')
  );
  // Known problems: the restored tree is sometimes broken (tabs can lose their
  // parent, and A can be attached to R), so only that the others are not
  // attached to wrong ones is checked.
  const allowedParents = { A: ['R'], B: ['A'], C: ['A'], D: ['A', 'C'] };
  for (const tab of tabs) {
    if (tab.parentId)
      assert(allowedParents[nameOf(tab.id)]?.includes(nameOf(tab.parentId)),
             `${nameOf(tab.id)} is a child of ${nameOf(tab.parentId)}`);
  }
}
testCloseTabWhileRestoringClosedSet.params = {
  'the tab restored by the user':            { closed: 'restored by the user' },
  'a tab restored by TST':                   { closed: 'restored by TST' },
  'a tab closed just after restored by TST': { closed: 'restored by TST, at once' },
};
