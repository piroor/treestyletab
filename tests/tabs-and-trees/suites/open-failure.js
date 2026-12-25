/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Failures of opening tabs. They must be printed to the error console, and the
// state must be same as if opening of the failed tabs was never requested.
import assert from 'assert';

// Firefox rejects them.
const ILLEGAL_URL = 'data:text/html,illegal';
const MISSING_CONTAINER = 'firefox-container-9999';

export async function setup(t) {
  await t.openTabs(`
    A
    X
    Y
  `);
  await t.command('recordConsoleErrors');
}

const fail = (t, params = {}) => t.command('failAPICall', { method: 'tabs.create', message: 'failure for a test', ...params });

// Nothing is left after a failure: an error is printed, no tab is expected to be
// opened, and a tab opened by others is placed as usual.
const waitForFailure = t => t.waitFor(() => t.command('consoleErrors'),
                                      errors => errors.some(error => error.includes('failed to')), 10000);

async function assertRecovered(t, { errors = 1 } = {}) {
  await t.sleep(1000);
  await t.settle();
  const printed = (await t.command('consoleErrors')).filter(error => error.includes('failed to'));
  assert.strictEqual(printed.length, errors, `errors must be printed: ${printed}`);
  assert.deepStrictEqual(await t.command('openCounters', { windowId: t.windowId }), [0, 0, 0, 0, 0]);
  assert.deepStrictEqual(await t.command('unhandledErrors'), []);
  await t.open('N', { openerTabId: t.id('X'), url: 'about:blank?N', index: 100, active: false });
  await t.settle();
  const newTab = (await t.tabs()).find(tab => tab.id == t.id('N'));
  assert.strictEqual(newTab.parentId, t.id('X'), 'a tab opened by others must be a child of its opener');
}

const urls = async t => (await t.tabs()).map(tab => tab.url.split('?')[1] || t.nameOf(tab.id) || tab.url);

// "debug" is kept between tests, so it must be reverted.
export async function withDebug(t, debug, task) {
  await t.configure({ debug });
  try {
    await task();
  }
  finally {
    await t.configure({ debug: false });
  }
}

export async function testAllFailed(t, { debug }) {
  await withDebug(t, debug, async () => {
    const result = await t.command('openInTabs', { windowId: t.windowId, uris: [ILLEGAL_URL], insertBeforeId: t.id('X') });
    assert(result.error, `it must be rejected: ${JSON.stringify(result)}`);
    assert.strictEqual((await t.tabs()).length, 4); // including the initial tab of the window
    await assertRecovered(t);
  });
}
testAllFailed.params = {
  'normally':          { debug: false },
  'in the debug mode': { debug: true },
};

export async function testSomeFailed(t, { debug, after }) {
  await withDebug(t, debug, async () => {
    const result = await t.command('openInTabs', {
      windowId: t.windowId,
      uris:     ['about:blank?a', ILLEGAL_URL, 'about:blank?b'],
      ...(after ? { insertAfterId: t.id('A') } : { insertBeforeId: t.id('X') }),
    });
    assert.strictEqual(result.ids?.length, 2, JSON.stringify(result));
    await t.settle();
    assert.deepStrictEqual((await urls(t)).slice(1), ['A', 'a', 'b', 'X', 'Y']);
    await assertRecovered(t);
  });
}
testSomeFailed.params = {
  'before a tab':                    { debug: false, after: false },
  'after a tab':                     { debug: false, after: true },
  'before a tab, in the debug mode': { debug: true, after: false },
};

export async function testClosedBeforeTracked(t) {
  await t.command('removeNextCreatedTab');
  const result = await t.command('openInTabs', { windowId: t.windowId, uris: ['about:blank?tst'], insertBeforeId: t.id('X') });
  assert.match(String(result.error), /tab is already closed/);
  await assertRecovered(t);
}

export async function testNewTabCommand(t, { debug }) {
  await withDebug(t, debug, async () => {
    await t.command('newTabAs', { baseTabId: t.id('X'), as: t.k.kNEWTAB_OPEN_AS_CHILD, cookieStoreId: MISSING_CONTAINER });
    await assertRecovered(t);
  });
}
testNewTabCommand.params = {
  'normally':          { debug: false },
  'in the debug mode': { debug: true },
};

