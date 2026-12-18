/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of treatments of new tabs.
import assert from 'assert';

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
