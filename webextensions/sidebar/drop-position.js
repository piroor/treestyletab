/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
'use strict';

// Which part of a tree item the pointer is on. This is separated from
// drag-and-drop.js to be tested without Firefox.

export const kDROP_BEFORE  = 'before';
export const kDROP_ON_SELF = 'self';
export const kDROP_AFTER   = 'after';

// Items are divided into areas along the axis in which they are placed: the
// horizontal one for faviconized tabs, otherwise the vertical one. Items with
// two areas have no area to drop something on themselves.
export function getDropPositionOnItem({ clientX, clientY, itemRect, areasCount, horizontal, rtl }) {
  const coordinate = horizontal ? clientX : clientY;
  const start      = horizontal ? itemRect.left : itemRect.top;
  const size       = horizontal ? itemRect.width : itemRect.height;
  const beforeOrAfterAreaSize = areasCount == 2 ?
    Math.round(size / areasCount) :
    Math.round(size / 4); // enlarge the area to drop something on the tab itself
  // only the horizontal direction is mirrored in right-to-left environments
  const inverted = horizontal && rtl;
  if (coordinate < start + beforeOrAfterAreaSize)
    return inverted ? kDROP_AFTER : kDROP_BEFORE;
  if (areasCount == 2 ||
      coordinate > start + size - beforeOrAfterAreaSize)
    return inverted ? kDROP_BEFORE : kDROP_AFTER;
  return kDROP_ON_SELF;
}
