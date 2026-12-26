/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of states of trees, and positions of new tabs.
import assert from 'assert';

// waits and compares values of a property of tabs
async function assertProperties(t, names, property, expected, message) {
  const get = async () => {
    const tabs = await t.tabs();
    return names.map(name => tabs.find(tab => tab.id == t.id(name))[property]);
  };
  assert.deepStrictEqual(await t.waitFor(get, values => String(values) == String(expected)), expected, message);
}

// Opens children of some tabs, with activating the parent.
async function openRelatedTabs(t, { pinned }) {
  // wait until timeout the special timer which prevents grouping of new tabs
  await t.sleep(t.timings.tabBunchesDetectionDelayOnNewWindow);
  await t.configure({
    insertDroppedTabsAt:        t.k.kINSERT_END,
    simulateSelectOwnerOnClose: false,
  });
  const openChildren = async (parent, ...names) => {
    for (const name of names) {
      await t.open(name, { openerTabId: t.id(parent), active: false, url: `about:blank?${name}` });
    }
    await t.settle({ quiet: 150 });
  };
  const waitBunch = async extra => {
    if (pinned)
      await t.sleep(t.timings.tabBunchesDetectionTimeout + extra);
  };

  await t.open('A', { active: true, url: 'about:blank?A', pinned });
  if (pinned) {
    await t.open('O', { active: false, url: 'about:blank?Outer' });
    await waitBunch(250);
  }
  await openChildren('A', 'B', 'C');
  await waitBunch(1000);
  for (const parent of ['B', 'C']) {
    await t.activate(parent);
    await openChildren(parent, `${parent}1`, `${parent}2`);
  }
  await t.activate('A');
  await openChildren('A', 'D', 'E');
  await waitBunch(1000);
  await t.settle();
}

// descendants of the common parent, in expected orders
const ORDERS = {
  reversed:          ['E', 'D', 'C', 'C => C2', 'C => C1', 'B', 'B => B2', 'B => B1'],
  opened:            ['B', 'B => B1', 'B => B2', 'C', 'C => C1', 'C => C2', 'D', 'E'],
  newestParentFirst: ['E', 'D', 'C', 'C => C1', 'C => C2', 'B', 'B => B1', 'B => B2'],
  likeFirefox:       ['D', 'E', 'B', 'B => B1', 'B => B2', 'C', 'C => C1', 'C => C2'],
};
// The parent is "A", or "?" for a group tab.
const under = (parent, order) => ORDERS[order].map(item => `${parent} => ${item}`);

const insertChildTest = (insertAt, autoAttach, order, message) => async t => {
  await t.configure({
    insertNewChildAt:            t.k[`kINSERT_${insertAt}`],
    autoAttachOnOpenedWithOwner: t.k[`kNEWTAB_OPEN_AS_CHILD_${autoAttach}`],
  });
  await openRelatedTabs(t, { pinned: false });
  await t.assertTree(['A', ...under('A', order)], message);
};

const pinnedTest = ([insertChildAt, autoAttach, insertFromPinnedAt], { order, group, outerFirst }, message) => async t => {
  await t.configure({
    insertNewChildAt:              t.k[`kINSERT_${insertChildAt}`],
    autoAttachOnOpenedWithOwner:   t.k[`kNEWTAB_OPEN_AS_CHILD_${autoAttach}`],
    insertNewTabFromPinnedTabAt:   t.k[`kINSERT_${insertFromPinnedAt}`],
    autoGroupNewTabsFromOthers:    false,
    autoGroupNewTabsFromPinned:    group,
    autoGroupNewTabsFromBookmarks: false,
  });
  await openRelatedTabs(t, { pinned: true });
  const children = under(group ? '?' : 'A', order);
  await t.assertTree(outerFirst ? ['A', 'O', ...children] : ['A', ...children, 'O'], message,
                     { by: group ? 'tree' : 'opener' });
};

const NEXT = 'NEXT_TO_LAST_RELATED_TAB';

