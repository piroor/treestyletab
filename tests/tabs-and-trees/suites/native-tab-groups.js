// Closing native tab groups with commands of the tab group menu panel.
import assert from 'assert';

// URLs of saved tab groups containing any of the given tabs
async function getSavedGroups(t, urls) {
  const groups = await t.device.call('WebDriver:ExecuteAsyncScript', {
    script: `const [done] = arguments;
      const window = Services.wm.getMostRecentWindow('navigator:browser');
      done(window.SessionStore.savedGroups.map(group => group.tabs.map(tab => tab.state.entries.at(-1)?.url)));`,
    args: [],
  }).then(result => result.value);
  return groups.filter(group => group.some(url => urls.includes(url)));
}

// Opens tabs with unique URLs, because saved groups are kept across tests.
async function openPages(t, name, tree) {
  const names = tree.trim().split(/\s+/);
  const urls = Object.fromEntries(names.map(tabName => [tabName, `${t.origin}/?${name}-${tabName}-${Date.now()}`]));
  await t.openTabs(tree, { urls });
  await t.sleep(1000); // wait until they are loaded
  return urls;
}

async function createGroup(t, ...names) {
  const groupId = await t.api('tabs.group', { tabIds: t.idsOf(names), createProperties: { windowId: t.windowId } });
  await t.settle();
  return groupId;
}

async function invokeGroupCommand(t, command, groupId) {
  await t.send({ type: t.k.kCOMMAND_INVOKE_NATIVE_TAB_GROUP_MENU_PANEL_COMMAND, command, groupId, windowId: t.windowId });
  await t.sleep(1500);
  await t.settle();
}

async function assertClosed(t, names) {
  const ids = (await t.tabs()).map(tab => tab.id);
  assert.deepStrictEqual(names.filter(name => ids.includes(t.id(name))), [], 'tabs must be closed');
}

export async function testDeleteGroup(t) {
  const urls = await openPages(t, 'delete', `
    A
    B
    C
  `);
  const groupId = await createGroup(t, 'A', 'B');
  await invokeGroupCommand(t, 'deleteGroup', groupId);
  await assertClosed(t, ['A', 'B']);
  assert.deepStrictEqual(await getSavedGroups(t, Object.values(urls)), [], 'the deleted group must not be saved');
}

// Firefox refuses to save groups of private windows, and it blocks removing a
// whole group at once.
async function openPrivateWindow(t) {
  await t.device.grantPermissions(['internal:privateBrowsingAllowed']);
  await t.sleep(1000);
  t.windowId = null;
  await t.openWindow({ incognito: true });
}

export async function testCloseWholeGroupInPrivateWindow(t, command) {
  await openPrivateWindow(t);
  await t.openTabs(`
    A
    B
    C
  `);
  const groupId = await createGroup(t, 'A', 'B');
  if (command == 'closeTabs')
    await t.send({ type: t.k.kCOMMAND_REMOVE_TABS_BY_MOUSE_OPERATION, tabIds: t.idsOf(['A', 'B']) });
  else
    await invokeGroupCommand(t, command, groupId);
  await t.sleep(1000);
  await t.settle();
  await assertClosed(t, ['A', 'B']);
}
testCloseWholeGroupInPrivateWindow.params = {
  'delete':     'deleteGroup',
  'close tabs': 'closeTabs',
};

export async function testReopenDeletedGroup(t) {
  await openPages(t, 'reopen', `
    A
    B
    C
  `);
  const groupId = await createGroup(t, 'A', 'B');
  const count = (await t.tabs()).length;
  await invokeGroupCommand(t, 'deleteGroup', groupId);
  // the "Reopen Closed Tab" command of Firefox
  await t.device.call('WebDriver:ExecuteScript', {
    script: `const window = Services.wm.getMostRecentWindow('navigator:browser');
      window.SessionWindowUI.undoCloseTab(window);`,
    args: [],
  });
  await t.sleep(3000);
  await t.settle();
  const tabs = await t.tabs();
  assert.equal(tabs.length, count, 'all tabs must be reopened at once');
}
