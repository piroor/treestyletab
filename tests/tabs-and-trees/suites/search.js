/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of tabs opened to search dropped texts.
import assert from 'assert';
import http from 'http';

// https://github.com/piroor/treestyletab/issues/4013
// The new tab page and the search are loaded in an unstable order, so multiple
// tabs are opened to detect the problem certainly.
export async function testSearchWithOverriddenNewTabPage(t, { active }) {
  const server = http.createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html' });
    response.end('<title>result</title>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}/?q=`;
  const engine = `test-${server.address().port}`;
  await t.device.addDefaultSearchEngine(engine, `${base}{searchTerms}`);
  try {
    await t.device.overrideNewTabPage(`${t.origin}/resources/logs.html`);
    await t.openTabs(`
      A active
      B
    `);
    const words = Array.from({ length: 8 }, (_value, index) => `word${index}`);
    const expected = words.map(word => `${base}${word}`);
    const opened = [];
    for (const word of words) {
      const [tab] = await t.newTabs([word], () => t.send({
        type:          t.k.kCOMMAND_NEW_TABS,
        uris:          [`ext+treestyletab:search:${word}`],
        windowId:      t.windowId,
        insertAfterId: t.id('B'),
        active,
      }));
      opened.push(tab.id);
    }
    const urls = async () => {
      const tabs = await t.tabs();
      return opened.map(id => tabs.find(tab => tab.id == id)?.url);
    };
    const actual = await t.waitFor(urls, urls => urls.every((url, index) => url == expected[index]), 5000);
    assert.deepStrictEqual(actual, expected, 'all words must be searched');
  }
  finally {
    await t.device.resetNewTabPage();
    await t.device.removeSearchEngine(engine);
    server.closeAllConnections();
    server.close();
  }
}
testSearchWithOverriddenNewTabPage.params = {
  'in background': { active: false },
  'in foreground': { active: true },
};