// The last related tab can have children, or can be moved into another tree.
export async function testOpenNextToLastRelatedTabWithTree(t, { pinned, tree, moveTo, moveToTop, withoutChild, expected }) {
  await t.sleep(t.timings.tabBunchesDetectionDelayOnNewWindow);
  await t.configure({
    autoAttachOnOpenedWithOwner: t.k.kNEWTAB_OPEN_AS_CHILD_NEXT_TO_LAST_RELATED_TAB,
    insertNewTabFromPinnedTabAt: t.k.kINSERT_NEXT_TO_LAST_RELATED_TAB,
    autoGroupNewTabsFromPinned:  false,
    autoGroupNewTabs:            false,
  });
  await t.openTabs(tree, { verify: false });
  const opener = pinned ? 'P' : 'A';
  await t.activate(opener);
  const open = async name => {
    await t.open(name, { openerTabId: t.id(opener), active: false, url: `about:blank?${name}` });
    await t.settle();
  };
  await open('X');
  if (moveTo) {
    await t.send({ type: 'treestyletab:api:attach', parent: t.id(moveTo), child: t.id('X'), insertAfter: t.id(moveTo) });
    await t.settle();
  }
  else if (moveToTop) {
    await t.send({ type: 'treestyletab:api:detach', tab: t.id('X') });
    await t.send({ type: 'treestyletab:api:move-to-start', tab: t.id('X') });
    await t.settle();
  }
  else if (!withoutChild) {
    await t.openTabs(`
      X1 opener=X index=${(await t.tab('X')).index + 1}
    `, { verify: false });
  }
  await open('Y');
  await t.assertTree(expected);
}
testOpenNextToLastRelatedTabWithTree.params = {
  'from a parent': {
    tree: `
      A
      Z
    `,
    expected: `
      A
        X
          X1
        Y
      Z
    `,
  },
  'from a parent with an unrelated child': {
    tree: `
      A
        B
      Z
    `,
    withoutChild: true,
    expected:     `
      A
        X
        Y
        B
      Z
    `,
  },
  'from a parent after the last related tab is moved above it': {
    tree: `
      A
        B
      Z
    `,
    moveToTop: true,
    expected:  `
      X
      A
        Y
        B
      Z
    `,
  },
  'from a pinned tab': {
    pinned: true,
    tree:   `
      P pinned
      A
        B
      Z
    `,
    moveTo:   'A',
    expected: `
      P
      A
        X
        B
      Y
      Z
    `,
  },
};

export async function testInheritMutedState(t) {
  await t.configure({ spreadMutedStateOnlyToSoundPlayingTabs: false });
  await t.openTabs(`
    A
      B
        C
          D
  `);
  const names = ['A', 'B', 'C', 'D'];
  await assertProperties(t, names, 'muted', [false, false, false, false], 'initially all tab must be unmuted');
  await assertProperties(t, names, 'maybeMuted', [false, false, false, false], 'initially all tab must not inherit muted status');

  await t.update('C', { muted: true });
  await assertProperties(t, names, 'muted', [false, false, true, false], 'only muted tab must have muted status');
  await assertProperties(t, names, 'maybeMuted', [true, true, true, false], 'ancestors must inherit "muted" state from descendant');

  await t.update('C', { muted: false });
  await t.collapse('B');
  await t.update('B', { muted: true });
  await assertProperties(t, names, 'muted', [false, true, true, true], 'collapsed descendants must be muted too');

  await t.update('B', { muted: false });
  await assertProperties(t, names, 'muted', [false, false, false, false], 'collapsed descendants must be unmuted too');
}

// https://github.com/piroor/treestyletab/issues/2273
export async function testIgnoreCreatingTabsOnTreeStructureAutoFix(t) {
  await t.configure({ autoGroupNewTabs: false });
  await t.openTabs(`
    A
      B
        C
  `);
  await t.newTabs(['D', 'E'], () => t.openAll([['D', {}], ['E', {}]], { parallel: true }));
  await t.assertTree(`
    A
      B
        C
    D
    E
  `, 'new tabs opened in a time must not be attached');
}

