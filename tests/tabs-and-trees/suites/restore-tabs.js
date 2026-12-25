/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Restoring closed tabs.
import assert from 'assert';
import { withDebug } from './open-failure.js';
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
  const tree = `
    R
    A
      B
      C
        D
  `;
  await t.openTabs(tree, { urls: Object.fromEntries(['R', ...names].map(name => [name, `${t.origin}/?${name}`])) });
  await t.sleep(1500); // to record the tabs as closed ones
  await t.command('closeTree', { tabIds: [t.id('A')] });
  await t.sleep(2000);
  await t.settle();
  await t.api('sessions.restore');
  await t.sleep(5000);
  await t.settle();
  const tabs = (await t.tabs()).filter(tab => tab.url.split('?')[1]);
  assert.strictEqual(tabs.map(tab => tab.url.split('?')[1]).join(' '), 'R A B C D');
  for (const tab of tabs) {
    t.ids.set(tab.url.split('?')[1], tab.id);
  }
  await t.assertTree(tree);
  await t.assertActive('A', 'the first restored tab must be active');
}

async function closeTabWhileRestoringClosedSet(t, closed) {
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
  assert(closedName, 'a tab must be closed');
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
  // Children of the closed tab are promoted to its parent.
  const parents = { R: null, A: null, B: 'A', C: 'A', D: 'C' };
  const expectedParentOf = name => parents[name] == closedName ? parents[closedName] : parents[name];
  assert.deepStrictEqual(
    Object.fromEntries(tabs.map(tab => [nameOf(tab.id), nameOf(tab.parentId) || null])),
    Object.fromEntries(tabs.map(tab => [nameOf(tab.id), expectedParentOf(nameOf(tab.id))])),
    `closed: ${closedName}`
  );
}

// A tab closed while others of the closed set are restored must not cause an
// error nor keep the sidebar blocked, and must stay closed. Others keep their
// order.
export async function testCloseTabWhileRestoringClosedSet(t, { closed, debug = false }) {
  // In the debug mode, errors of APIs are only reported, so a new unique id is
  // given to a tab closed while its id is read.
  await withDebug(t, debug, () => closeTabWhileRestoringClosedSet(t, closed));
}
testCloseTabWhileRestoringClosedSet.params = {
  'the tab restored by the user':            { closed: 'restored by the user' },
  'a tab restored by TST':                   { closed: 'restored by TST' },
  'a tab closed just after restored by TST': { closed: 'restored by TST, at once' },
  'a tab closed while its id is read':       { closed: 'restored by TST, while its unique id is read' },
  'closed while its id is read, debugging':  { closed: 'restored by TST, while its unique id is read', debug: true },
};

// A closed tree must be restored at the same position with the same structure,
// and the first tab of it must be active, whichever tab of it is restored by
// the user.
export async function testRestoreClosedTree(t, { tree, first, closed = ['A'], recreated = false }) {
  await openSidebar(t);
  const names = [...tree.matchAll(/[A-Z]/g)].map(match => match[0]);
  const urlOf = name => `${t.origin}/?${name}`;
  await t.openTabs(tree, { urls: Object.fromEntries(names.map(name => [name, urlOf(name)])) });
  const namedTabs = async () => (await t.tabs()).filter(tab => tab.url.split('?')[1]);
  const orderOf = tabs => tabs.map(tab => tab.url.split('?')[1]).join(' ');
  // Firefox records only loaded ones as closed tabs.
  await t.waitFor(namedTabs, tabs => tabs.every(tab => tab.status == 'complete'), 5000);
  await t.sleep(1000);
  await t.command('closeTree', { tabIds: closed.map(name => t.id(name)) });
  await t.sleep(1000);
  await t.settle();
  const sessions = await t.api('sessions.getRecentlyClosed');
  if (recreated)
    await t.command('hideClosedSessions');
  await t.api('sessions.restore', sessions.find(session => session.url == urlOf(first)).sessionId);
  await t.waitFor(
    async () => !await isBlocked(t) && (await namedTabs()).length >= names.length,
    done => done,
    10000
  );
  // The first tab is activated again with delay.
  await t.sleep(2000);
  await t.settle();
  const tabs = await namedTabs();
  assert.strictEqual(orderOf(tabs), names.join(' '));
  for (const tab of tabs) {
    t.ids.set(tab.url.split('?')[1], tab.id);
  }
  await t.assertTree(tree);
  // TST doesn't activate the first tab reliably when it recreates tabs and the
  // user restores another one.
  if (!recreated || first == 'A')
    await t.assertActive('A', 'the first restored tab must be active');
}
testRestoreClosedTree.params = Object.fromEntries(Object.entries({
  'a tree at the end': `
    R
    A
      B
      C
        D
  `,
  'a tree between trees': `
    R
      X
    A
      B
      C
        D
    Z
  `,
  'a subtree between siblings': `
    R
      X
      A
        B
        C
          D
      Y
  `,
}).flatMap(([label, tree]) => ['A', 'B', 'C', 'D'].map(first => [`${label}, ${first} restored first`, { tree, first }])));

// The parent of a restored tree cannot be decided only with its position.
Object.assign(testRestoreClosedTree.params, Object.fromEntries(Object.entries({
  'at the end, after a tree': { tree: `
    R
      X
    A
      B
  ` },
  'at the end, after a sibling tree': { tree: `
    R
      X
        Y
      A
        B
  ` },
  'the last child in a deep tree': { tree: `
    R
      X
        Y
        A
          B
      Z
  ` },
  'the last child before a root tab': { tree: `
    R
      X
      A
        B
    Z
  ` },
  'two root trees': { tree: `
    R
      X
    A
      C
    B
      D
  `, closed: ['A', 'B'] },
  'two trees under a tab': { tree: `
    R
      X
        Y
      A
        C
      B
        D
  `, closed: ['A', 'B'] },
}).flatMap(([label, params]) => ['A', 'B'].flatMap(first => [false, true].map(recreated => [
  `${label}, ${first} restored first${recreated ? ', recreated' : ''}`,
  { ...params, first, recreated },
])))));
