/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

import assert from 'assert';

const insertAtEnd = t => t.configure({
  insertNewChildAt:            t.k.kINSERT_END,
  insertNewTabFromPinnedTabAt: t.k.kINSERT_END,
});

export async function testAutoFixupForHiddenTabs(t) {
  await t.configure({
    fixupTreeOnTabVisibilityChanged:               true,
    inheritContextualIdentityToNewTabMode:         t.k.kCONTEXTUAL_IDENTITY_DEFAULT,
    inheritContextualIdentityToSameSiteOrphanMode: t.k.kCONTEXTUAL_IDENTITY_DEFAULT,
  });
  // B, C, F and G are in the "Personal" container
  await t.openTabs(`
    A container=0
      B container=1
        C container=1
          D container=0
            E container=0
      F container=1
        G container=1
      H container=0
  `);

  await t.hide('B', 'C', 'F', 'G');
  await t.assertTree([
    'A', 'B', 'B => C', 'A => D', 'A => D => E', 'F', 'F => G', 'A => H',
  ], 'hidden tabs must be detached from the tree');

  await t.show('B', 'C', 'F', 'G');
  await t.assertTree(`
    A
      B
        C
      D
        E
      F
        G
      H
  `, 'shown tabs must be attached to the tree');
}

export async function testCalculateNewTabPositionWithHiddenTabs(t) {
  await insertAtEnd(t);
  await t.openTabs(`
    A
    B active
    C
  `, { verify: false });
  await t.hide('A');
  await t.open('D', { openerTabId: t.id('B'), url: 'about:blank?D', active: false });
  await t.settle();
  await t.assertTree(['B', 'B => D', 'C'], 'new tab must be a child of the opener');
}

export async function testNewTabBeforeHiddenTab(t) {
  await insertAtEnd(t);
  await t.openTabs(`
    A active
    B
    C
      D
        E
    F
    G
  `, { verify: false });
  await t.hide('B', 'F');
  await t.assertTree(`
    A
    B
    C
      D
        E
    F
    G
  `, 'tabs must be initialized with specified structure');

  const assertNewTabOpenedAs = async (previous, base, as) => {
    const expectedIndex = (await t.tab(previous)).index + 1;
    const [newTab] = await t.newTabs(['new'], () => t.send({
      type:    t.k.kCOMMAND_SIMULATE_SIDEBAR_MESSAGE,
      message: { type: t.k.kCOMMAND_NEW_TAB_AS, baseTabId: t.id(base), as },
    }));
    assert.strictEqual(newTab.index, expectedIndex, 'a new tab must be placed before hidden tab');
    await t.activate(base);
    await t.close('new');
  };
  await assertNewTabOpenedAs('A', 'A', t.k.kNEWTAB_OPEN_AS_CHILD);
  await assertNewTabOpenedAs('A', 'A', t.k.kNEWTAB_OPEN_AS_NEXT_SIBLING);
  await assertNewTabOpenedAs('E', 'C', t.k.kNEWTAB_OPEN_AS_CHILD);
  await assertNewTabOpenedAs('E', 'C', t.k.kNEWTAB_OPEN_AS_NEXT_SIBLING);
}

export async function testMoveAttachedTabBeforeHiddenTab(t) {
  await t.openTabs(`
    A active
    B
    C
      D
        E
    F
    G
    H
    I
  `, { verify: false });
  await t.hide('B', 'F');
  await t.assertTree(`
    A
    B
    C
      D
        E
    F
    G
    H
    I
  `, 'tabs must be initialized with specified structure');

  for (const [parent, child] of [['A', 'H'], ['C', 'I']]) {
    await t.send({ type: `treestyletab:api:${t.k.kATTACH}`, parent: t.id(parent), child: t.id(child) });
  }
  await t.settle();

  assert.strictEqual((await t.tab('H')).index, (await t.tab('A')).index + 1, 'first child tab must be placed before hidden tab');
  assert.strictEqual((await t.tab('I')).index, (await t.tab('E')).index + 1, 'new child tab must be placed before hidden tab');
}
