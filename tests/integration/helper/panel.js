/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Overrides the context menu while the right button is pressed, like described
// in the wiki of the SubPanel API.
'use strict';

const TST_ID = 'treestyletab@piro.sakura.ne.jp';

let context = null;
const updateContext = () => browser.runtime.sendMessage({ type: 'get-context' }).then(result => context = result);
updateContext();
window.addEventListener('mouseover', updateContext);

window.addEventListener('mousedown', event => {
  if (event.button != 2 || !context)
    return;
  browser.runtime.sendMessage(TST_ID, {
    type:     'override-context',
    context:  'tab',
    tabId:    context.tabId,
    windowId: context.windowId,
  });
}, { capture: true });
