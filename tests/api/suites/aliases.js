/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// aliases to specify tabs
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

// [base tab, alias, expected tab]
const CASES = [
  ['B', 'current', 'B'],
  ['B', 'active', 'B'],
  ['C', 'parent', 'B'],
  ['A', 'parent', null],
  ['C', 'root', 'A'],
  ['B', 'next', 'C'],
  ['G', 'next', null],
  ['G', 'nextCyclic', 'Z'],
  ['B', 'previous', 'A'],
  ['B', 'prev', 'A'],
  ['Z', 'previous', null],
  ['Z', 'previousCyclic', 'G'],
  ['Z', 'prevCyclic', 'G'],
  ['B', 'nextSibling', 'D'],
  ['D', 'nextSibling', null],
  ['D', 'nextSiblingCyclic', 'B'],
  ['D', 'previousSibling', 'B'],
  ['D', 'prevSibling', 'B'],
  ['B', 'previousSibling', null],
  ['B', 'previousSiblingCyclic', 'D'],
  ['B', 'prevSiblingCyclic', 'D'],
  ['A', 'lastDescendant', 'D'],
];

export async function testAliasOfActiveTab(t, { base, alias, expected }) {
  await t.activate(base);
  assert.strictEqual(await resolve(t, alias), expected);
}
testAliasOfActiveTab.params = Object.fromEntries(CASES.map(([base, alias, expected]) =>
  [`${alias} of ${base}`, { base, alias, expected }]));

export async function testAliasOfSpecifiedTab(t, { base, alias, expected }) {
  await t.activate('E');
  assert.strictEqual(await resolve(t, `${alias}-of-${t.id(base)}`), expected);
}
testAliasOfSpecifiedTab.params = Object.fromEntries(CASES
  .filter(([_base, alias]) => !['current', 'active'].includes(alias))
  .map(([base, alias, expected]) => [`${alias}-of-${base}`, { base, alias, expected }]));

// B is collapsed, so C is invisible
const VISIBLE_CASES = [
  ['B', 'nextVisible', 'D'],
  ['G', 'nextVisible', null],
  ['G', 'nextVisibleCyclic', 'Z'],
  ['D', 'previousVisible', 'B'],
  ['D', 'prevVisible', 'B'],
  ['Z', 'previousVisible', null],
  ['Z', 'previousVisibleCyclic', 'G'],
  ['Z', 'prevVisibleCyclic', 'G'],
];

export async function testVisibleAlias(t, { base, alias, expected, specified }) {
  await t.operate('collapse-tree', { tab: t.id('B') });
  await t.activate(specified ? 'E' : base);
  assert.strictEqual(await resolve(t, specified ? `${alias}-of-${t.id(base)}` : alias), expected);
}
testVisibleAlias.params = Object.fromEntries(VISIBLE_CASES.flatMap(([base, alias, expected]) => [
  [`${alias} of ${base}`, { base, alias, expected }],
  [`${alias}-of-${base}`, { base, alias, expected, specified: true }],
]));

export async function testAllAndNormalVisibles(t) {
  await t.update('Z', { pinned: true });
  await t.operate('collapse-tree', { tab: t.id('B') });
  await t.hide('G');
  await t.activate('A');
  assert.deepStrictEqual(await resolve(t, 'allVisibles'), ['Z', 'A', 'B', 'D', 'E', 'F']);
  assert.deepStrictEqual(await resolve(t, 'normalVisibles'), ['A', 'B', 'D', 'E', 'F']);
  assert.deepStrictEqual(await resolve(t, 'allVisibles', { window: t.windowId }), ['Z', 'A', 'B', 'D', 'E', 'F']);
}

export async function testHighlighted(t, { alias }) {
  await t.activate('B');
  await t.api('tabs.update', t.id('E'), { highlighted: true, active: false });
  await t.settle();
  const result = await t.request('get-light-tree', { tabs: [alias] });
  assert.deepStrictEqual(t.names(result), ['B', 'E']);
}
testHighlighted.params = {
  highlighted:   { alias: 'highlighted' },
  multiselected: { alias: 'multiselected' },
};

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

export async function testStatesFilter(t, { param, expected }) {
  await t.operate('collapse-tree', { tab: t.id('B') });
  const result = await t.request('get-light-tree', { tab: t.id('C'), [param]: ['collapsed'] });
  const another = await t.request('get-light-tree', { tab: t.id('D'), [param]: ['collapsed'] });
  assert.deepStrictEqual([!!result, !!another], expected);
}
testStatesFilter.params = {
  states:    { param: 'states', expected: [true, false] },
  statesNot: { param: 'statesNot', expected: [false, true] },
};