export async function testNearestLoadedTabInTree(t) {
  await t.openTabs(`
    A
    B
      C
        D
      E
        F
          G
        H
          I
        J
          K
      L
        M
    N
  `);
  const names = 'ABCDEFGHIJKLMN'.split('');
  await t.activate('H');
  await t.discard(...names.filter(name => name != 'H' && name != 'N'));
  for (const name of names) {
    await t.send({ type: 'treestyletab:api:expand-tree', tabId: t.id(name) });
  }
  await t.settle();

  const assertNearest = async (property, expected, message) => {
    const actual = await t.waitFor(
      async () => t.nameOf((await t.tab('H'))[property]),
      name => name == expected
    );
    assert.strictEqual(actual, expected, message);
  };
  await assertNearest('nearestLoadedInTree', null, 'No tab should be found');
  await assertNearest('nearestLoadedTab', 'N', 'Next root tab should be found');

  // Loads tabs one by one, with discarding the previous one.
  const loadOneByOne = async (candidates, message) => {
    let last = null;
    for (const name of candidates) {
      await t.apiAll(
        ...(last ? [['tabs.discard', t.id(last)]] : []),
        ['tabs.reload', t.id(name)]
      );
      await t.settle();
      await assertNearest('nearestLoadedInTree', name, `${message} in the tree`);
      await assertNearest('nearestLoadedTab', name, message);
      last = name;
    }
    return last;
  };
  const last = await loadOneByOne(['I', 'J', 'K', 'L'], 'A following loaded tab should be found');
  await t.discard(last, 'N');
  await loadOneByOne(['G', 'F', 'E', 'D', 'C'], 'A preceding loaded tab should be found');
}

export const testInsertNewChildAt_insertAtTop = insertChildTest(
  'END', 'TOP', 'reversed',
  'tabs should be opened in reversed order'
);

export const testInsertNewChildAt_insertAtEnd = insertChildTest(
  'TOP', 'END', 'opened',
  'tabs should be opened in opened order'
);

export const testInsertNewChildAt_nextToLastRelatedTab = insertChildTest(
  'TOP', NEXT, 'likeFirefox',
  'tabs should be ordered like Firefox does'
);

// configs: [insertNewChildAt, autoAttachOnOpenedWithOwner, insertNewTabFromPinnedTabAt]
export const testInsertNewTabFromPinnedTabAt_insertAtTop = pinnedTest(
  ['END', 'END', 'TOP'],
  { order: 'newestParentFirst', group: false }, 'tabs should be placed in reversed order'
);

export const testInsertNewTabFromPinnedTabAt_insertAtEnd = pinnedTest(
  ['TOP', 'END', 'END'],
  { order: 'opened', group: false, outerFirst: true }, 'tabs should be placed in opened order'
);

export const testInsertNewTabFromPinnedTabAt_nextToLastRelatedTab = pinnedTest(
  ['TOP', 'END', NEXT],
  { order: 'likeFirefox', group: false }, 'tabs should be palced like Firefox does'
);

export const testInsertNewTabFromPinnedTabAt_insertAtTop_autoGroup_insertAtTopInTree = pinnedTest(
  ['TOP', 'TOP', 'TOP'],
  { order: 'reversed', group: true }, 'group should be placed at the top'
);

export const testInsertNewTabFromPinnedTabAt_insertAtTop_autoGroup_insertAtEndInTree = pinnedTest(
  ['END', 'END', 'TOP'],
  { order: 'opened', group: true }, 'group should be placed at the top'
);

export const testInsertNewTabFromPinnedTabAt_insertAtTop_autoGroup_insertNextToLastRelatedInTree = pinnedTest(
  [NEXT, NEXT, 'TOP'],
  { order: 'likeFirefox', group: true }, 'group should be placed at the top'
);

export const testInsertNewTabFromPinnedTabAt_insertAtEnd_autoGroup_insertAtTopInTree = pinnedTest(
  ['TOP', 'TOP', 'END'],
  { order: 'reversed', group: true, outerFirst: true }, 'group should be placed at the end'
);

export const testInsertNewTabFromPinnedTabAt_insertAtEnd_autoGroup_insertAtEndInTree = pinnedTest(
  ['END', 'END', 'END'],
  { order: 'opened', group: true, outerFirst: true }, 'group should be placed at the end'
);

