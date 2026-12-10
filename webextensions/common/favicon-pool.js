/* ***** BEGIN LICENSE BLOCK ******
 * Version: MPL 1.1/GPL 2.0/LGPL 2.1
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
 * Portions created by the Initial Developer are Copyright (C) 2011-2026
 * the Initial Developer. All Rights Reserved.
 *
 * ***** END LICENSE BLOCK ******/
'use strict';

import * as TabsStore from './tabs-store.js';

// Firefox gives "favIconUrl" as a long data: URI (about 3KB on average) to each
// tab, and tabs of the same site have identical values. Each of them is a
// separate string, given by the tabs API or by structured clones of messages,
// so they occupy much memory with many tabs. This pool lets tabs share one
// string for identical values.

const PRUNE_THRESHOLD = 200;
const PRUNE_DELAY = 5000;

let mPool = new Map();
let mAddedAfterPrune = 0;
let mPruneTimer = null;

export function internFavIcon(favIconUrl) {
  if (typeof favIconUrl != 'string' ||
      !favIconUrl)
    return favIconUrl;

  const shared = mPool.get(favIconUrl);
  if (shared !== undefined)
    return shared;

  mPool.set(favIconUrl, favIconUrl);
  // Values no tab uses any more must not be kept, so rebuild the pool from
  // favicons of tracked tabs after many values are added. It is delayed
  // because tabs may not hold the new value yet.
  if (++mAddedAfterPrune >= PRUNE_THRESHOLD &&
      !mPruneTimer)
    mPruneTimer = setTimeout(prune, PRUNE_DELAY);
  return favIconUrl;
}

export function prune() {
  clearTimeout(mPruneTimer);
  mPruneTimer = null;
  mAddedAfterPrune = 0;
  const used = new Map();
  for (const tab of TabsStore.tabs.values()) {
    const favIconUrl = tab.favIconUrl;
    if (typeof favIconUrl == 'string' &&
        favIconUrl) {
      const shared = mPool.get(favIconUrl) ?? favIconUrl;
      used.set(shared, shared);
    }
  }
  mPool = used;
}

// for tests
export function getPoolSize() {
  return mPool.size;
}