export async function testReopenInMissingContainer(t) {
  await assert.rejects(t.command('reopenInContainer', { tabIds: t.idsOf(['X', 'Y']), cookieStoreId: MISSING_CONTAINER }));
  assert.strictEqual((await t.tabs()).length, 4);
  await assertRecovered(t, { errors: 2 });
}

export async function testReopenSomeInContainer(t) {
  await fail(t, { calledFrom: 'tabs-open.js' });
  const reopened = await t.command('reopenInContainer', { tabIds: t.idsOf(['X', 'Y']), cookieStoreId: 'firefox-container-1' });
  assert.strictEqual(reopened.length, 1);
  await assertRecovered(t);
}

export async function testGroupTabs(t) {
  await fail(t, { calledFrom: 'tabs-open.js' });
  const result = await t.command('groupByTST', { tabIds: t.idsOf(['X', 'Y']) });
  assert(result.error, JSON.stringify(result));
  await t.assertTree(`
    A
    X
    Y
  `);
  await assertRecovered(t);
}

export async function testAddNewTabInGroup(t) {
  const groupId = await t.api('tabs.group', { tabIds: t.idsOf(['A']), createProperties: { windowId: t.windowId } });
  await t.settle();
  await fail(t, { calledFrom: 'tabs-open.js' });
  await t.send({ type: t.k.kCOMMAND_INVOKE_NATIVE_TAB_GROUP_MENU_PANEL_COMMAND, command: 'addNewTabInGroup', groupId, windowId: t.windowId });
  await assertRecovered(t);
}

export async function testSaveAndCloseGroup(t, { failed }) {
  // the group contains all tabs of the window, so a tab to keep the window is
  // opened at first
  const tabIds = (await t.tabs()).map(tab => tab.id);
  const groupId = await t.api('tabs.group', { tabIds: failed == 'the temporary tab' ? [t.id('A')] : tabIds, createProperties: { windowId: t.windowId } });
  await t.settle();
  await fail(t, { calledFrom: failed == 'the temporary tab' ? 'commands.js' : 'tabs-open.js' });
  await t.send({ type: t.k.kCOMMAND_INVOKE_NATIVE_TAB_GROUP_MENU_PANEL_COMMAND, command: 'saveAndCloseGroup', groupId, windowId: t.windowId });
  await t.sleep(1500);
  await t.settle();
  assert.deepStrictEqual((await t.tabs()).map(tab => tab.id), tabIds, 'the group must be kept');
  await assertRecovered(t);
}
testSaveAndCloseGroup.params = {
  'the tab to keep the window': { failed: 'the tab to keep the window' },
  'the temporary tab':          { failed: 'the temporary tab' },
};

export async function testOpenBookmarks(t, { failed, expected }) {
  await t.device.grantPermissions(['bookmarks']);
  await fail(t, { urlIncludes: `?bookmark${failed}`, calledFrom: 'tabs-open.js' });
  await t.command('openAllBookmarks', { urls: [0, 1, 2].map(index => `${t.origin}/?bookmark${index}`) });
  await t.settle();
  const tabs = (await t.tabs()).filter(tab => tab.url.includes('?bookmark'));
  const nameOf = id => tabs.find(tab => tab.id == id)?.url.split('?bookmark')[1] || '-';
  assert.deepStrictEqual(tabs.map(tab => `${nameOf(tab.parentId)} => ${nameOf(tab.id)}`), expected);
  await assertRecovered(t);
}
testOpenBookmarks.params = {
  'the root':       { failed: 0, expected: ['- => 1', '- => 2'] },
  'a child':        { failed: 1, expected: ['- => 0', '0 => 2'] },
  'the last child': { failed: 2, expected: ['- => 0', '0 => 1'] },
};