export const testInsertNewTabFromPinnedTabAt_insertAtEnd_autoGroup_insertNextToLastRelatednTree = pinnedTest(
  [NEXT, NEXT, 'END'],
  { order: 'likeFirefox', group: true, outerFirst: true }, 'group should be placed at the end'
);

export const testInsertNewTabFromPinnedTabAt_nextToLastRelatedTab_autoGroup_insertAtTopInTree = pinnedTest(
  ['TOP', 'TOP', NEXT],
  { order: 'reversed', group: true }, 'group should be placed at the top'
);

export const testInsertNewTabFromPinnedTabAt_nextToLastRelatedTab_autoGroup_insertAtEndInTree = pinnedTest(
  ['END', 'END', NEXT],
  { order: 'opened', group: true }, 'group should be placed at the top'
);

export const testInsertNewTabFromPinnedTabAt_nextToLastRelatedTab_autoGroup_insertNextToLastRelatedInTree = pinnedTest(
  [NEXT, NEXT, NEXT],
  { order: 'likeFirefox', group: true }, 'group should be placed at the top'
);

// The structure points parents with positions, so closed tabs must not shift them.
export async function testApplyTreeStructureWithClosedTabs(t, { closed, expected }) {
  await t.openTabs(`
    A
    B
    C
    D
    E
  `);
  await t.command('applyTreeStructureWithClosedTabs', {
    tabIds:    t.idsOf(['A', 'B', 'C', 'D', 'E']),
    structure: [-1, 0, 0, 2, 3].map(parent => ({ parent, collapsed: false })),
    closedIds: t.idsOf([closed]),
  });
  await t.settle();
  await t.assertTree(expected);
}
testApplyTreeStructureWithClosedTabs.params = {
  'a child': { closed:   'B', expected: `
    A
      C
        D
          E
  ` },
  'a parent': { closed:   'C', expected: `
    A
      B
    D
      E
  ` },
};

// A tab referred to move tabs can be closed while TST is waiting for something.
export async function testMoveTabsWithClosedReferenceTab(t) {
  const destination = t.windowId;
  await t.openTabs(`
    A
    B
    C
  `);
  t.windowId = await t.openWindow({});
  await t.openTabs('X');
  await t.command('moveTabsWithClosedReference', {
    tabIds:         t.idsOf(['X']),
    windowId:       destination,
    insertBeforeId: t.id('C'),
    insertAfterId:  t.id('A'),
  });
  t.windowId = destination;
  await t.settle();
  assert.deepStrictEqual(
    (await t.tabs()).map(tab => t.nameOf(tab.id)).filter(name => !!name),
    ['A', 'X', 'B']
  );
}

