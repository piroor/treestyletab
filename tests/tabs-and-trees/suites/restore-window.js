/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Restoring closed windows.
import assert from 'assert';

// runs a script in the browser
const chrome = (t, script, ...args) => t.device.call('WebDriver:ExecuteScript', { script, args }).then(result => result.value);

// IDs of windows
const getWindowIds = t => chrome(t, `const { ExtensionParent } = ChromeUtils.importESModule('resource://gre/modules/ExtensionParent.sys.mjs');
  return Array.from(Services.wm.getEnumerator('navigator:browser'), window => ExtensionParent.apiManager.global.windowTracker.getId(window));`);

// names of tabs with names of their parents, like "B>C"
async function getStructure(t, windowId) {
  const tabs = await t.tabs(windowId);
  const nameOf = id => tabs.find(tab => tab.id == id)?.url.split('?').pop();
  return tabs.map(tab => `${nameOf(tab.parentId) ? `${nameOf(tab.parentId)}>` : ''}${nameOf(tab.id)}`).join(' ');
}

// Firefox may lose data of tabs moved to another window, and TST needs to save
// them again to restore the tree: https://github.com/piroor/treestyletab/issues/3918
export async function testRestoreWindowWithTreeMovedFromAnotherWindow(t, { discarded }) {
  const sourceWindowId = t.windowId;
  const urls = Object.fromEntries(['A', 'B', 'C', 'D', 'E'].map(name => [name, `${t.origin}/?${name}`]));
  await t.openTabs(`
    A
      B
        C
          D
  `, { urls, verify: false });
  const destinationWindowId = await t.openWindow({ url: urls.E });
  await t.sleep(2000); // wait until pages are loaded
  const [anchor] = await t.tabs(destinationWindowId);
  if (discarded) {
    await t.api('tabs.discard', t.idsOf(['C', 'D']));
    await t.sleep(1000);
  }

  // drag B with its descendants and drop it to the sidebar of another window
  await t.send({
    type:           t.k.kCOMMAND_PERFORM_TABS_DRAG_DROP,
    windowId:       sourceWindowId,
    destinationWindowId,
    items:          t.idsOf(['B', 'C', 'D']).map(id => ({ type: 'tab', id, windowId: sourceWindowId })),
    structure:      [{ parent: -1 }, { parent: 0 }, { parent: 1 }],
    action:         t.k.kACTION_MOVE | t.k.kACTION_ATTACH,
    allowedActions: t.k.kDRAG_BEHAVIOR_MOVE | t.k.kDRAG_BEHAVIOR_ENTIRE_TREE,
    insertAfter:    { type: 'tab', id: anchor.id, windowId: destinationWindowId },
  });
  await t.sleep(3000);
  await t.settle();
  const expected = 'E B B>C C>D';
  assert.strictEqual(await getStructure(t, destinationWindowId), expected, 'the tree must be moved');

  await t.api('windows.remove', destinationWindowId);
  await t.sleep(2000);
  const existingWindowIds = await getWindowIds(t);
  // the "Reopen Closed Window" command of Firefox
  await chrome(t, `const { SessionStore } = ChromeUtils.importESModule('moz-src:///browser/components/sessionstore/SessionStore.sys.mjs');
    SessionStore.undoCloseWindow(0);`);
  const restoredWindowId = await t.waitFor(
    async () => (await getWindowIds(t)).find(id => !existingWindowIds.includes(id)),
    id => !!id,
    10000
  );
  t.windows.push(restoredWindowId);
  const restored = await t.waitFor(
    () => getStructure(t, restoredWindowId),
    structure => structure == expected,
    10000
  );
  assert.strictEqual(restored, expected, 'the tree must be restored');
}
testRestoreWindowWithTreeMovedFromAnotherWindow.params = {
  'loaded tabs':   { discarded: false },
  'unloaded tabs': { discarded: true },
};
