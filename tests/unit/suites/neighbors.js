/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Getters of tabs finding other tabs: Tab.prototype.nextTab and so on
import assert from 'assert';
import { Constants, openWindow, closeAllWindows } from '../lib/tabs.js';

export function tearDown() {
  closeAllWindows();
}

const DEFINITION = `
  A pinned
  B pinned
  C
    D hidden
    E discarded
  F subtree-collapsed
    G collapsed
  H creating
  I
`;

// expected results for each tab, in the order of the definition
const NEIGHBORS = {
  nextTab:                                   'B C E E F G H I -',
  previousTab:                               '- A B C C E F G H',
  unsafeNextTab:                             'B C D E F G H I -',
  unsafePreviousTab:                         '- A B C D E F G H',
  nearestCompletelyOpenedNormalFollowingTab: 'C C D E F G I I -',
  nearestCompletelyOpenedNormalPrecedingTab: '- - - C D E F G G',
  nearestVisibleFollowingTab:                'B C E E F H H I -',
  nearestVisiblePrecedingTab:                '- A B C C E F F H',
  unsafeNearestExpandedFollowingTab:         'B C D E F H H I -',
  unsafeNearestExpandedPrecedingTab:         '- A B C D E F F H',
  nearestFollowingRootTab:                   'B C F F F H H I -',
  nextSiblingTab:                            'B - F E - H - I -',
  previousSiblingTab:                        '- A B - D C - F H',
};

export function testNeighbors(getter) {
  const w = openWindow(DEFINITION);
  const actual = Object.values(w.tabs)
    .map(tab => w.nameOf(tab.$TST[getter]) || '-')
    .join(' ');
  assert.strictEqual(actual, NEIGHBORS[getter]);
}
testNeighbors.parameters = Object.fromEntries(Object.keys(NEIGHBORS).map(getter => [getter, getter]));

export function testNearestLoadedTab() {
  const w = openWindow(`
    A
    B discarded
    C discarded
    D
  `);
  assert.strictEqual(w.nameOf(w.tabs.B.$TST.nearestLoadedTab), 'D');
  assert.strictEqual(w.nameOf(w.tabs.D.$TST.nearestLoadedTab), 'A');
}

export function testNearestLoadedSiblingTab() {
  const w = openWindow(`
    P
      A
      B
      C discarded
        D
      E
      F discarded
    G
  `);
  const found = name => w.nameOf(w.tabs[name].$TST.nearestLoadedSiblingTab);
  assert.strictEqual(found('B'), 'E', 'the following sibling, not a descendant');
  assert.strictEqual(found('E'), 'B', 'the preceding sibling');
  assert.strictEqual(found('F'), 'E');
  assert.strictEqual(found('G'), null, 'a root tab has no sibling to be found');
}

export function testNeighborsAfterRemoved() {
  const w = openWindow(`
    A
    B
    C
  `);
  w.tabs.B.$TST.addState(Constants.kTAB_STATE_REMOVING);
  assert.strictEqual(w.nameOf(w.tabs.A.$TST.nextTab), 'C');
  assert.strictEqual(w.nameOf(w.tabs.C.$TST.previousTab), 'A');
}


// Compares results with ones of simple implementations, for many trees made
// randomly with fixed seeds.
function randomSource(seed) {
  return () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
}

function randomDefinition(random, length) {
  const pinnedCount = Math.floor(random() * 3);
  let level = 0;
  return Array.from({ length }, (_value, index) => {
    const pinned = index < pinnedCount;
    level = pinned || index == pinnedCount ? 0 : Math.floor(random() * (level + 2));
    const options = pinned ? ['pinned'] :
      ['hidden', 'discarded', 'collapsed', 'creating'].filter(() => random() < 0.2);
    return `${'  '.repeat(level)}T${index} ${options.join(' ')}`;
  }).join('\n');
}

const isShown = tab => !tab.hidden && !tab.$TST.states.has(Constants.kTAB_STATE_SHOWING);
const isExpanded = tab => !tab.$TST.states.has(Constants.kTAB_STATE_COLLAPSED);
const isCompletelyOpenedNormal = tab => !tab.pinned && !tab.$TST.states.has(Constants.kTAB_STATE_CREATING);

const CONDITIONS = {
  nextTab:                                   [+1, isShown],
  previousTab:                               [-1, isShown],
  unsafeNextTab:                             [+1, () => true],
  unsafePreviousTab:                         [-1, () => true],
  nearestCompletelyOpenedNormalFollowingTab: [+1, isCompletelyOpenedNormal],
  nearestCompletelyOpenedNormalPrecedingTab: [-1, isCompletelyOpenedNormal],
  nearestVisibleFollowingTab:                [+1, tab => isShown(tab) && isExpanded(tab)],
  nearestVisiblePrecedingTab:                [-1, tab => isShown(tab) && isExpanded(tab)],
  nearestFollowingRootTab:                   [+1, tab => !tab.$TST.parent],
};

export function testRandomTrees() {
  for (let seed = 1; seed <= 100; seed++) {
    const random = randomSource(seed);
    const definition = randomDefinition(random, 12);
    const w = openWindow(definition);
    const tabs = Object.values(w.tabs);
    for (const [getter, [direction, matches]] of Object.entries(CONDITIONS)) {
      tabs.forEach((tab, index) => {
        const candidates = direction > 0 ? tabs.slice(index + 1) : tabs.slice(0, index).reverse();
        assert.strictEqual(
          w.nameOf(tab.$TST[getter] || undefined),
          w.nameOf(candidates.find(matches)),
          `${getter} of ${w.nameOf(tab)}, seed=${seed}\n${definition}`
        );
      });
    }
    closeAllWindows();
  }
}