// Tabs which were not duplicated or moved must be forgotten. Otherwise tabs
// opened later are treated as ones opened by TST, and their opener is ignored.
// "A" is in the destination window, and "D" and "E" are in the source.
export async function testNewTabsAfterMoveTabs(t, { sameWindow, duplicate, fail = [], message, closeCopy, failMove, closeBeforeMove, moved }) {
  const destination = t.windowId;
  await t.openTabs('A', { verify: false });
  const source = sameWindow ? destination : await t.openWindow({});
  t.windowId = source;
  await t.openTabs(`
    D index=99
    E index=99
    F index=99
  `, { verify: false });
  t.windowId = destination;
  await t.sleep(t.timings.tabBunchesDetectionDelayOnNewWindow);

  if (fail.length > 0)
    await t.command('failAPICall', { method: 'tabs.duplicate', firstArg: t.idsOf(fail), message });
  if (closeCopy)
    await t.command('closeTabOnAPICall', { method: 'tabs.duplicate', firstArg: t.id(closeCopy), closeResult: true });
  if (failMove)
    await t.command('failAPICall', { method: 'tabs.move' });
  if (closeBeforeMove)
    await t.command('closeTabOnAPICall', { method: 'tabs.move', closeId: t.id(closeBeforeMove) });

  const result = await t.command('moveTabs', { tabIds: t.idsOf(['D', 'E']), windowId: destination, duplicate });
  if (!failMove && !closeBeforeMove)
    assert.strictEqual(result.ids?.length, moved, result.error);
  await t.settle();

  const none = { positioned: 0, orphan: 0, duplicating: 0, duplicatingIds: 0, attached: 0, detached: 0 };
  for (const [windowId, opener] of [[destination, 'A'], [source, sameWindow ? 'A' : 'F']]) {
    assert.deepStrictEqual(await t.command('pendingTabs', { windowId }), none);
    t.windowId = windowId;
    const names = [`${opener}1`, `${opener}2`];
    for (const name of names) {
      await t.open(name, { openerTabId: t.id(opener), active: false, url: `about:blank?${name}` });
      await t.settle();
    }
    await assertProperties(t, names, 'parentId', [t.id(opener), t.id(opener)], `children of ${opener}`);
    if (sameWindow)
      break;
  }
}
testNewTabsAfterMoveTabs.params = (() => {
  const duplicate = true;
  return Object.fromEntries([false, true].flatMap(sameWindow => Object.entries({
    'duplicated':                   { duplicate, moved: 2 },
    'the first one not duplicated': { duplicate, fail: ['D'], moved: 1 },
    'the last one not duplicated':  { duplicate, fail: ['E'], moved: 1 },
    'nothing duplicated':           { duplicate, fail: ['D', 'E'], moved: 0 },
    'an unknown error':             { duplicate, fail: ['D'], message: 'unknown', moved: undefined },
    'a copy closed':                { duplicate, closeCopy: 'D', moved: 1 },
    ...(sameWindow ? {} : {
      'moved':                            { moved: 2 },
      'the movement failed':              { failMove: true },
      'the movement of copies failed':    { duplicate, failMove: true },
      'a tab closed before the movement': { closeBeforeMove: 'D' },
    }),
  }).map(([name, params]) => [`${name}${sameWindow ? ' in the same window' : ''}`, { ...params, sameWindow }])));
})();

// Tabs moved after they are duplicated must not be treated as moved by TST.
export async function testMoveOriginalTabAfterDuplicatedToAnotherWindow(t) {
  const destination = t.windowId;
  const source = await t.openWindow({});
  t.windowId = source;
  await t.openTabs(`
    D index=99
      E index=99
      F index=99
  `);
  await t.command('moveTabs', { tabIds: t.idsOf(['D']), windowId: destination, duplicate: true });
  await t.settle();
  await t.api('tabs.move', t.id('D'), { windowId: destination, index: -1 });
  await t.settle({ quiet: 1000 });
  const tabs = await t.tabs();
  // the first child is promoted, like when it is moved without duplication
  assert.deepStrictEqual(
    ['E', 'F'].map(name => t.nameOf(tabs.find(tab => tab.id == t.id(name)).parentId) || ''),
    ['', 'E']
  );
}

const activeTabNames = async (t, windowId) => (await t.tabs(windowId))
  .filter(tab => tab.states.split(' ').includes('active'))
  .map(tab => t.nameOf(tab.id));

// The moved tab is activated in the new window, and it must not be treated as the
// active tab of the old window. Otherwise tabs in the old window become
// unselectable after the moved tab is closed.
export async function testActiveTabAfterMovedToNewWindow(t, { moved, active, selected, failToGet }) {
  await t.openTabs(`
    A
    B active
    C
  `);
  if (failToGet) // like a tab in a window not exposed to the API yet
    await t.command('failAPICall', { method: 'tabs.get', calledFrom: 'api-tabs-listener.js', message: 'unknown', times: 2 });
  const newWindowId = await t.openWindow({ tabId: t.id(moved) });
  await t.idle();
  assert.deepStrictEqual(await activeTabNames(t, newWindowId), [moved]);
  assert.deepStrictEqual(await activeTabNames(t), [active]);

  await t.api('tabs.remove', t.id(moved));
  await t.idle();
  await t.send({ type: 'treestyletab:api:focus', tab: t.id(selected) });
  await t.settle();
  await t.assertActive(selected);
}
testActiveTabAfterMovedToNewWindow.params = {
  'active tab':                         { moved: 'B', active: 'C', selected: 'A' },
  'inactive tab':                       { moved: 'A', active: 'B', selected: 'C' },
  'tab not exposed to the API for now': { moved: 'A', active: 'B', selected: 'C', failToGet: true },
};

