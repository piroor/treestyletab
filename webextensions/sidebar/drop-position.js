/* ***** BEGIN LICENSE BLOCK ***** 
 * Version: MPL 1.1
 *
 * The contents of this file are subject to the Mozilla Public License Version
 * 1.1 (the "License"); you may not use this file except in compliance with
 * the License. You may obtain a copy of the License at
 * http://www.mozilla.org/MPL/
 *
 * Software distributed under the License is distributed on an "AS IS" basis,
 * WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License
 * for the specific language governing rights and limitations under the
 * License.
 *
 * The Original Code is the Tree Style Tab.
 *
 * The Initial Developer of the Original Code is YUKI "Piro" Hiroshi.
 * Portions created by the Initial Developer are Copyright (C) 2010-2026
 * the Initial Developer. All Rights Reserved.
 *
 * Contributor(s): YUKI "Piro" Hiroshi <piro.outsider.reflex@gmail.com>
 *                 Infocatcher <https://github.com/Infocatcher>
 *                 Tetsuharu OHZEKI <https://github.com/saneyuki>
 *
 * ***** END LICENSE BLOCK ******/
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
