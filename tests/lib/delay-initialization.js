/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Test only script, loaded before the modules of the sidebar page. With
// "delayInitialization=MSEC" in the URL, the last step of the initialization
// waits for the information of containers for the period, like on slow PCs. The tree
// is already imported and messages from the background page are processed then.
/* global window, browser */
(() => {
  const delay = Number(new URLSearchParams(window.location.search).get('delayInitialization'));
  if (!delay)
    return;
  const query = browser.contextualIdentities.query;
  browser.contextualIdentities.query = async (...args) => {
    browser.contextualIdentities.query = query; // only the first one
    await new Promise(resolve => window.setTimeout(resolve, delay));
    return query(...args);
  };
})();
