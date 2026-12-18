/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Applies the same rules as the addon itself. Used by "make lint".
import { globals, languageOptions, plugins, rules } from '../webextensions/eslint.config.mjs';

// modules running in addons: injected into a copy of TST, or test only addons
const ADDON_MODULES = [
  'api/helper/*.js',
  'dom-updater/benchmark.js',
  'integration/helper/*.js',
  'lib/relay.js',
  'lib/test-hook.js',
  'lib/tree-hook.js',
];

export default [{
  files:           ['**/*.js', '**/*.mjs'],
  ignores:         ADDON_MODULES,
  languageOptions: {
    ...languageOptions,
    globals: globals.node,
  },
  plugins,
  rules,
}, {
  files: ADDON_MODULES,
  languageOptions,
  plugins,
  rules,
}];
