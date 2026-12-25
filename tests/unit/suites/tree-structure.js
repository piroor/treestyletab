/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Structures of trees, with parents pointed by positions in each tree
import assert from 'assert';
import { openWindow } from '../lib/tabs.js';

const { getTreeStructureFromTabs, removeItemsFromTreeStructure, STRUCTURE_NO_PARENT, STRUCTURE_KEEP_PARENT } = await import('../../../webextensions/common/tree-behavior.js');

const NONE = STRUCTURE_NO_PARENT;
const KEEP = STRUCTURE_KEEP_PARENT;

export function testRemoveItemsFromTreeStructure({ structure, removed, expected }) {
  const isRemoved = index => removed.includes(index);
  assert.deepStrictEqual(removeItemsFromTreeStructure(structure.map((parent, id) => ({ id, parent })), isRemoved),
                         expected.map(([id, parent]) => ({ id, parent })));
  // legacy format: only positions of parents
  assert.deepStrictEqual(removeItemsFromTreeStructure(structure, isRemoved),
                         expected.map(([_id, parent]) => parent));
}
testRemoveItemsFromTreeStructure.parameters = {
  'nothing removed':                    { structure: [NONE, 0, 1], removed: [], expected: [[0, NONE], [1, 0], [2, 1]] },
  'a middle member':                    { structure: [NONE, 0, 1, 0], removed: [1], expected: [[0, NONE], [2, 0], [3, 0]] },
  'a root with children':               { structure: [NONE, 0, 1, 0], removed: [0], expected: [[1, NONE], [2, 0], [3, NONE]] },
  'a root of one of multiple trees':    { structure: [NONE, 0, NONE, 0, 1, NONE, 0], removed: [2], expected: [[0, NONE], [1, 0], [3, NONE], [4, 0], [5, NONE], [6, 0]] },
  'a whole tree among others':          { structure: [NONE, 0, NONE, 0, NONE, 0], removed: [2, 3], expected: [[0, NONE], [1, 0], [4, NONE], [5, 0]] },
  'a root keeping its parent':          { structure: [KEEP, 0, 0, KEEP, 0], removed: [1], expected: [[0, KEEP], [2, 0], [3, KEEP], [4, 0]] },
  'a root keeping its parent, removed': { structure: [KEEP, 0, 1, 0], removed: [0], expected: [[1, KEEP], [2, 0], [3, KEEP]] },
};

// A tab whose parent is before the last root cannot point it with a position, so
// it is also a root, and following tabs point their parents from it.
export function testGetTreeStructureOfTabsApart() {
  const { tabs } = openWindow(`
    R
      A
        B
          C
        D
          E
  `);
  const structure = getTreeStructureFromTabs([tabs.A, tabs.C, tabs.D, tabs.E], { keepParentOfRootTabs: true });
  assert.deepStrictEqual(structure.map(item => item.parent), [KEEP, KEEP, KEEP, 0]);
}
