/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of treatments of new tabs.
import assert from 'assert';
import http from 'http';

// wait until timeout the special timer which prevents grouping of new tabs
export const setup = t => t.sleep(t.timings.tabBunchesDetectionDelayOnNewWindow);

const newTabAs = (t, base, as) => t.send({
  type:    t.k.kCOMMAND_SIMULATE_SIDEBAR_MESSAGE,
  message: { type: t.k.kCOMMAND_NEW_TAB_AS, baseTabId: t.id(base), as },
});

export async function testInheritContainerFromAutoAttachedParent(t) {
  await t.configure({
    inheritContextualIdentityToNewTabMode: t.k.kCONTEXTUAL_IDENTITY_FROM_PARENT,
    autoAttachOnNewTabCommand:             t.k.kNEWTAB_OPEN_AS_CHILD,
  });
  await t.open('parent', { cookieStoreId: 'firefox-container-1' });
  let originalId;
  const [newTab] = await t.newTabs(['reopened'], async () => {
    originalId = (await t.open('original', { cookieStoreId: 'firefox-default' })).id;
    await t.waitUntilClosed([originalId]);
  });
  assert.deepStrictEqual(
    { parent: newTab.openerTabId, container: newTab.cookieStoreId },
    { parent: t.id('parent'), container: 'firefox-container-1' },
    'a new tab implicitly attached to the active tab must inherit the contianer of the old active tab, and there must not be any needless group tab to group the original tab and the reopened tab.'
  );
  assert.notStrictEqual(newTab.id, originalId, 'the new tab must be reopened');
}

export async function testDoNotInheritContainerFromExplicitParent(t) {
  await t.configure({ inheritContextualIdentityToNewTabMode: t.k.kCONTEXTUAL_IDENTITY_FROM_PARENT });
  await t.open('parent', { cookieStoreId: 'firefox-container-1' });
  const [newTab] = await t.newTabs(['child'], () =>
    t.open('child', { cookieStoreId: 'firefox-default', openerTabId: t.id('parent') }));
  assert.deepStrictEqual(
    { parent: newTab.openerTabId, container: newTab.cookieStoreId },
    { parent: t.id('parent'), container: 'firefox-default' },
    'a new tab explicitly attached to the active tab must not inherit the contianer of the old active tab.'
  );
}

export async function testTryToOpenUnpinnedTabBeforePinnedTab(t) {
  await t.configure({ autoAttachOnNewTabCommand: t.k.kNEWTAB_OPEN_AS_NEXT_SIBLING });
  await t.openTabs(`
    A pinned active
    B pinned
  `, { verify: false });
  const [newTab] = await t.newTabs(['new'], () => newTabAs(t, 'A', t.k.kNEWTAB_OPEN_AS_NEXT_SIBLING));
  assert.strictEqual(newTab.index, 2, 'a new tab must be placed after pinned tabs');
}

async function openAsNextRoot(t, base, sidebar) {
  if (sidebar) {
    await t.newTabs(['X'], () => newTabAs(t, base, t.k.kNEWTAB_OPEN_AS_NEXT_ROOT));
  }
  else {
    await t.configure({ autoAttachOnNewTabCommand: t.k.kNEWTAB_OPEN_AS_NEXT_ROOT });
    await t.open('X');
  }
  await t.idle();
}

export async function testOpenAsNextRoot(t, { base, sidebar }) {
  await t.openTabs(`
    A
      B
        C
      D
    E
      F
      G
  `);
  await t.activate(base);
  await openAsNextRoot(t, base, sidebar);
  const first = ['A', 'A => B', 'A => B => C', 'A => D'];
  const last  = ['E', 'E => F', 'E => G'];
  await t.assertTree(base == 'F' ? [...first, ...last, 'X'] : [...first, 'X', ...last]);
}
testOpenAsNextRoot.params = {
  'from a root':                   { base: 'A' },
  'from a grandchild':             { base: 'C' },
  'from a child in the last tree': { base: 'F' },
  'from the sidebar':              { base: 'C', sidebar: true },
};

export async function testOpenAsNextRootAfterSplitView(t) {
  await t.openTabs(`
    A
      B
      C
    D
  `);
  await t.split('B', 'C');
  await openAsNextRoot(t, 'C', true);
  await t.assertSplits(['B C']);
  await t.assertTree(['A', 'A => B', 'C', 'X', 'D']);
}

export async function testOpenAsNextRootWithPinnedTabs(t, { sidebar }) {
  await t.openTabs(`
    P pinned active
    Q pinned
    A
  `);
  await t.configure({
    autoGroupNewTabsFromPinned:  false,
    insertNewTabFromPinnedTabAt: t.k.kINSERT_END,
  });
  await openAsNextRoot(t, 'P', sidebar);
  const tab = await t.tab('X');
  assert.strictEqual(tab.pinned, false);
  assert.strictEqual(tab.index, 2);
  await t.open('link', { url: 'about:blank?link', openerTabId: t.id('P'), active: false });
  await t.idle();
  await t.assertTree(['P', 'Q', 'X', 'A', 'link']);
}
testOpenAsNextRootWithPinnedTabs.params = {
  'by the new tab command': {},
  'from the sidebar':       { sidebar: true },
};

