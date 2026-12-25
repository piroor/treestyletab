/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Which part of a tree item the pointer is on while dragging
import assert from 'assert';

const { getDropPositionOnItem } = await import('../../../webextensions/sidebar/drop-position.js');

// Positions along the axis of items are given as offsets from their start. The
// other coordinate is always out of the item, to be ignored.
const resolve = ({ offset, size, areasCount, horizontal, rtl }) => getDropPositionOnItem({
  clientX:  horizontal ? 100 + offset : -1000,
  clientY:  horizontal ? -1000 : 200 + offset,
  itemRect: { left: 100, top: 200, width: horizontal ? size : 1000, height: horizontal ? 1000 : size },
  areasCount,
  horizontal,
  rtl,
});

// [size, count of areas, offsets and expected positions]
const AREAS = {
  '3 areas':               [40, 3, { [-1]: 'before', 0: 'before', 9: 'before', 10: 'self', 20: 'self', 30: 'self', 31: 'after', 40: 'after', 41: 'after' }],
  '2 areas':               [40, 2, { [-1]: 'before', 0: 'before', 19: 'before', 19.9: 'before', 20: 'after', 21: 'after', 40: 'after', 41: 'after' }],
  // sizes of areas are rounded
  '3 areas, rounded down': [17, 3, { 3: 'before', 4: 'self', 13: 'self', 14: 'after' }],
  '3 areas, rounded up':   [15, 3, { 3.9: 'before', 4: 'self', 11: 'self', 12: 'after' }],
  '2 areas, rounded up':   [15, 2, { 7: 'before', 7.9: 'before', 8: 'after' }],
};

const MIRRORED = { before: 'after', self: 'self', after: 'before' };

export function testDropPositionOnItem({ offset, size, areasCount, horizontal, rtl, expected }) {
  assert.strictEqual(resolve({ offset, size, areasCount, horizontal, rtl }), expected);
}
testDropPositionOnItem.parameters = Object.fromEntries(Object.entries(AREAS).flatMap(([name, [size, areasCount, positions]]) =>
  [false, true].flatMap(horizontal => [false, true].flatMap(rtl =>
    Object.entries(positions).map(([offset, position]) => [
      `${name}, ${horizontal ? 'horizontal' : 'vertical'}${rtl ? ', in RTL' : ''}, at ${offset}`,
      // only horizontal positions are mirrored in right-to-left environments
      { offset: Number(offset), size, areasCount, horizontal, rtl, expected: horizontal && rtl ? MIRRORED[position] : position },
    ])))));
