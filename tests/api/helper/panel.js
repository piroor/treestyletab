// Contents of the sub panel in the sidebar of TST. Its API access is limited like
// content scripts, so it works with the background page. It just reports that it is loaded.
'use strict';

browser.runtime.sendMessage({ type: 'panel-loaded' });
