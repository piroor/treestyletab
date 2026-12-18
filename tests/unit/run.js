/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Runs unit tests of internal modules, without Firefox.
//
// Specific tests can be chosen with the environment variable "TESTS", with comma
// separated names or regular expressions.
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { run } from 'tiny-esm-test-runner';

const directory = path.join(import.meta.dirname, 'suites');
const matchers = (process.env.TESTS || '')
  .split(',')
  .map(part => part.trim())
  .filter(part => !!part)
  .map(part => {
    const matched = part.match(/^\/(.+)\/(i)?$/);
    return matched ?
      new RegExp(matched[1], matched[2] || '') :
      new RegExp(`^${part}$`, 'i');
  });
const isChosen = name => !name.startsWith('test') || matchers.length == 0 || matchers.some(matcher => matcher.test(name));

const suites = [];
for (const file of fs.readdirSync(directory).sort()) {
  const suite = await import(pathToFileURL(path.join(directory, file)));
  suites.push(Object.fromEntries(Object.entries(suite).filter(([name]) => isChosen(name))));
}

const { success, failure, error } = await run(suites, { stdout: text => process.stdout.write(text) });
console.log(`${success} passed, ${failure + error} failed`);
// timers of tested modules must not keep the process
process.exit(failure + error > 0 || success == 0 ? 1 : 0);