// A tree given to be opened with the structure of another one is opened partially.
export async function testImportTabs(t, { failed, times, expected, errors }) {
  await t.command('failAPICall', { method: 'tabs.create', urlIncludes: failed, message: 'failure for a test', times });
  await t.send({
    type:                t.k.kCOMMAND_PERFORM_TABS_DRAG_DROP,
    windowId:            t.windowId,
    destinationWindowId: t.windowId,
    items:               [0, 1, 2].map(index => ({ type: 'tab', url: `about:blank?import${index}`, pinned: false, windowId: t.windowId, groupId: -1, incognito: false })),
    structure:           [-1, 0, 1],
    groupId:             -1,
    allowedActions:      t.k.kDRAG_BEHAVIOR_MOVE,
    import:              true,
  });
  await t.sleep(2000);
  await t.settle();
  const tabs = (await t.tabs()).filter(tab => tab.url.includes('?import'));
  const nameOf = id => tabs.find(tab => tab.id == id)?.url.split('?')[1] || '-';
  assert.deepStrictEqual(tabs.map(tab => `${nameOf(tab.parentId)} => ${nameOf(tab.id)}`), expected);
  await assertRecovered(t, { errors });
}
testImportTabs.params = {
  // each tab is tried twice: with the URL and with a blank page
  'one failed': { failed: '?import1', times: 2, errors: 1, expected: ['- => import0', 'import0 => import2'] },
  'all failed': { failed: '?import', times: 6, errors: 3, expected: [] },
};

export async function testReplaceClosedParentWithGroup(t) {
  const behavior = t.k.kPARENT_TAB_OPERATION_BEHAVIOR_REPLACE_WITH_GROUP_TAB;
  await t.configure({
    closeParentBehaviorMode:                     t.k.kPARENT_TAB_OPERATION_BEHAVIOR_MODE_CUSTOM,
    closeParentBehavior_insideSidebar_expanded:  behavior,
    closeParentBehavior_outsideSidebar_expanded: behavior,
    closeParentBehavior_noSidebar_expanded:      behavior,
  });
  await t.openTabs(`
    P
      Q
      R
  `);
  await fail(t, { calledFrom: 'tabs-open.js' });
  await t.close('P');
  await t.sleep(1000);
  await t.assertTree(`
    Q
    R
  `);
  await assertRecovered(t);
}

export async function testGroupTabsFromPinnedOpener(t) {
  await t.configure({ autoGroupNewTabsFromPinned: true });
  await t.openTabs(`
    P pinned
  `);
  await t.sleep(t.environment?.timings?.tabBunchesDetectionDelayOnNewWindow || 5000);
  await fail(t, { urlIncludes: 'group-tab' }); // only once, to catch retries
  await t.openAll(['Q', 'R'].map(name => [name, { openerTabId: t.id('P'), url: `about:blank?${name}`, active: false }]), { parallel: true });
  await waitForFailure(t);
  await t.settle();
  assert(!(await t.tabs()).some(tab => tab.url.includes('group-tab')));
  await assertRecovered(t);
  // They are not grouped again with tabs opened later.
  await t.openAll(['S', 'T'].map(name => [name, { openerTabId: t.id('P'), url: `about:blank?${name}`, active: false }]), { parallel: true });
  const tabs = await t.waitFor(() => t.tabs(), tabs => tabs.some(tab => tab.url.includes('group-tab')), 10000);
  await t.settle();
  const group = tabs.find(tab => tab.url.includes('group-tab'));
  const grouped = (await t.tabs()).filter(tab => tab.parentId == group.id).map(tab => tab.id);
  assert.deepStrictEqual(grouped.map(id => t.nameOf(id)).sort(), ['S', 'T']);
}

