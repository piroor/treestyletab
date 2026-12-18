/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Hooks to load modules of the addon on Node.js, registered by environment.js.
const ADDON_ROOT = new URL('../../../webextensions/', import.meta.url).href;

// modules depending on DOM, not related to tests
const STUBS = {
  '/extlib/TabFavIconHelper.js': 'export default { getSafeFaviconUrl: url => url };',
};

export function resolve(specifier, context, nextResolve) {
  if (specifier in STUBS)
    return { url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`, shortCircuit: true };
  if (specifier.startsWith('/') && context.parentURL?.startsWith(ADDON_ROOT))
    return nextResolve(new URL(`.${specifier}`, ADDON_ROOT).href, context);
  return nextResolve(specifier, context);
}

export function load(url, context, nextLoad) {
  if (url.startsWith(ADDON_ROOT))
    return nextLoad(url, { ...context, format: 'module' });
  return nextLoad(url, context);
}
