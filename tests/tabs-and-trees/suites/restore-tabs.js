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

// Closed tabs must be restored at the same positions with the same structure,
// and the first tab of them must be active, whichever tab of them is restored by
// the user. "closed" tabs are listed in their order.
//  * "close": "tree" closes trees like the context menu, "tabs" closes only the
//    given tabs like TST does, "native" closes them like the tab bar of Firefox,
//    and "closebox" clicks the closebox of multiselected tabs in the sidebar.
//  * "operations": groups of tabs closed at the same time, instead of "closed"
//  * "moved": tabs moved after closing others: together with keeping their tree
//    before the tab "before" or to the end, or alone ("detached") to the end
//  * "recreated": closed tabs are not remembered by Firefox, except "remembered"
//    ones
//  * "stay": tabs expected to be left closed
//  * "expected": the expected tree, if it is not same to the original one
export async function testRestoreClosedTree(t, { tree, first, closed = ['A'], close = 'tree', operations, moved, stay = [], collapsed, settings = [], recreated = false, remembered = [], expected = tree }) {
  await openSidebar(t);
  await t.configure(Object.assign({}, ...[settings].flat().map(item => typeof item == 'function' ? item(t.k) : item)));
  const names = [...tree.matchAll(/\b[A-Z]\b/g)].map(match => match[0]);
  const urlOf = name => `${t.origin}/?${name}`;
  await t.openTabs(tree, { urls: Object.fromEntries(names.map(name => [name, urlOf(name)])) });
  if (collapsed)
    await t.collapse(collapsed);
  const namedTabs = async () => (await t.tabs()).filter(tab => tab.url.split('?')[1]);
  const orderOf = tabs => tabs.map(tab => tab.url.split('?')[1]).join(' ');
  // Firefox records only loaded ones as closed tabs.
  await t.waitFor(namedTabs, tabs => tabs.every(tab => tab.status == 'complete'), 5000);
  await t.sleep(1000);
  switch (close) {
    case 'tree':
      await t.command('closeTree', { tabIds: closed.map(name => t.id(name)) });
      break;
    case 'tabs':
      await t.command('removeTabs', { groups: (operations || [closed]).map(group => t.idsOf(group)) });
      break;
    case 'native':
      await t.api('tabs.remove', t.idsOf(closed));
      break;
    case 'closebox': // the active tab is always selected
      await t.activate(closed[0]);
      for (const name of closed.slice(1)) {
        await t.api('tabs.update', t.id(name), { highlighted: true, active: false });
      }
      await t.sleep(500);
      await t.command('sidebarDom', {
        windowId: t.windowId,
        selector: `#tab-${t.id(closed[0])} tab-closebox`,
        events:   ['mousedown', 'mouseup', 'click'].map(type => ({ type, init: {} })),
      });
      break;
  }
  await t.sleep(1000);
  await t.settle();
  if (moved?.detached) {
    await t.api('tabs.move', t.id(moved.detached), { index: -1 });
  }
  else if (moved) {
    const tabs = await t.tabs();
    await t.command('moveTogetherByTST', {
      tabIds:         t.idsOf(moved.tabs),
      referenceTabId: moved.before ? t.id(moved.before) : tabs[tabs.length - 1].id,
      after:          !moved.before,
    });
  }
  await t.settle();
  const sessions = await t.api('sessions.getRecentlyClosed');
  if (recreated)
    await t.command('hideClosedSessions', { except: remembered.map(urlOf) });
  await t.api('sessions.restore', sessions.find(session => session.url == urlOf(first)).sessionId);
  const expectedNames = [...expected.matchAll(/\b[A-Z]\b/g)].map(match => match[0]).filter(name => !stay.includes(name));
  await t.waitFor(
    async () => !await isBlocked(t) && (await namedTabs()).length >= expectedNames.length,
    done => done,
    10000
  ).catch(() => {}); // assertions below show what is wrong
  // The first tab is activated again with delay.
  await t.sleep(2000);
  await t.settle();
  const tabs = await namedTabs();
  assert.strictEqual(orderOf(tabs), expectedNames.join(' '));
  for (const tab of tabs) {
    t.ids.set(tab.url.split('?')[1], tab.id);
  }
  await t.assertTree(expected.split('\n').filter(line => !stay.includes(line.trim())).join('\n'));
  await t.assertActive(closed[0], 'the first restored tab must be active');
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

// Only some tabs of a tree, or of trees, are closed.
Object.assign(testRestoreClosedTree.params, Object.fromEntries(Object.entries({
  'a parent and a grandchild':                     { closed: ['A', 'C'] },
  'a parent and a grandchild, from it':            { closed: ['A', 'C'], first: 'C' },
  'a parent and a grandchild, recreated':          { closed: ['A', 'C'], recreated: true },
  // Tabs not closed cannot be attached to recreated ones again, because their
  // relations are not recorded in the set.
  'a parent and a grandchild, recreated, from it': { closed:    ['A', 'C'], first:     'C', recreated: true, expected:  `
    R
    A
    B
      C
    Z
  ` },
  'a parent and a child':                       { closed: ['A', 'B'] },
  'a subtree':                                  { closed: ['A', 'B', 'C'] },
  'a parent and a root tab':                    { closed: ['A', 'Z'] },
  'a parent and a root tab, from it':           { closed: ['A', 'Z'], first: 'Z' },
  'root tabs apart':                            { closed: ['R', 'Z'] },
  'root tabs apart, recreated':                 { closed: ['R', 'Z'], recreated: true },
  'a child and a root tab':                     { closed: ['B', 'Z'] },
  'a child and a root tab, recreated':          { closed: ['B', 'Z'], recreated: true },
  'a child and a root tab, recreated, from it': { closed:    ['B', 'Z'], first:     'Z', recreated: true, expected:  `
    R
    A
      B
      C
    Z
  ` },
  'siblings and their parent': { closed: ['A', 'C'], tree:   `
    R
      A
        B
        C
  ` },
  'the ends of a chain': { closed: ['A', 'D'], tree:   `
    R
      A
        B
          C
            D
  ` },
  'every other tab of a chain': { closed: ['B', 'D'], tree:   `
    R
      A
        B
          C
            D
  ` },
  'children in two trees': { closed: ['B', 'D'], tree:   `
    R
    A
      B
    C
      D
    Z
  ` },
  'subtrees apart': { closed: ['A', 'C', 'D', 'E'], tree:   `
    R
      A
        B
          C
        D
          E
  ` },
  // both trees must be expanded, otherwise closing one closes its descendants
  'adjacent root trees': { closed:   ['A', 'B'], settings: {
    autoCollapseExpandSubtreeOnAttach: false,
    autoCollapseExpandSubtreeOnSelect: false,
  }, tree: `
    A
      C
    B
      D
  ` },
}).map(([label, params]) => [label, {
  tree: `
    R
    A
      B
        C
    Z
  `,
  close: 'tabs',
  first: params.closed[0],
  ...params,
}])));

// Other ways to close tabs.
const entireTree = k => ({
  parentTabOperationBehaviorMode:             k.kPARENT_TAB_OPERATION_BEHAVIOR_MODE_CONSISTENT,
  closeParentBehavior_insideSidebar_expanded: k.kPARENT_TAB_OPERATION_BEHAVIOR_ENTIRE_TREE,
});
const nestedTree = `
    R
    A
      B
        C
    Z
  `;
Object.assign(testRestoreClosedTree.params, {
  'a parent and a grandchild, without acceleration': {
    tree:     nestedTree, close:    'tabs', closed:   ['A', 'C'], first:    'A',
    settings: { acceleratedTabOperations: false },
  },
  'closed on the tab bar, with the entire tree': {
    tree: nestedTree, close: 'native', closed: ['A'], first: 'A', settings: entireTree,
  },
  'closed on the tab bar, with the entire tree, without acceleration': {
    tree: nestedTree, close: 'native', closed: ['A'], first: 'A', settings: [entireTree, { acceleratedTabOperations: false }],
  },
  'closed with the closebox in the sidebar': {
    tree: nestedTree, close: 'closebox', closed: ['A', 'C'], first: 'A',
  },
  'closed by two operations at the same time': {
    tree:       nestedTree, close:      'tabs', closed:     ['B', 'C'], operations: [['Z'], ['B', 'C']], first:      'B',
    stay:       ['Z'],
  },
  'a collapsed tree and a root tab': {
    tree:      nestedTree, close:     'tabs', closed:    ['A', 'Z'], first:     'A', collapsed: 'A',
    // Closing a collapsed tree is another closed set of it, recorded last.
    stay:      ['Z'],
  },
});

// A tab whose "beforeunload" listener cancels closing must not be left as a
// closing one, and others closed with it must be restorable.
export async function testRestoreClosedSetWithCanceledTab(t) {
  const names = ['R', 'A', 'B', 'C', 'Z'];
  const tree = `
    R
    A
      B
        C
    Z
  `;
  const urlOf = name => `${t.origin}/?${name}`;
  await openSidebar(t);
  await t.openTabs(tree, { urls: Object.fromEntries(names.map(name => [name, urlOf(name)])) });
  const namedTabs = async () => (await t.tabs()).filter(tab => tab.url.split('?')[1]);
  await t.waitFor(namedTabs, tabs => tabs.every(tab => tab.status == 'complete'), 5000);
  await t.sleep(1000);
  await t.command('removeTabs', { groups: [t.idsOf(['A', 'B', 'Z'])], keep: [t.id('B')] });
  await t.sleep(1000);
  await t.settle();
  assert.deepStrictEqual(await t.command('closingFlags', { tabId: t.id('B') }), { state: false, internal: false });
  const sessions = await t.api('sessions.getRecentlyClosed');
  await t.api('sessions.restore', sessions.find(session => session.url == urlOf('A')).sessionId);
  await t.waitFor(
    async () => !await isBlocked(t) && (await namedTabs()).length >= names.length,
    done => done,
    10000
  ).catch(() => {});
  await t.sleep(2000);
  await t.settle();
  const tabs = await namedTabs();
  assert.strictEqual(tabs.map(tab => tab.url.split('?')[1]).join(' '), names.join(' '));
  for (const tab of tabs) {
    t.ids.set(tab.url.split('?')[1], tab.id);
  }
  await t.assertTree(tree);
}

// Items of a recreated set can be attached only with their recorded structure.
testRestoreClosedTree.params['subtrees apart, recreated'] = { ...testRestoreClosedTree.params['subtrees apart'], recreated: true };

// Neighbors of closed tabs don't tell their positions anymore, if their parent or
// the neighbors are moved after they are closed.
Object.assign(testRestoreClosedTree.params, Object.fromEntries(Object.entries({
  'the parent moved to the end': {
    tree: `
      R
        A
          B
      Z
      W
    `,
    moved:    { tabs: ['R'] },
    expected: `
      Z
      W
      R
        A
          B
    `,
  },
  'the parent moved to the end with siblings': {
    tree: `
      X
      R
        P
        A
          B
        Q
      Z
    `,
    moved:    { tabs: ['R', 'P', 'Q'] },
    expected: `
      X
      Z
      R
        P
        A
          B
        Q
    `,
  },
  'the parent moved to the top with a sibling': {
    tree: `
      X
      R
        P
        A
          B
      Z
    `,
    moved:    { tabs: ['R', 'P'], before: 'X' },
    expected: `
      R
        P
        A
          B
      X
      Z
    `,
  },
  'the preceding sibling moved out of the tree': {
    tree: `
      R
        P
        A
          B
      Z
    `,
    moved:    { detached: 'P' },
    expected: `
      R
        A
          B
      Z
      P
    `,
  },
}).flatMap(([label, params]) => [
  ['', { first: 'A' }],
  [', B restored first', { first: 'B' }],
  [', recreated', { first: 'A', recreated: true }],
  [', recreated, B restored first', { first: 'B', recreated: true }],
  // a tab restored without others
  [', only one', { first: 'A', close: 'native', tree: params.tree.replace(/ +B\n/, ''), expected: params.expected.replace(/ +B\n/, '') }],
].map(([suffix, variation]) => [`${label}${suffix}`, { ...params, ...variation }]))));

// Firefox doesn't remember all closed tabs, if there are too many ones.
Object.assign(testRestoreClosedTree.params, Object.fromEntries(Object.entries({
  'the first tab is not remembered':            { first: 'D', remembered: ['B', 'C'] },
  'the last tab is not remembered':             { first: 'A', remembered: ['B', 'C'] },
  'a tab in the middle is not remembered':      { first: 'A', remembered: ['B', 'D'] },
  'only an unrelated closed tab is remembered': { first: 'A', closed: ['A', 'B', 'C', 'D', 'X'], remembered: ['X'], operations: [['X'], ['A', 'B', 'C', 'D']], stay: ['X'] },
}).map(([label, params]) => [label, {
  tree: `
    X
    R
      A
        B
        C
          D
      Y
  `,
  closed:    ['A', 'B', 'C', 'D'],
  close:     'tabs',
  recreated: true,
  ...params,
}])));

// A closed tab of another window can have the same URL as a member which is not
// remembered by Firefox.
export async function testDontRestoreTabOfAnotherWindowWithClosedTree(t) {
  await openSidebar(t);
  const urls = Object.fromEntries(['A', 'B', 'C', 'Z', 'Y'].map(name => [name, `${t.origin}/?${name}`]));
  const orderOf = async windowId => (await t.tabs(windowId)).map(tab => tab.url.split('?')[1]).filter(name => !!name).join(' ');
  const windowId = t.windowId;
  await t.openTabs(`
    A
      B
      C
    Z
  `, { urls });
  const anotherWindowId = await t.openWindow({});
  t.windowId = anotherWindowId;
  await t.openTabs(`
    X
    Y
  `, { verify: false, urls: { ...urls, X: urls.B } });
  await t.sleep(2000); // Firefox records only loaded ones as closed tabs.
  await t.api('tabs.remove', t.id('X'));
  await t.sleep(1000);
  await t.command('closeTree', { tabIds: [t.id('A')] });
  await t.sleep(1000);
  await t.settle();
  const sessions = await t.api('sessions.getRecentlyClosed');
  await t.command('hideClosedSessions', { exceptWindowId: anotherWindowId });
  await t.api('sessions.restore', sessions.find(session => session.url == urls.A).sessionId);
  await t.waitFor(() => orderOf(windowId), order => order == 'A B C Z', 10000).catch(() => {});
  await t.sleep(2000);
  await t.settle();
  assert.deepStrictEqual([await orderOf(windowId), await orderOf(anotherWindowId)], ['A B C Z', 'Y']);
}

// Firefox remembers only 25 closed tabs. Ones of the restored tree must not be
// left in the list, otherwise they are duplicated by one more undo.
export async function testRestoreClosedTreeWithManyTabs(t) {
  await openSidebar(t);
  const children = Array.from({ length: 30 }, (_, index) => `C${index}`);
  const names = ['R', 'A', ...children, 'Z'];
  const urlOf = name => `${t.origin}/?${name}`;
  await t.openTabs(['R', 'A', ...children.map(name => `  ${name}`), 'Z'].join('\n'), {
    verify: false,
    urls:   Object.fromEntries(names.map(name => [name, urlOf(name)])),
  });
  const namedTabs = async () => (await t.tabs()).filter(tab => tab.url.split('?')[1]);
  await t.waitFor(namedTabs, tabs => tabs.length == names.length && tabs.every(tab => tab.status == 'complete'), 30000);
  await t.sleep(1000);
  await t.command('closeTree', { tabIds: [t.id('A')] });
  await t.waitFor(namedTabs, tabs => tabs.length == 2, 10000);
  await t.settle({ quiet: 1000 });
  await t.api('sessions.restore');
  await t.waitFor(async () => !await isBlocked(t) && (await namedTabs()).length >= names.length, done => done, 30000)
    .catch(() => {}); // assertions below show what is wrong
  await t.sleep(2000);
  await t.settle({ quiet: 1000 });
  const tabs = await namedTabs();
  assert.strictEqual(tabs.map(tab => tab.url.split('?')[1]).join(' '), names.join(' '));
  const nameOf = id => tabs.find(tab => tab.id == id)?.url.split('?')[1];
  assert.deepStrictEqual(
    tabs.filter(tab => nameOf(tab.parentId) == 'A').map(tab => nameOf(tab.id)),
    children
  );
  assert.deepStrictEqual(
    (await t.api('sessions.getRecentlyClosed')).map(session => session.url).filter(url => names.some(name => url == urlOf(name))),
    [],
    'no closed tab of the restored tree must be left'
  );
}
