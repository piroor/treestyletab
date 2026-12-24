/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Prediction of moves by tabs.move(), used to expect tabs.onMoved
import assert from 'assert';
import '../lib/environment.js';

const { applyNativeMoves } = await import('../../../webextensions/background/tabs-move.js');

// Results measured on Firefox 162 and Nightly. Each letter is a tab, and split
// views are in parentheses. "moved" are tabs given to tabs.move(), and "events"
// are tabs notified by tabs.onMoved with their new indices.
export function testApplyNativeMoves({ before, moved, index, after, events }) {
  const ids = [];
  const splitViewIds = new Map();
  let splitViewId = 0;
  for (const [index, unit] of (before.match(/\(..\)|./g)).entries()) {
    const members = unit.replace(/[()]/g, '').split('');
    if (members.length > 1)
      splitViewId = index + 1;
    for (const id of members) {
      ids.push(id);
      splitViewIds.set(id, members.length > 1 ? splitViewId : -1);
    }
  }
  const expected = applyNativeMoves(ids, moved.split(''), index, splitViewIds);
  assert.strictEqual(ids.join(''), after);
  assert.strictEqual(expected.map(move => `${move.id}:${move.index}`).sort().join(' '), events);
}
testApplyNativeMoves.parameters = {
  'a split view forward':
    { before: '_A(BC)DE(FG)H', moved: 'BC', index: 3, after: '_ADBCEFGH', events: 'B:3 C:4' },
  'a split view just after the next tab':
    { before: '_A(BC)DE(FG)H', moved: 'BC', index: 5, after: '_ADEFGBCH', events: 'B:6 C:7' },
  'a split view to the end':
    { before: '_A(BC)DE(FG)H', moved: 'BC', index: -1, after: '_ADEFGHBC', events: 'B:7 C:8' },
  'a split view backward':
    { before: '_ADE(FG)H(CB)', moved: 'FG', index: 1, after: '_FGADEHCB', events: 'F:1 G:2' },
  'two split views forward':
    { before: '_AEH(BC)(FG)D', moved: 'BCFG', index: 3, after: '_AEBCFGHD', events: 'B:3 C:4 F:5 G:6' },
  'a split view reversed':
    { before: '_ADE(FG)H(BC)', moved: 'CB', index: 2, after: '_ACBDEFGH', events: 'B:3 C:2 C:7' },
  'a split view reversed and moved':
    { before: '_ADE(FG)H(BC)', moved: 'CB', index: 4, after: '_ADECBFGH', events: 'B:5 C:4 C:7' },
  'one of a split view forward':
    { before: '_ADEH(CB)(GF)', moved: 'B', index: 4, after: '_ADECBHGF', events: 'B:5 C:4' },
  'one of a split view backward':
    { before: '_ADEH(CB)(GF)', moved: 'B', index: 3, after: '_ADCBEHGF', events: 'B:4 C:3' },
  'a split view forward, reversed one before it':
    { before: '_ADE(FG)H(CB)', moved: 'FG', index: 6, after: '_ADEHCBFG', events: 'F:7 G:8' },
  'a split view reversed and moved backward':
    { before: '_ADEH(CB)(FG)', moved: 'GF', index: 4, after: '_ADEGFHCB', events: 'F:5 G:4 G:7' },
  'tabs of split views from the both directions':
    { before: '_AHD(BC)(FG)E', moved: 'BF', index: 3, after: '_AHBCFGDE', events: 'B:3 C:4 F:5 G:6' },
  'a split view and a tab':
    { before: '_AEH(FG)D(BC)', moved: 'BCE', index: 6, after: '_AHFGBCED', events: 'B:6 C:7 E:7' },
  'a split view and a tab from the both directions':
    { before: '_AH(FG)D(BC)E', moved: 'FGE', index: 4, after: '_AHDFGEBC', events: 'E:6 F:4 G:5' },
  'a tab of each split view':
    { before: '_AHDE(BC)(FG)', moved: 'CG', index: 5, after: '_AHDECBGF', events: 'C:5 G:7' },
  'two split views from the both directions':
    { before: '_AEHD(BC)(FG)', moved: 'FGBC', index: 4, after: '_AEHFGBCD', events: 'B:6 C:7 F:4 G:5' },
  'one of a split view to the position of the other':
    { before: '_ADEH(GF)(CB)', moved: 'C', index: -1, after: '_ADEHGFBC', events: 'B:7' },
  'into a split view':                   { before: '_AB(CD)EFGH', moved: 'F', index: 4, after: '_ABFCDEGH', events: 'F:3' },
  'into a split view forward':           { before: '_AB(CD)EFGH', moved: 'B', index: 3, after: '_ACDBEFGH', events: 'B:4' },
  'a split view unsplit by the request': { before: '_AB(CD)EFGH', moved: 'CGD', index: 1, after: '_CGDABEFH', events: 'C:1 D:3 G:2' },
};
