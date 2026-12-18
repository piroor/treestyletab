/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Sharing of identical favicon strings.
// Identity of strings is not observable in JavaScript, so sharing is verified
// with the size of the pool: the value of the same string is not added again.
import assert from 'assert';
import { TabsStore, openWindow, closeAllWindows } from '../lib/tabs.js';

const { internFavIcon, prune, getPoolSize } = await import('../../../webextensions/common/favicon-pool.js');

const sameValueInAnotherString = string => (' ' + string).slice(1);

export function setUp() {
  prune();
}

export function tearDown() {
  closeAllWindows();
  prune();
}

export function testSameValue() {
  const first = internFavIcon(sameValueInAnotherString('data:image/png;base64,AAAA'));
  const second = internFavIcon(sameValueInAnotherString('data:image/png;base64,AAAA'));
  assert.strictEqual(second, first);
  assert.strictEqual(getPoolSize(), 1);
}

export function testIgnoredValues() {
  assert.strictEqual(internFavIcon(''), '');
  assert.strictEqual(internFavIcon(null), null);
  assert.strictEqual(internFavIcon(undefined), undefined);
  assert.strictEqual(getPoolSize(), 0);
}

export function testPruneUnusedValues() {
  const w = openWindow('A\nB');
  const a = w.tabs.A;
  a.favIconUrl = internFavIcon('data:image/png;base64,USED');
  internFavIcon('data:image/png;base64,UNUSED');
  assert.strictEqual(getPoolSize(), 2);

  prune();
  assert.strictEqual(getPoolSize(), 1);
  // The pool still gives the same value for the used one, without growing.
  assert.strictEqual(internFavIcon(sameValueInAnotherString(a.favIconUrl)), a.favIconUrl);
  assert.strictEqual(getPoolSize(), 1);
  assert.strictEqual(TabsStore.tabs.get(a.id), a);
}