// The only tab of a window is always active there, but it is not activated in the
// destination window.
export async function testActiveTabAfterOnlyTabOfAnotherWindowMoved(t) {
  await t.openTabs(`
    A
    B active
    C
  `);
  const source = await t.openWindow({ url: 'about:blank?X' });
  t.ids.set('X', (await t.tabs(source))[0].id);
  await t.idle();
  await t.api('tabs.move', t.id('X'), { windowId: t.windowId, index: -1 });
  await t.idle();
  assert.deepStrictEqual(await activeTabNames(t), ['B']);

  await t.api('tabs.remove', t.id('X'));
  await t.idle();
  await t.send({ type: 'treestyletab:api:focus', tab: t.id('C') });
  await t.settle();
  await t.assertActive('C');
}

// When the mini window is closed as a window, a blank tab is opened in the original
// window without any event.
// See also: https://bugzilla.mozilla.org/show_bug.cgi?id=2110499
export async function testMiniWindow(t, { operation, returned }) {
  await t.openTabs(`
    A
      B
        C
      D
    E active
  `);
  const oldIds = new Set((await t.tabs()).map(tab => tab.id));
  oldIds.delete(t.id('B'));
  await t.device.miniWindow('open', t.id('B'));
  await t.idle();
  await t.device.miniWindow(operation, t.id('B'));
  await t.settle({ quiet: 1000 });
  await t.idle();

  const newTab = (await t.tabs()).find(tab => !oldIds.has(tab.id));
  assert.strictEqual(!!newTab, returned);
  if (newTab) {
    t.ids.set('B', newTab.id);
    await t.assertTree(`
      A
        B
        C
        D
      E
    `);
  }
  else {
    await t.assertTree(`
      A
        C
        D
      E
    `);
  }
  for (const name of ['D', 'A']) {
    await t.send({ type: 'treestyletab:api:focus', tab: t.id(name) });
    await t.settle();
    await t.assertActive(name);
  }
}
testMiniWindow.params = {
  'closed by the button': { operation: 'close', returned: false },
  'closed as a window':   { operation: 'closeWindow', returned: true },
  'put back':             { operation: 'restore', returned: true },
};

// A tab activated while the moved tab is processed must be kept as the active tab.
export async function testActivateAnotherTabJustAfterMovedTab(t) {
  await t.openTabs(`
    A
    B active
    C
  `);
  const source = await t.openWindow({ url: 'about:blank?X' });
  t.ids.set('X', (await t.tabs(source))[0].id);
  await t.api('tabs.create', { windowId: source, url: 'about:blank?Y', active: false });
  await t.idle();
  await t.command('delayInformationOfNewTabs');
  await t.command('apis', {
    calls: [
      { method: 'tabs.move', args: [t.id('X'), { windowId: t.windowId, index: -1 }] },
      { method: 'tabs.update', args: [t.id('X'), { active: true }] },
      { method: 'tabs.update', args: [t.id('C'), { active: true }] },
    ],
  });
  await t.settle({ quiet: 2000, timeout: 10000 });

  await t.api('tabs.remove', t.id('X'));
  await t.idle();
  await t.send({ type: 'treestyletab:api:focus', tab: t.id('A') });
  await t.settle();
  await t.assertActive('A');
}

