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
