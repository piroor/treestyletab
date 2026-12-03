/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
'use strict';

import EventListenerManager from '/extlib/EventListenerManager.js';

import {
  configs,
  wait,
  log as internalLogger,
} from './common.js';
import * as ApiTabs from '/common/api-tabs.js';

function log(...args) {
  internalLogger('common/contextual-identities', ...args);
}

const mContextualIdentities = new Map();
let mIsObserving = false;

export function get(id) {
  return mContextualIdentities.get(id);
}

// IDs of containers are different on each device, so we need to use their
// names to identify containers across devices.
export function findIdByName(name) {
  const identity = Array.from(mContextualIdentities.values()).find(identity => identity.name == name);
  return identity?.cookieStoreId || null;
}

// Respect container type stored by Container Bookmarks
// https://addons.mozilla.org/firefox/addon/container-bookmarks/
export function getIdFromBookmark(bookmark) {
  const containerMatcher = new RegExp(`#${configs.containerRedirectKey}-(.+)$`);
  const matchedContainer = bookmark.url.match(containerMatcher);
  if (!matchedContainer)
    return {};

  const idPart = matchedContainer[matchedContainer.length - 1];
  const url    = bookmark.url.replace(containerMatcher, '');

  // old method
  const identity = mContextualIdentities.get(decodeURIComponent(idPart));
  if (identity) {
    return {
      cookieStoreId: identity.cookieStoreId,
      url,
    };
  }

  for (const [cookieStoreId, identity] of mContextualIdentities.entries()) {
    if (idPart != encodeURIComponent(identity.name.toLowerCase().replace(/\s/g, '-')))
      continue;
    return {
      cookieStoreId,
      url,
    };
  }

  return {};
}

export function getColorInfo() {
  const colors = {};
  const customColors = [];
  forEach(identity => {
    if (!identity.colorCode)
      return;
    let colorValue = identity.colorCode;
    if (identity.color) {
      const customColor = `--contextual-identity-color-${identity.color}`;
      customColors.push(`${customColor}: ${identity.colorCode};`);
      colorValue = `var(${customColor})`;
    }
    colors[identity.cookieStoreId] = colorValue;
  });

  return {
    colors,
    colorDeclarations: customColors.length > 0 ? `:root { ${customColors.join('\n')} }` : ''
  };
}

export function getCount() {
  return mContextualIdentities.size;
}

export function forEach(callback) {
  for (const identity of mContextualIdentities.values()) {
    callback(identity);
  }
}

if (browser.contextualIdentities) { // already granted
  browser.contextualIdentities.onCreated.addListener(onContextualIdentityCreated);
  browser.contextualIdentities.onRemoved.addListener(onContextualIdentityRemoved);
  browser.contextualIdentities.onUpdated.addListener(onContextualIdentityUpdated);
  mIsObserving = true;
}

export function startObserve() {
  if (!browser.contextualIdentities ||
      mIsObserving)
    return;
  mIsObserving = true;
  browser.contextualIdentities.onCreated.addListener(onContextualIdentityCreated);
  browser.contextualIdentities.onRemoved.addListener(onContextualIdentityRemoved);
  browser.contextualIdentities.onUpdated.addListener(onContextualIdentityUpdated);
}

export function endObserve() {
  if (!browser.contextualIdentities ||
      !mIsObserving)
    return;
  browser.contextualIdentities.onCreated.removeListener(onContextualIdentityCreated);
  browser.contextualIdentities.onRemoved.removeListener(onContextualIdentityRemoved);
  browser.contextualIdentities.onUpdated.removeListener(onContextualIdentityUpdated);
}

export async function init() {
  if (!browser.contextualIdentities)
    return;
  try {
    const identities = await browser.contextualIdentities.query({}).catch(ApiTabs.createErrorHandler());
    // Re-populate from scratch instead of reusing the existing map, because
    // Map.set() on an already-existing key never changes its iteration
    // order. Without this, a reordering made via
    // browser.contextualIdentities.move() (which fires no event at all)
    // would never be reflected by forEach()/generateMenuItems() even after
    // calling init() again.
    mContextualIdentities.clear();
    for (const identity of identities) {
      mContextualIdentities.set(identity.cookieStoreId, fixupIcon(identity));
    }
  }
  catch(error) {
    if (init.retryCount > 10) {
      console.log('Fatal error: failed to list contextual identities on initialization.', error);
      return;
    }
    console.log('Failed to list contextual identities on initialization. Retrying... ', error);
    init.retryCount++;
    wait(1000).then(init);
  }
}
init.retryCount = 0;

function fixupIcon(identity) {
  if (identity.icon && identity.color) {
    const iconType = configs.style == 'nova' ? 'nova' : 'proton';
    const menuIconType = iconType == 'nova' ? 'nova-with-bg' : 'proton';
    identity.iconUrl = `/resources/icons/contextual-identities/${identity.icon}.svg#${safeColor(identity.color)}-${iconType}`;
    identity.menuIconUrl = `/resources/icons/contextual-identities/${identity.icon}.svg#${safeColor(identity.color)}-${menuIconType}`;
    log('fixupIcon: ', identity);
  }
  return identity;
}

function safeColor(color) {
  switch (color) {
    case 'turquoise':
      return 'cyan'; // migrated at Firefox 153
    case 'toolbar':
      return 'gray'; // migrated at Firefox 153
    default:
      return color;
  }
}

export const onUpdated = new EventListenerManager();

function onContextualIdentityCreated(createdInfo) {
  if (!mIsObserving)
    return;

  const identity = createdInfo.contextualIdentity;
  mContextualIdentities.set(identity.cookieStoreId, fixupIcon(identity));
  onUpdated.dispatch();
}

function onContextualIdentityRemoved(removedInfo) {
  if (!mIsObserving)
    return;

  const identity = removedInfo.contextualIdentity;
  mContextualIdentities.delete(identity.cookieStoreId);
  onUpdated.dispatch();
}

function onContextualIdentityUpdated(updatedInfo) {
  if (!mIsObserving)
    return;

  const identity = updatedInfo.contextualIdentity;
  mContextualIdentities.set(identity.cookieStoreId, fixupIcon(identity));
  onUpdated.dispatch();
}


export function generateMenuItems({ defaultItemLabel } = {}) {
  const fragment = document.createDocumentFragment();

  if (defaultItemLabel) {
    const defaultCotnainerItem = document.createElement('li');
    defaultCotnainerItem.dataset.value = 'firefox-default';
    defaultCotnainerItem.textContent = defaultItemLabel;
    fragment.appendChild(defaultCotnainerItem);

    const separator = document.createElement('li');
    separator.classList.add('separator');
    fragment.appendChild(separator);
  }

  forEach(identity => {
    const item = document.createElement('li');
    item.dataset.value = identity.cookieStoreId;
    item.textContent = identity.name;
    item.dataset.icon = identity.menuIconUrl;
    fragment.appendChild(item);
  });

  return fragment;
}
