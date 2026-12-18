/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Sends messages to TST from a tab, for the tab alias "senderTab".
'use strict';

const port = browser.runtime.connect();
port.onMessage.addListener(async message => {
  try {
    port.postMessage({ value: await browser.runtime.sendMessage('treestyletab@piro.sakura.ne.jp', message) });
  }
  catch(error) {
    port.postMessage({ error: error.message });
  }
});
