/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// A local web server providing pages with marked information, to detect leaks of
// it. Each page has the mark of its name in the URL, the title and the favicon.
import http from 'http';

async function startSecretServer() {
  const server = http.createServer((request, response) => {
    const name = request.url.match(/secret-url-(\w+)/)?.[1];
    if (!name) {
      response.writeHead(404).end();
      return;
    }
    const icon = `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' id='secret-icon-${name}'/>`;
    response.writeHead(200, { 'Content-Type': 'text/html; charset=UTF-8' });
    response.end(`<!DOCTYPE html><title>secret-title-${name}</title><link rel="icon" href="${icon}">`);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  server.unref();
  const base = `http://127.0.0.1:${server.address().port}`;
  return name => `${base}/secret-url-${name}`;
}

export { startSecretServer };
