/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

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

export async function testSaveAndCloseGroup(t) {
  const urls = await openPages(t, 'save', `
    A
    B
    C
  `);
  const groupId = await createGroup(t, 'A', 'B');
  await invokeGroupCommand(t, 'saveAndCloseGroup', groupId);
  await assertClosed(t, ['A', 'B']);
  assert.deepStrictEqual(await getSavedGroups(t, Object.values(urls)), [[urls.A, urls.B]]);
}

export async function testSaveAndCloseGroupWithSingleTab(t) {
  const urls = await openPages(t, 'single', `
    A
    B
  `);
  const groupId = await createGroup(t, 'A');
  const count = (await t.tabs()).length;
  await invokeGroupCommand(t, 'saveAndCloseGroup', groupId);
  await assertClosed(t, ['A']);
  assert.equal((await t.tabs()).length, count - 1, 'no temporary tab must be left');
  assert.deepStrictEqual(await getSavedGroups(t, Object.values(urls)), [[urls.A]]);
}

export async function testReopenSavedGroupWithSingleTab(t) {
  await openPages(t, 'reopen-single', `
    A
    B
  `);
  const groupId = await createGroup(t, 'A');
  const count = (await t.tabs()).length;
  await invokeGroupCommand(t, 'saveAndCloseGroup', groupId);
  // the "Reopen Closed Tab" command of Firefox
  await t.device.call('WebDriver:ExecuteScript', {
    script: `const window = Services.wm.getMostRecentWindow('navigator:browser');
      window.SessionWindowUI.undoCloseTab(window);`,
    args: [],
  });
  await t.sleep(3000);
  await t.settle();
  assert.equal((await t.tabs()).length, count, 'the temporary tab must not be reopened');
}

export async function testSaveAndCloseGroupWithAllTabs(t) {
  const urls = await openPages(t, 'all', `
    A
    B
  `);
  const others = (await t.tabs()).map(tab => tab.id).filter(id => !t.idsOf(['A', 'B']).includes(id));
  const groupId = await createGroup(t, 'A', 'B');
  await t.api('tabs.remove', others);
  await t.settle();
  await invokeGroupCommand(t, 'saveAndCloseGroup', groupId);
  const tabs = await t.tabs(); // this fails if the window is closed
  assert.equal(tabs.length, 1, 'a new tab must keep the window');
  assert.equal(tabs[0].groupId, -1, 'the new tab must not be in a group');
  assert.deepStrictEqual(await getSavedGroups(t, Object.values(urls)), [[urls.A, urls.B]]);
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
  'delete':         'deleteGroup',
  'close tabs':     'closeTabs',
  // by middle click on the group
  'save and close': 'saveAndCloseGroup',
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

// Tabs moved across windows at once are not tracked in their real order, so TST
// must not place them by their indices after all of them are moved.
// See also https://github.com/piroor/treestyletab/issues/4012
export async function testMoveGroupWithTreesToAnotherWindowAndBack(t, { existingWindow, insertBefore, expected }) {
  await t.configure({ autoCollapseExpandSubtreeOnAttach: false, autoCollapseExpandSubtreeOnSelect: false });
  const mainWindow = t.windowId;
  await t.openTabs(`
    P
    A
      a2
      a3
    B
    C
      c2
      c3
    k1
    k2
  `);
  const groups = {
    G1: ['P'],
    G2: ['A', 'a2', 'a3', 'B', 'C', 'c2', 'c3'],
    G3: ['k1', 'k2'],
  };
  const parents = { a2: 'A', a3: 'A', c2: 'C', c3: 'C' };
  const groupIds = {};
  for (const [name, members] of Object.entries(groups)) {
    groupIds[name] = await createGroup(t, ...members);
  }

  const describe = (name, parent, group) => `${name}${parent ? `^${parent}` : ''}@${group}`;
  // waits until tabs are placed as expected and TST tracks the same order
  const assertGroups = async (windowId, groupNames, message) => {
    const getResult = async () => {
      const tabs = await t.tabs(windowId);
      return {
        named: tabs.filter(tab => !!t.nameOf(tab.id)).map(tab => describe(
          t.nameOf(tab.id),
          tab.parentId && t.nameOf(tab.parentId),
          Object.keys(groupIds).find(name => groupIds[name] == tab.groupId)
        )),
        orderMismatch: JSON.stringify(await t.command('internalOrder', { windowId })) != JSON.stringify(tabs.map(tab => tab.id)),
      };
    };
    const expected = {
      named:         groupNames.flatMap(group => groups[group].map(name => describe(name, parents[name], group))),
      orderMismatch: false,
    };
    assert.deepStrictEqual(
      await t.waitFor(getResult, result => JSON.stringify(result) == JSON.stringify(expected), 8000),
      expected,
      message
    );
    await t.settle();
  };
  const move = async (windowId, index) => {
    await t.api('tabGroups.move', groupIds.G2, { windowId, index });
    groupIds.G2 = (await t.command('tabs', {})).find(tab => tab.id == t.id('A')).groupId;
  };

  const otherWindow = await t.openWindow({});
  if (existingWindow) {
    await t.api('tabs.create', { windowId: otherWindow, url: 'about:blank?X' });
    await t.settle();
  }
  await move(otherWindow, -1);
  await assertGroups(otherWindow, ['G2'], 'moved to another window');

  await move(mainWindow, insertBefore ? (await t.api('tabs.get', t.id(insertBefore))).index : -1);
  await assertGroups(mainWindow, expected, 'moved back');
}
testMoveGroupWithTreesToAnotherWindowAndBack.params = {
  'new window, before a group':      { insertBefore: 'P', expected: ['G2', 'G1', 'G3'] },
  'new window, between groups':      { insertBefore: 'k1', expected: ['G1', 'G2', 'G3'] },
  'existing window, before a group': { existingWindow: true, insertBefore: 'P', expected: ['G2', 'G1', 'G3'] },
  'existing window, between groups': { existingWindow: true, insertBefore: 'k1', expected: ['G1', 'G2', 'G3'] },
};
