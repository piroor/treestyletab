/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Contents of the sub panel in the sidebar of TST. Its API access is limited like
// content scripts, so it works with the background page. It just reports that it is loaded.
'use strict';

browser.runtime.sendMessage({ type: 'panel-loaded' });