// Children gathered before grouping are placed back, without breaking the tree
// of the other opener.
export async function testGroupTabsFromPinnedOpenersPartially(t, { failed, order }) {
  await t.configure({
    autoGroupNewTabsFromPinned:  true,
    insertNewTabFromPinnedTabAt: t.k.kINSERT_NO_CONTROL, // to be gathered on grouping
  });
  await t.openTabs(`
    P1 pinned
    P2 pinned
  `);
  await t.sleep(t.environment?.timings?.tabBunchesDetectionDelayOnNewWindow || 5000);
  await fail(t, { urlIncludes: `about%3Ablank%3F${failed}` });
  await t.openAll(order.split(' ').map(name => [name, name.startsWith('Q') ? 'P1' : 'P2']).map(([name, opener]) => [name, { openerTabId: t.id(opener), url: `about:blank?${name}`, active: false }]), { parallel: false });
  await waitForFailure(t);
  await t.settle({ quiet: 500 });
  await t.assertValidTree();
  const tabs = await t.tabs();
  const groups = tabs.filter(tab => tab.url.includes('group-tab'));
  assert.strictEqual(groups.length, 1, 'only one group must be made');
  const grouped = tabs.filter(tab => tab.parentId == groups[0].id).map(tab => t.nameOf(tab.id));
  assert(['Q1,Q2', 'R1,R2'].includes(grouped.join()), `grouped tabs: ${grouped}`);
  await assertRecovered(t);
}

testGroupTabsFromPinnedOpenersPartially.params = Object.fromEntries(['P1', 'P2'].flatMap(failed => ['Q1 R1 Q2 R2', 'R1 Q1 R2 Q2'].map(order => [`${failed} failed: ${order}`, { failed, order }])));

export async function testPinParentWithChildren(t) {
  await t.configure({ autoGroupNewTabsFromPinned: true });
  await t.openTabs(`
    P
      Q
      R
  `);
  await fail(t, { urlIncludes: 'group-tab' });
  await t.update('P', { pinned: true });
  await t.sleep(1000);
  await t.settle();
  // like when tabs from pinned tabs are not grouped: the first child is promoted
  await t.assertTree(`
    Q
      R
  `);
  assert(!(await t.tabs()).some(tab => tab.url.includes('group-tab')));
  await assertRecovered(t);
}

export async function testRecreateClosedTabs(t) {
  const names = ['A1', 'B1', 'C1', 'D1'];
  await t.openTabs(`
    R
    A1
      B1
      C1
        D1
  `, { urls: Object.fromEntries(['R', ...names].map(name => [name, `${t.origin}/?${name}`])) });
  await t.sleep(1500); // to record the tabs as closed ones
  await t.command('closeTree', { tabIds: [t.id('A1')] });
  await t.sleep(2000);
  await t.settle();
  await t.command('recordConsoleErrors');
  await t.command('hideRecentlyClosed');
  await fail(t, { urlIncludes: '?C1', calledFrom: 'tabs-open.js' });
  await t.api('sessions.restore');
  await t.waitFor(() => t.tabs(), tabs => tabs.some(tab => tab.url.endsWith('?D1')), 10000);
  await t.settle({ quiet: 1000 });
  const tabs = (await t.tabs()).filter(tab => /[ABCD]1$/.test(tab.url));
  const nameOf = id => tabs.find(tab => tab.id == id)?.url.split('?')[1] || '-';
  assert.deepStrictEqual(tabs.map(tab => `${nameOf(tab.parentId)} => ${nameOf(tab.id)}`), ['- => A1', 'A1 => B1', 'A1 => D1']);
  await assertRecovered(t);
}

// A tab to be reopened in the inherited container is kept, when it cannot be
// reopened.
export async function testInheritContainer(t) {
  await t.configure({
    inheritContextualIdentityToNewTabMode: t.k.kCONTEXTUAL_IDENTITY_FROM_PARENT,
    autoAttachOnNewTabCommand:             t.k.kNEWTAB_OPEN_AS_CHILD,
  });
  await t.open('parent', { cookieStoreId: 'firefox-container-1', active: true });
  await t.settle();
  await fail(t, { calledFrom: 'tabs-open.js' });
  await t.open('original', { cookieStoreId: 'firefox-default', active: true });
  await t.sleep(2000);
  await t.settle();
  const original = await t.tab('original');
  assert.strictEqual(original.parentId, t.id('parent'), 'the original tab must be kept as a child');
  await assertRecovered(t);
}