// Only the given tabs must be in the new window even if none of them is active.
export async function testOpenNewWindowFromInactiveTabs(t, { duplicate, fail = [], urls }) {
  const source = t.windowId;
  await t.openTabs(`
    A active
    B
    C
  `);
  const allTabs = () => t.command('tabs', {});
  const before = new Set((await allTabs()).map(tab => tab.windowId));
  if (fail.length > 0)
    await t.command('failAPICall', { method: 'tabs.duplicate', firstArg: t.idsOf(fail) });
  const result = await t.command('moveTabs', { tabIds: t.idsOf(['B', 'C']), duplicate });
  assert.strictEqual(result.error, undefined);
  await t.settle({ quiet: 1000 });

  const opened = (await allTabs()).filter(tab => !before.has(tab.windowId));
  const openedWindowIds = [...new Set(opened.map(tab => tab.windowId))];
  t.windows.push(...openedWindowIds);
  assert.deepStrictEqual(
    openedWindowIds.map(id => opened.filter(tab => tab.windowId == id).map(tab => tab.url)),
    urls.map(names => names.map(name => `about:blank?${name}`))
  );
  assert.deepStrictEqual(
    (await t.tabs(source)).map(tab => t.nameOf(tab.id)).filter(name => !!name),
    duplicate ? ['A', 'B', 'C'] : ['A']
  );
}
testOpenNewWindowFromInactiveTabs.params = {
  'moved':                  { urls: [['B', 'C']] },
  'duplicated':             { duplicate: true, urls: [['B', 'C']] },
  'one of them duplicated': { duplicate: true, fail: ['B'], urls: [['C']] },
  'nothing duplicated':     { duplicate: true, fail: ['B', 'C'], urls: [] },
};

// Reopened tabs must be placed (and returned) in the order of original ones.
export async function testReopenedTabsInOrder(t, { behavior, tree, names }) {
  await t.configure({ autoAttachOnDuplicated: t.k[behavior] });
  const all = tree.split('\n').map(line => line.trim()).filter(line => !!line);
  await t.openTabs(tree, { urls: Object.fromEntries(all.map(name => [name, `${t.origin}/?${name}`])) });
  await t.expand('*');
  const ids = await t.command('reopenInContainer', { tabIds: t.idsOf(names), cookieStoreId: 'firefox-container-1' });
  await t.settle();
  const tabs = await t.tabs();
  const nameOf = tab => new URL(tab.url).search.slice(1);
  assert.deepStrictEqual(tabs.filter(tab => ids.includes(tab.id)).map(nameOf), names, 'reopened tabs must be placed in the original order');
  assert.deepStrictEqual(ids.map(id => nameOf(tabs.find(tab => tab.id == id))), names, 'reopened tabs must be returned in the original order');
}
testReopenedTabsInOrder.params = Object.fromEntries(Object.entries({
  'a flat selection':       { tree: 'A\nB\nC\nD\nE', names: ['B', 'C', 'D'] },
  'a whole tree':           { tree: 'A\n  B\n    C\n  D\nE', names: ['A', 'B', 'C', 'D'] },
  'a tree after a sibling': { tree: 'P\n  S\n  A\n    B\n    C\nQ', names: ['A', 'B', 'C'] },
  'children of a parent':   { tree: 'P\n  A\n  B\n  C\nQ', names: ['A', 'B'] },
}).flatMap(([name, params]) => ['kNEWTAB_OPEN_AS_SIBLING', 'kNEWTAB_OPEN_AS_NEXT_SIBLING'].map(behavior =>
  [`${name}: ${behavior == 'kNEWTAB_OPEN_AS_SIBLING' ? 'sibling' : 'next sibling'}`, { ...params, behavior }])));

// Siblings of a pinned tab are placed like next siblings. Copies of pinned tabs
// are not pinned by Firefox, so the last step is done with other pinned tabs.
export async function testSiblingsOfPinnedTabInOrder(t, { behavior }) {
  await t.openTabs(`
    A pinned
    B pinned
    C pinned
    D pinned
    E pinned
  `);
  await t.command('behaveAutoAttachedTabs', { tabIds: t.idsOf(['D', 'E']), baseTabIds: t.idsOf(['A', 'B']), behavior: t.k[behavior] });
  await t.settle();
  const names = new Map([...t.ids].map(([name, id]) => [id, name]));
  assert.strictEqual((await t.tabs()).map(tab => names.get(tab.id)).filter(name => !!name).join(' '), 'A B D E C');
}
testSiblingsOfPinnedTabInOrder.params = {
  'sibling':      { behavior: 'kNEWTAB_OPEN_AS_SIBLING' },
  'next sibling': { behavior: 'kNEWTAB_OPEN_AS_NEXT_SIBLING' },
};
