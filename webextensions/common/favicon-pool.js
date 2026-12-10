/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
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
