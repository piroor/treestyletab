/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Common things of tests of dropping on the sidebar, in suites/drag-and-drop*.js.
import assert from 'assert';
import { setup as openSidebar } from './suites/sidebar.js';

export const windowParams = { width: 800, height: 600 };

export const substance = (t, name) => `#tab-${t.id(name)} tab-item-substance`;

export async function setup(t) {
  await openSidebar(t);
  await t.configure({ autoCollapseExpandSubtreeOnAttach: false });
  await t.openTabs(`
    A
    B
    C
  `);
  await t.ready();
}

export async function drop(t, params) {
  const result = await t.command('sidebarDragAndDrop', { windowId: t.windowId, ...params });
  // Also not to miss that the result is broken afterwards, like by the
  // synchronization of the order of tabs.
  await t.idle();
  return result;
}

// Tabs of a window like "A B^A@G": "originals" gives names of tabs, "!" means
// pinned, and "@" is followed by the name of the group. Copies are named like
// D', and groups not listed in "groupNames" are named "N".
export async function describeTabs(t, windowId, { originals = t.ids, groupNames = new Map() } = {}) {
  const tabs = await t.tabs(windowId);
  const nameOf = id => {
    const original = [...originals].find(([_name, tabId]) => tabId == id);
    if (original)
      return original[0];
    const name = tabs.find(tab => tab.id == id)?.url.split('?')[1];
    return originals.has(name) ? `${name}'` : null;
  };
  return tabs.filter(tab => !!nameOf(tab.id)).map(tab =>
    `${nameOf(tab.id)}${tab.pinned ? '!' : ''}${tab.parentId ? `^${nameOf(tab.parentId)}` : ''}${tab.groupId == -1 ? '' : `@${groupNames.get(tab.groupId) || 'N'}`}`
  ).join(' ');
}

// whether the order tracked by TST differs from the real one
export async function isOrderBroken(t, windowId) {
  return JSON.stringify(await t.command('internalOrder', { windowId })) != JSON.stringify((await t.tabs(windowId)).map(tab => tab.id));
}

export async function assertResult(t, getResult, expected) {
  assert.deepStrictEqual(
    await t.waitFor(getResult, result => JSON.stringify(result) == JSON.stringify(expected), 8000),
    expected
  );
}

// "expected" is a list of [window ID, tabs described by describeTabs()].
export async function assertWindows(t, expected, options) {
  const getResult = async () => {
    const result = [];
    for (const [windowId] of expected) {
      result.push([windowId, await describeTabs(t, windowId, options), await isOrderBroken(t, windowId)]);
    }
    return result;
  };
  await assertResult(t, getResult, expected.map(([windowId, tabs]) => [windowId, tabs, false]));
}
