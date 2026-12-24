/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Reloading tabs of trees, which is done for some tabs at once.
import assert from 'assert';
import http from 'http';

export const configs = {
  maxParallelReloadTabsCount: 1,
  warnOnCloseTabs:            false,
  warnOnCloseTabsByClosebox:  false,
};

// A tab closed while it is reloaded, or while it is waiting to be reloaded, must
// not keep others from being reloaded.
export async function testReloadAfterTabClosed(t, { close }) {
  const requests = [];
  let delay = 0;
  const server = http.createServer((request, response) => {
    requests.push(request.url);
    setTimeout(() => {
      response.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
      response.end(`<title>${request.url}</title>`);
    }, delay);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const names = ['A', 'B', 'C', 'D'];
    const url = name => `http://127.0.0.1:${server.address().port}/${name}`;
    await t.openTabs(names.join('\n'), { urls: Object.fromEntries(names.map(name => [name, url(name)])), verify: false });
    const count = name => requests.filter(path => path == `/${name}`).length;
    await t.waitFor(() => requests.length, () => names.every(name => count(name) >= 1), 5000);
    await t.sleep(500);

    delay = 2000;
    await t.command('reloadTree', { tabIds: t.idsOf(['A', 'B', 'C']) });
    await t.waitFor(() => count('A'), loaded => loaded >= 2, 5000);
    await t.close(close);
    const left = ['A', 'B', 'C'].filter(name => name != close);
    await t.waitFor(() => requests.length, () => left.every(name => count(name) >= 2), 10000);
    await t.sleep(delay + 500);
    delay = 0;
    await t.command('reloadTree', { tabIds: [t.id('D')] });
    await t.waitFor(() => count('D'), loaded => loaded >= 2, 5000);
    assert.deepStrictEqual(
      names.map(count),
      names.map(name => name == close && name != 'A' ? 1 : 2),
      'tabs left must be reloaded once'
    );
  }
  finally {
    server.closeAllConnections();
    server.close();
  }
}
testReloadAfterTabClosed.params = {
  'while it is reloaded':           { close: 'A' },
  'while it is waiting in a queue': { close: 'B' },
};
