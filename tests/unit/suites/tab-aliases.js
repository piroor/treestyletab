/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Aliases to specify tabs via the API, resolved by getTargetTabs()
import assert from 'assert';
import { openWindow, closeAllWindows } from '../lib/tabs.js';

const TSTAPI = await import('../../../webextensions/common/tst-api.js');

export function tearDown() {
  closeAllWindows();
}

// Resolves an alias in a window where "active" is the active tab, and returns
// names of found tabs.
async function resolve(definition, active, query, { sender, ...message } = {}) {
  const { windowId, tabs, namesOf } = openWindow(definition.replace(new RegExp(`^( *${active})\\b`, 'm'), '$1 active'));
  globalThis.browser.windows.getLastFocused = async () => ({ id: windowId });
  const found = await TSTAPI.getTargetTabs({
    ...message,
    ...(typeof query == 'function' ? query(tabs) : { tab: query }),
  }, sender?.(tabs));
  return namesOf(found);
}

const TREE = `
  Z
  A
    B
      C
    D
  E
    F
  G
`;

// [base tab, alias, expected tab]
const CASES = [
  ['B', 'current', 'B'],
  ['B', 'active', 'B'],
  ['C', 'parent', 'B'],
  ['A', 'parent', ''],
  ['C', 'root', 'A'],
  ['B', 'next', 'C'],
  ['G', 'next', ''],
  ['G', 'nextCyclic', 'Z'],
  ['B', 'previous', 'A'],
  ['B', 'prev', 'A'],
  ['Z', 'previous', ''],
  ['Z', 'previousCyclic', 'G'],
  ['Z', 'prevCyclic', 'G'],
  ['B', 'nextSibling', 'D'],
  ['D', 'nextSibling', ''],
  ['D', 'nextSiblingCyclic', 'B'],
  ['D', 'previousSibling', 'B'],
  ['D', 'prevSibling', 'B'],
  ['B', 'previousSibling', ''],
  ['B', 'previousSiblingCyclic', 'D'],
  ['B', 'prevSiblingCyclic', 'D'],
  ['A', 'lastDescendant', 'D'],
  ['B', 'nextSiblingCyclic', 'D'],
  ['D', 'previousSiblingCyclic', 'B'],
];

export async function testAliasOfActiveTab({ base, alias, expected }) {
  assert.strictEqual(await resolve(TREE, base, alias), expected);
}
testAliasOfActiveTab.parameters = Object.fromEntries(CASES.map(([base, alias, expected]) =>
  [`${alias} of ${base}`, { base, alias, expected }]));

export async function testAliasOfSpecifiedTab({ base, alias, expected }) {
  assert.strictEqual(await resolve(TREE, 'E', tabs => ({ tab: `${alias}-of-${tabs[base].id}` })), expected);
}
testAliasOfSpecifiedTab.parameters = Object.fromEntries(CASES
  .filter(([_base, alias]) => !['current', 'active'].includes(alias))
  .map(([base, alias, expected]) => [`${alias}-of-${base}`, { base, alias, expected }]));

const COLLAPSED_TREE = `
  Z
  A
    B subtree-collapsed
      C collapsed
    D
  E
    F
  G
`;

// B is collapsed, so C is invisible
const VISIBLE_CASES = [
  ['B', 'nextVisible', 'D'],
  ['G', 'nextVisible', ''],
  ['G', 'nextVisibleCyclic', 'Z'],
  ['D', 'previousVisible', 'B'],
  ['D', 'prevVisible', 'B'],
  ['Z', 'previousVisible', ''],
  ['Z', 'previousVisibleCyclic', 'G'],
  ['Z', 'prevVisibleCyclic', 'G'],
];

export async function testVisibleAlias({ base, alias, expected, specified }) {
  assert.strictEqual(await resolve(COLLAPSED_TREE, specified ? 'E' : base, specified ? tabs => ({ tab: `${alias}-of-${tabs[base].id}` }) : alias), expected);
}
testVisibleAlias.parameters = Object.fromEntries(VISIBLE_CASES.flatMap(([base, alias, expected]) => [
  [`${alias} of ${base}`, { base, alias, expected }],
  [`${alias}-of-${base}`, { base, alias, expected, specified: true }],
]));

export async function testAllAndNormalVisibles({ alias, windowId, expected }) {
  const tree = `
    Z pinned
    A
      B subtree-collapsed
        C collapsed
      D
    E
      F
    G hidden
  `;
  assert.strictEqual(await resolve(tree, 'A', windowId ? tabs => ({ tab: alias, window: tabs.A.windowId }) : alias), expected);
}
testAllAndNormalVisibles.parameters = {
  'all':               { alias: 'allVisibles', expected: 'Z A B D E F' },
  'normal':            { alias: 'normalVisibles', expected: 'A B D E F' },
  'all of the window': { alias: 'allVisibles', windowId: true, expected: 'Z A B D E F' },
};

export async function testHighlighted({ alias }) {
  const tree = TREE.replace('E', 'E highlighted').replace('B', 'B highlighted');
  assert.strictEqual(await resolve(tree, 'B', () => ({ tabs: [alias] })), 'B E');
}
testHighlighted.parameters = {
  'highlighted':   { alias: 'highlighted' },
  'multiselected': { alias: 'multiselected' },
};

export async function testSenderTab() {
  assert.strictEqual(await resolve(TREE, 'A', 'senderTab', { sender: tabs => ({ id: globalThis.browser.runtime.id, tab: { id: tabs.D.id } }) }), 'D');
}

export async function testAliasesInArray() {
  assert.strictEqual(await resolve(TREE, 'B', tabs => ({ tabs: ['parent', 'current', tabs.G.id] })), 'A B G');
}

export async function testStatesFilter({ param, expected }) {
  const found = [];
  for (const name of ['C', 'D']) {
    found.push(await resolve(COLLAPSED_TREE, 'A', tabs => ({ tab: tabs[name].id }), { [param]: ['collapsed'] }));
    closeAllWindows();
  }
  assert.deepStrictEqual(found, expected);
}
testStatesFilter.parameters = {
  'states':    { param: 'states', expected: ['C', ''] },
  'statesNot': { param: 'statesNot', expected: ['', 'D'] },
};
