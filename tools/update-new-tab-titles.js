#!/usr/bin/env node
// Generates webextensions/common/new-tab-titles.js from translations of Firefox.
//
// Usage:
//   git clone --depth 1 https://github.com/mozilla-l10n/firefox-l10n
//   node tools/update-new-tab-titles.js path/to/firefox-l10n
'use strict';

const fs = require('fs');
const path = require('path');

const KEYS = ['tabbrowser-empty-tab-title', 'tabbrowser-empty-private-tab-title'];
const OUTPUT = path.join(__dirname, '../webextensions/common/new-tab-titles.js');

const source = process.argv[2];
if (!source) {
  console.error('Specify the directory of firefox-l10n.');
  process.exit(1);
}

const quote = text => `'${text.replace(/\\/g, '\\\\').replace(/'/g, '\\\'')}'`;

// The source of the default language is not included in the repository of
// translations.
const entries = [['en-US', ['New Tab', 'New Private Tab']]];
for (const locale of fs.readdirSync(source).sort()) {
  const file = path.join(source, locale, 'browser/browser/tabbrowser.ftl');
  if (!fs.existsSync(file))
    continue;
  const messages = fs.readFileSync(file, 'utf8');
  const titles = new Set(KEYS
    .map(key => messages.match(new RegExp(`^${key} = (.+?)\\r?$`, 'm'))?.[1].trim())
    .filter(title => !!title));
  if (titles.size > 0)
    entries.push([locale, Array.from(titles)]);
}
if (entries.length == 1) {
  console.error(`No translation is found in ${source}.`);
  process.exit(1);
}

// values are aligned for the lint
const width = Math.max(...entries.map(([locale]) => quote(locale).length)) + 1;
const lines = entries.map(([locale, titles]) => `  ${`${quote(locale)}:`.padEnd(width)} [${titles.map(quote).join(', ')}],`);

fs.writeFileSync(OUTPUT, `/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
'use strict';

// Titles of new tabs in each language of Firefox, cited from
// https://github.com/mozilla-l10n/firefox-l10n
// Don't edit this file by hand: run tools/update-new-tab-titles.js instead.
const TITLES = {
${lines.join('\n')}
};

export function getNewTabTitles(language) {
  return TITLES[language] || TITLES[language.split('-')[0]] || [];
}
`);
console.log(`${entries.length} languages are written to ${OUTPUT}`);
