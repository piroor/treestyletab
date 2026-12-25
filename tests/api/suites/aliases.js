/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Aliases to specify tabs. These check that aliases given via the API are
// resolved with the states of Firefox. Each alias is tested by unit tests.
import assert from 'assert';
import { TREE, nameFirstTab } from '../helpers.js';

// Z (the initial tab), A > (B > C), D, E > F, G
export async function setup(t) {
  await t.openTabs(TREE);
  await nameFirstTab(t);
}

const resolve = async (t, alias, params = {}) => {
  const result = await t.request('get-light-tree', { tab: alias, ...params });
  return Array.isArray(result) ? t.names(result) : result && t.nameOf(result.id);
};

export async function testAliasOfActiveTab(t, { base, alias, expected }) {
  await t.activate(base);
  assert.strictEqual(await resolve(t, alias), expected);
}
testAliasOfActiveTab.params = {
  'parent of C': { base: 'C', alias: 'parent', expected: 'B' },
  'parent of A': { base: 'A', alias: 'parent', expected: null },
};

export async function testAliasOfSpecifiedTab(t) {
  await t.activate('E');
  assert.strictEqual(await resolve(t, `parent-of-${t.id('C')}`), 'B');
}

// B is collapsed, so C is invisible
export async function testVisibleAlias(t, { alias, expected, specified }) {
  await t.operate('collapse-tree', { tab: t.id('B') });
  await t.activate(specified ? 'E' : 'B');
  assert.strictEqual(await resolve(t, specified ? `${alias}-of-${t.id('D')}` : alias), expected);
}
testVisibleAlias.params = {
  'nextVisible of B':     { alias: 'nextVisible', expected: 'D' },
  'previousVisible-of-D': { alias: 'previousVisible', expected: 'B', specified: true },
};

export async function testAllAndNormalVisibles(t) {
  await t.update('Z', { pinned: true });
  await t.operate('collapse-tree', { tab: t.id('B') });
  await t.hide('G');
  await t.activate('A');
  assert.deepStrictEqual(await resolve(t, 'allVisibles'), ['Z', 'A', 'B', 'D', 'E', 'F']);
  assert.deepStrictEqual(await resolve(t, 'normalVisibles'), ['A', 'B', 'D', 'E', 'F']);
  assert.deepStrictEqual(await resolve(t, 'allVisibles', { window: t.windowId }), ['Z', 'A', 'B', 'D', 'E', 'F']);
}

export async function testHighlighted(t) {
  await t.activate('B');
  await t.api('tabs.update', t.id('E'), { highlighted: true, active: false });
  await t.settle();
  const result = await t.request('get-light-tree', { tabs: ['highlighted'] });
  assert.deepStrictEqual(t.names(result), ['B', 'E']);
}

export async function testSenderTab(t) {
  const { tabId, value, error } = await t.helper.command('sendFromTab', {
    windowId: t.windowId,
    message:  { type: 'get-light-tree', tab: 'senderTab' },
  });
  assert.strictEqual(error, undefined);
  assert.strictEqual(value?.id, tabId);
}

export async function testAliasesInArray(t) {
  await t.activate('B');
  const result = await t.request('get-light-tree', { tabs: ['parent', 'current', t.id('G')] });
  assert.deepStrictEqual(t.names(result), ['A', 'B', 'G']);
}

export async function testStatesFilter(t) {
  await t.operate('collapse-tree', { tab: t.id('B') });
  const result = await t.request('get-light-tree', { tab: t.id('C'), states: ['collapsed'] });
  const another = await t.request('get-light-tree', { tab: t.id('D'), states: ['collapsed'] });
  assert.deepStrictEqual([!!result, !!another], [true, false]);
}