export async function testOpenAsNextRootWithoutOpener(t) {
  await t.openTabs(`
    A
      B active
      C
    D
  `);
  await t.configure({
    autoAttachOnAnyOtherTrigger:    t.k.kNEWTAB_OPEN_AS_NEXT_ROOT,
    autoAttachOnOpenedFromExternal: t.k.kNEWTAB_OPEN_AS_NEXT_ROOT,
    autoAttachOnOpenedWithOwner:    t.k.kNEWTAB_OPEN_AS_CHILD_END,
  });
  await t.open('X', { url: 'about:blank?X', active: false });
  await t.settle();
  await t.open('link', { url: 'about:blank?link', openerTabId: t.id('B'), active: false });
  await t.idle();
  await t.assertTree(['A', 'A => B', 'A => B => link', 'A => C', 'X', 'D']);
}

export async function testOpenAsNextRootOnSameSite(t) {
  let release;
  const ready = new Promise(resolve => { release = resolve; });
  const server = http.createServer(async (request, response) => {
    if (request.url == '/X')
      await ready;
    response.writeHead(200, { 'Content-Type': 'text/html' });
    response.end(`<title>${request.url}</title>`);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = name => `http://127.0.0.1:${server.address().port}/${name}`;
    await t.openTabs(`
      A
        B active
        C
      D
    `, { urls: { B: url('B') } });
    await t.configure({
      autoAttachOnAnyOtherTrigger: t.k.kNEWTAB_OPEN_AS_NEXT_ROOT,
      autoAttachSameSiteOrphan:    t.k.kNEWTAB_OPEN_AS_CHILD_END,
    });
    await t.open('X', { url: url('X'), active: false });
    await t.idle();
    release();
    await t.waitLoaded();
    await t.idle();
    await t.assertTree(['A', 'A => B', 'A => C', 'X', 'D']);
  }
  finally {
    release();
    server.closeAllConnections();
    server.close();
  }
}

export async function testReopenedWithPositionByAnotherAddonImmediatelyWhileCreating(t) {
  await t.configure({
    insertNewChildAt:            t.k.kINSERT_END,
    insertNewTabFromPinnedTabAt: t.k.kINSERT_END,
  });
  await t.openTabs(`
    A active
    B
  `, { verify: false });

  // Simulation of a feature of something another addon which reopens a new tab
  // with different container immediately, like Firefox Multi-Account Containers.
  await t.open('C', { url: 'about:blank?newchild', openerTabId: t.id('A'), index: 2, active: true });
  // wait until the tab is attached by TST
  const attached = await t.waitFor(() => t.tab('C'), tab => !!tab.parentId, 1000);
  assert(attached.parentId, 'the new tab must be attached');
  await t.assertTree(['A', 'A => C', 'B'], 'tabs must be initialized with specified structure');

  // Firefox Multi-Account Containers reopens a new tab with different container
  // with a blocking listener for "browser.webRequest.onBeforeRequest". TST
  // doesn't have a permission to simulate that, so instead we wait until the
  // new tab is loaded.
  const url = `${t.origin}/resources/ui-color.css`;
  await t.open('reopened', { url, index: 2 });
  await t.waitFor(() => t.tab('reopened'), tab => tab.url == url, 5000);
  await t.close('C');

  await t.assertTree(`
    A
      reopened
    B
  `, 'reopened tab must be attached from its position');
}

export async function testTitlesOfNewTabsInLanguagesOfFirefox(t) {
  const titlesFor = language => t.command('callModule', { module: '/common/new-tab-titles.js', name: 'getNewTabTitles', args: [language] });
  assert.deepStrictEqual(await titlesFor('fr'), ['Nouvel onglet', 'Nouvel onglet privé']);
  assert.deepStrictEqual(await titlesFor('fr-FR'), await titlesFor('fr'), 'the language without region must be used as the fallback');
  assert.deepStrictEqual(await titlesFor('x-unknown'), []);
}

// Titles of Firefox are used even if the user defines other titles.
export async function testDetectNewTabWithCustomizedTitles(t) {
  await t.configure({
    autoAttachOnNewTabCommand:                     t.k.kNEWTAB_OPEN_AS_CHILD,
    guessNewOrphanTabAsOpenedByNewTabCommandTitle: 'custom title',
    guessNewOrphanTabAsOpenedByNewTabCommandUrl:   'about:unused',
  });
  await t.openTabs(`
    A active
    B
  `);
  const [newTab] = await t.newTabs(['new'], () => t.open('new'));
  assert.strictEqual(newTab.openerTabId, t.id('A'), 'the new tab must be detected with its title');
}
