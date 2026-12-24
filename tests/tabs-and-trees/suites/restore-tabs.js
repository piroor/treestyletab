/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Restoring closed tabs.
import assert from 'assert';
import { setup as openSidebar } from './sidebar.js';

// whether the window is still treated as restoring tabs
const isBlocked = async t => {
  const root = await t.command('sidebarDom', { windowId: t.windowId, selector: ':root' });
  return root.classes.includes('blocking-throbber');
};

// The sidebar must be unblocked, even if something fails while restoring tabs.
export async function testUnblockedAfterRestoration(t, { scenario }) {
  await openSidebar(t);
  await t.openTabs(`
    A active
    B
    C
  `, { verify: false });
  await t.close('B', 'C');
  const count = (await t.tabs()).length;
  if (scenario == 'a new active tab is opened at the same time') {
    await t.apiAll(['sessions.restore'], ['tabs.create', { windowId: t.windowId, url: 'about:blank?N', active: true }]);
  }
  else {
    if (scenario == 'failed to read data of the active tab')
      await t.command('failAPICall', { method: 'sessions.getTabValue', secondArg: t.k.kPERSISTENT_ID, calledFrom: 'tree-structure.js', message: 'failure for a test' });
    await t.api('sessions.restore');
  }
  await t.waitFor(() => t.tabs(), tabs => tabs.length > count, 5000);
  await t.sleep(4000);
  assert.strictEqual(await isBlocked(t), false, 'the sidebar must not be blocked');
}
testUnblockedAfterRestoration.params = Object.fromEntries([
  'restored normally',
  'a new active tab is opened at the same time',
  'failed to read data of the active tab',
].map(scenario => [scenario, { scenario }]));
