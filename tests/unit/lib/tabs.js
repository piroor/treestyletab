/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Builds tracked tabs and trees without Firefox.
import './environment.js';

const Constants = await import('../../../webextensions/common/constants.js');
const TabsStore = await import('../../../webextensions/common/tabs-store.js');
const { Tab, TabGroup } = await import('../../../webextensions/common/TreeItem.js');
const { configs } = await import('../../../webextensions/common/common.js');
await configs.$loaded;

export { Constants, TabsStore, Tab, TabGroup };

let lastId = 0;

export function rawTab({ windowId, index, ...properties }) {
  const id = ++lastId;
  return {
    id,
    windowId,
    index,
    active:        false,
    attention:     false,
    audible:       false,
    discarded:     false,
    groupId:       -1,
    hidden:        false,
    highlighted:   false,
    incognito:     false,
    pinned:        false,
    status:        'complete',
    title:         `tab ${id}`,
    url:           `https://example.com/${id}`,
    cookieStoreId: 'firefox-default',
    mutedInfo:     { muted: false },
    ...properties,
  };
}

// Tracks tabs defined as a tree, in a new window. Each line is a tab, and its
// indent means the level of the tree. A line can have options after the name:
// "pinned", "hidden", "discarded", "active", "highlighted", "collapsed" (hidden
// by a collapsed ancestor), "subtree-collapsed", "creating", "title=TEXT",
// "url=URL", "group=NAME" (a member of the tab group) and "split=ID" (tabs with the
// same ID are a split view).
export function openWindow(definition, { windowId = ++lastId } = {}) {
  const lines = definition.split('\n').filter(line => !!line.trim());
  const baseIndent = Math.min(...lines.map(line => line.match(/^ */)[0].length));
  const tabs = {};
  const groups = {};
  const ancestors = [];
  lines.forEach((line, index) => {
    const level = (line.match(/^ */)[0].length - baseIndent) / 2;
    const [name, ...options] = line.trim().split(/ +/);
    const properties = {};
    const states = [];
    for (const option of options) {
      const [key, value] = option.split(/=(.*)/s);
      switch (key) {
        case 'pinned':
        case 'hidden':
        case 'discarded':
        case 'active':
        case 'highlighted':
          properties[key] = true;
          break;
        case 'collapsed':
        case 'subtree-collapsed':
        case 'creating':
          states.push(key);
          break;
        case 'group':
          groups[value] ||= TabGroup.track({ id: ++lastId, windowId, title: value, color: 'blue', collapsed: false });
          properties.groupId = groups[value].id;
          break;
        case 'split':
          properties.splitViewId = Number(value);
          break;
        case 'title':
        case 'url':
          properties[key] = value;
          break;
        default:
          throw new Error(`unknown option: ${option}`);
      }
    }
    const tab = Tab.track(rawTab({ windowId, index, ...properties }), { existing: true });
    if (tab.pinned)
      tab.$TST.addState(Constants.kTAB_STATE_PINNED);
    for (const state of states) {
      tab.$TST.addState(state);
    }
    tabs[name] = tab;
    ancestors.length = level;
    ancestors.push(tab);
    if (level > 0) {
      const parent = ancestors[level - 1];
      parent.$TST.children = [...parent.$TST.childIds, tab.id];
    }
  });
  for (const tab of Object.values(tabs)) {
    TabsStore.updateIndexesForTab(tab);
  }
  const names = new Map(Object.entries(tabs).map(([name, tab]) => [tab.id, name]));
  // converts tabs to their names, to compare results easily
  const nameOf = tab => tab ? names.get(tab.id) : tab;
  const namesOf = found => Array.from(found, nameOf).join(' ');
  return { windowId, tabs, groups, nameOf, namesOf };
}

export function closeAllWindows() {
  for (const win of Array.from(TabsStore.windows.values())) {
    for (const tab of win.tabs.values()) {
      TabsStore.removedTabIds.delete(tab.id);
    }
    for (const group of Array.from(win.tabGroups.values())) {
      TabGroup.untrack(group.id);
    }
    win.destroy();
  }
  TabsStore.activeTabInWindow.clear();
}
