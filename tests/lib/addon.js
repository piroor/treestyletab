// Prepares a copy of the addon with test only modules. The original source is
// not modified.
'use strict';

const fs = require('fs');
const path = require('path');

const SOURCE = path.join(__dirname, '../../webextensions');

function inject(file, target, replacement) {
  const source = fs.readFileSync(file, 'utf8');
  if (!source.includes(target))
    throw new Error(`cannot inject test code into ${file}: "${target}" is not found`);
  fs.writeFileSync(file, source.replace(target, replacement));
}

function prepareAddon(destination) {
  fs.cpSync(SOURCE, destination, {
    recursive: true,
    filter: source => !/(^|[\\/])node_modules$|\.xpi$/.test(source),
  });
  fs.copyFileSync(path.join(__dirname, 'test-hook.js'), path.join(destination, 'background/test-hook.js'));
  inject(path.join(destination, 'background/index.js'), "import './sync-background.js';", "$&\nimport './test-hook.js';");
}

module.exports = { prepareAddon, inject };
