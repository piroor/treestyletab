/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Prepares a copy of the addon with test only modules. The original source is
// not modified.
import fs from 'fs';
import path from 'path';

const SOURCE = path.join(import.meta.dirname, '../../webextensions');

function inject(file, target, replacement) {
  const source = fs.readFileSync(file, 'utf8');
  if (!source.includes(target))
    throw new Error(`cannot inject test code into ${file}: "${target}" is not found`);
  fs.writeFileSync(file, source.replace(target, replacement));
}

function prepareAddon(destination) {
  fs.cpSync(SOURCE, destination, {
    recursive: true,
    filter:    source => !/(^|[\\/])node_modules$|\.xpi$/.test(source),
  });
  fs.copyFileSync(path.join(import.meta.dirname, 'test-hook.js'), path.join(destination, 'background/test-hook.js'));
  for (const [from, to] of [
    ['tree-hook.js', 'test-tree-hook.js'],
    ['dom-operations.js', 'test-dom-operations.js'],
    ['relay.html', 'test-relay.html'],
    ['relay.js', 'test-relay.js'],
  ]) {
    fs.copyFileSync(path.join(import.meta.dirname, from), path.join(destination, 'background', to));
  }
  // tests of hidden tabs require the permission to hide tabs
  inject(path.join(destination, 'manifest.json'), '"optional_permissions": [', '$&\n    "tabHide",');
  inject(path.join(destination, 'background/index.js'), "import './sync-background.js';", "$&\nimport './test-hook.js';");
}

// Lets the test only module know delayed tasks of the pages.
function trackTimers(destination) {
  fs.copyFileSync(path.join(import.meta.dirname, 'track-timers.js'), path.join(destination, 'background/test-track-timers.js'));
  for (const page of ['background/background.html', 'sidebar/sidebar.html']) {
    // a classic script runs before modules of the page
    inject(path.join(destination, page), '<script type="module" src="./index.js"></script>', '<script src="/background/test-track-timers.js"></script>\n    $&');
  }
}

// Lets the sidebar page be initialized slowly.
function delayInitialization(destination) {
  fs.copyFileSync(path.join(import.meta.dirname, 'delay-initialization.js'), path.join(destination, 'sidebar/test-delay-initialization.js'));
  inject(path.join(destination, 'sidebar/sidebar.html'), '<script type="module" src="./index.js"></script>', '<script src="/sidebar/test-delay-initialization.js"></script>\n    $&');
}

export { prepareAddon, trackTimers, delayInitialization, inject };
