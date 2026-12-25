/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Operations and assertions available in tests. Tabs are identified with names,
// and tree structures are written with indents, like:
//
//   A
//     B     <= a child of A
//       C   <= a child of B
//   D
import assert from 'assert';
import { wait } from '../lib/firefox.js';

// Converts an indented tree to a list like "A => B => C". "?" means a parent tab
// which has no name.
function parseTree(tree) {
  const lines = tree.split('\n').filter(line => line.trim() != '');
  const baseIndent = Math.min(...lines.map(line => line.match(/^ */)[0].length));
  const ancestors = [];
  return lines.map(line => {
    const depth = (line.match(/^ */)[0].length - baseIndent) / 2;
    const [name, ...options] = line.trim().split(/\s+/);
    ancestors.length = depth;
    const parents = Array.from(ancestors, ancestor => ancestor || '?');
    ancestors[depth] = name;
    return { name, options, parent: ancestors[depth - 1] || null, chain: [...parents, name].join(' => ') };
  }).filter(item => item.name != '?');
}

class TestContext {
  constructor(device, environment) {
    this.device      = device;
    this.k           = environment.constants;
    this.timings     = environment.timings;
    this.origin      = environment.origin;
    this.ids         = new Map(); // name => tab id
    this.windows     = [];
    this.windowId    = null;
  }

  command(name, args) {
    return this.device.command(name, args);
  }

  api(method, ...args) {
    return this.command('api', { method, args });
  }

  // Opens tabs continuously ("parallel: false") or at the same time.
  async openAll(definitions, { parallel = false } = {}) {
    const tabs = await this.command('apis', {
      calls: definitions.map(([_name, params]) => ({ method: 'tabs.create', args: [{ windowId: this.windowId, ...params }] })),
      parallel,
    });
    definitions.forEach(([name], i) => this.ids.set(name, tabs[i].id));
  }

  // calls an API for each list of arguments at the same time
  apiAll(...calls) {
    return this.command('apis', { calls: calls.map(([method, ...args]) => ({ method, args })), parallel: true });
  }

  // ===== preparation =====

  async setUp(configs) {
    await this.command('configure', {
      reset:  true,
      values: {
        treatTreeAsExpandedOnClosedWithNoSidebar: false,
        // each item can be an object, or a function receiving constants
        ...Object.assign({}, ...[configs].flat(Infinity).map(item => typeof item == 'function' ? item(this.k) : item)),
      },
    });
  }

  async tearDown() {
    for (const id of this.windows.reverse()) {
      await this.api('windows.remove', id).catch(() => {});
    }
  }

  configure(values) {
    return this.command('configure', { values });
  }

  async openWindow(params = {}) {
    const { id } = await this.api('windows.create', params);
    this.windows.push(id);
    this.windowId ||= id;
    await this.settle();
    return id;
  }

  // Opens tabs with an indented tree. Options can be written after each name:
  // "pinned", "active", "index=N", "container=N", and "opener=NAME" (for an
  // opener opened already). Tabs are placed at the
  // index of the line (1 origin) by default, except pinned tabs.
  async openTabs(tree, { urls = {}, verify = true } = {}) {
    const autoGroupNewTabs = await this.command('getConfig', { key: 'autoGroupNewTabs' });
    if (autoGroupNewTabs)
      await this.configure({ autoGroupNewTabs: false });

    const items = parseTree(tree);
    let active = null;
    const names = new Set(items.map(item => item.name));
    const definitions = items.map(({ name, options, parent }, i) => {
      const params = {
        windowId: this.windowId,
        url:      urls[name] || `about:blank?${name}`,
        active:   false, // prepare all tabs in background, otherwise they may be misordered!
      };
      let opener = options.find(option => option.startsWith('opener='))?.slice(7) || parent;
      if (opener && !names.has(opener))
        opener = this.id(opener);
      if (options.includes('pinned'))
        params.pinned = true;
      else
        params.index = i + 1;
      for (const option of options) {
        const [key, value] = option.split('=');
        if (key == 'index')
          params.index = Number(value);
        if (key == 'container')
          params.cookieStoreId = Number(value) ? `firefox-container-${value}` : 'firefox-default';
        if (key == 'active')
          active = name;
      }
      return { name, opener, params };
    });
    for (const [name, id] of Object.entries(await this.command('openTabs', { definitions }))) {
      this.ids.set(name, id);
    }
    if (active)
      await this.activate(active);
    await this.settle();

    if (autoGroupNewTabs)
      await this.configure({ autoGroupNewTabs });

    if (verify)
      await this.assertTree(tree, 'tabs must be initialized with specified structure');
  }

  // ===== operations =====

  async open(name, params = {}) {
    const tab = await this.api('tabs.create', { windowId: this.windowId, ...params });
    this.ids.set(name, tab.id);
    return tab;
  }

  id(name) {
    assert(this.ids.has(name), `unknown tab: ${name}`);
    return this.ids.get(name);
  }

  idsOf(names) {
    return names.map(name => this.id(name));
  }

  async activate(...names) {
    for (const name of names) {
      await this.api('tabs.update', this.id(name), { active: true });
    }
    await this.settle({ quiet: 150 });
  }

  async update(name, properties) {
    await this.api('tabs.update', this.id(name), properties);
    await this.settle();
  }

  // closes tabs like the user does on the tab bar of Firefox
  async close(...names) {
    const ids = this.idsOf(names);
    await this.api('tabs.remove', ids);
    await this.waitUntilClosed(ids);
    await this.settle();
  }

  // closes tabs like the user does in the sidebar
  async closeInSidebar(...names) {
    for (const id of this.idsOf(names)) {
      await this.send({ type: this.k.kCOMMAND_REMOVE_TABS_BY_MOUSE_OPERATION, tabIds: [id] });
      await this.settle();
    }
  }

  // moves tabs to the top like the user does on the tab bar of Firefox
  async moveToTop(...names) {
    for (const id of this.idsOf(names)) {
      await this.api('tabs.move', id, { index: 0 });
      await this.settle();
    }
  }

  // creates a split view with two tabs, like the context menu on the tab bar
  async split(left, right) {
    await this.device.splitView('create', this.idsOf([left, right]));
    await this.settle();
  }

  // removes the split view including the tab
  async unsplit(name) {
    await this.device.splitView('unsplit', [this.id(name)]);
    await this.settle();
  }

  // swaps positions of tabs in the split view including the tab
  async reverseSplit(name) {
    await this.device.splitView('reverse', [this.id(name)]);
    await this.settle();
  }

  async discard(...names) {
    await this.api('tabs.discard', this.idsOf(names));
    await this.settle({ quiet: 150 });
  }

  async hide(...names) {
    await this.api('tabs.hide', this.idsOf(names));
    await this.settle();
  }

  async show(...names) {
    await this.api('tabs.show', this.idsOf(names));
    await this.settle();
  }

  // "name" can be "*" for all tabs
  async collapse(name, type = 'collapse-tree') {
    await this.send({
      type:     `treestyletab:api:${type}`,
      tabId:    name == '*' ? name : this.id(name),
      windowId: this.windowId,
    });
    await this.settle();
  }

  expand(name) {
    return this.collapse(name, 'expand-tree');
  }

  send(message, options = {}) {
    return this.command('sendMessage', { message, ...options });
  }

  // performs the task, and gives names to new tabs in the order of their positions
  async newTabs(names, task) {
    await this.settle({ quiet: 150 });
    const oldIds = new Set((await this.tabs()).map(tab => tab.id));
    await task();
    await this.waitFor(() => this.tabs(), tabs => tabs.filter(tab => !oldIds.has(tab.id)).length >= names.length, 5000);
    await this.settle();
    const newTabs = (await this.tabs()).filter(tab => !oldIds.has(tab.id));
    assert.strictEqual(newTabs.length, names.length, `${names.length} new tab(s) must be opened`);
    newTabs.forEach((tab, i) => this.ids.set(names[i], tab.id));
    return newTabs;
  }

  // ===== observation =====

  settle(options) {
    return this.command('settle', options);
  }

  // Waits until TST has no delayed task and nothing is changed, to check that
  // the state is not changed afterwards.
  idle(options) {
    return this.command('idle', options);
  }

  // Waits until TST has no delayed task after preparation of tabs, so the
  // sidebar reflects them. The quiet period can be short, because following
  // operations are not expected to be affected by later changes.
  ready() {
    return this.idle({ quiet: 100 });
  }

  // Waits until contents of all tabs are loaded.
  async waitLoaded() {
    const loading = tabs => tabs.filter(tab => tab.status != 'complete');
    const tabs = await this.waitFor(() => this.command('tabs', {}), tabs => loading(tabs).length == 0, 5000);
    assert.deepStrictEqual(loading(tabs).map(tab => tab.url), [], 'tabs must be loaded');
    await this.ready();
  }

  sleep(ms) {
    return wait(ms);
  }

  waitSuccessors() {
    return this.send({ type: this.k.kCOMMAND_WAIT_UNTIL_SUCCESSORS_UPDATED });
  }

  tabs(windowId = this.windowId) {
    return this.command('tabs', { windowId });
  }

  async tab(name) {
    const tab = (await this.tabs()).find(tab => tab.id == this.id(name));
    assert(tab, `the tab ${name} is not found`);
    return tab;
  }

  async waitFor(getter, condition, timeout = 3000) {
    const startAt = Date.now();
    while (true) {
      const result = await getter();
      if (condition(result) || Date.now() - startAt >= timeout)
        return result;
      await wait(25);
    }
  }

  waitUntilClosed(ids) {
    return this.waitFor(() => this.tabs(), tabs => !tabs.some(tab => ids.includes(tab.id)), 5000);
  }

  nameOf(id) {
    return [...this.ids].find(([_name, tabId]) => tabId == id)?.[0] || null;
  }

  // ===== assertions =====

  // A parent must be placed before its children, and all tabs between them must
  // be its descendants.
  async assertValidTree(message = 'broken tree') {
    const tabs = await this.tabs();
    const parents = new Map(tabs.map(tab => [tab.id, tab.parentId]));
    const isDescendant = (id, ancestorId) => !!id && (parents.get(id) == ancestorId || isDescendant(parents.get(id), ancestorId));
    for (const [index, tab] of tabs.entries()) {
      if (!tab.parentId)
        continue;
      const parentIndex = tabs.findIndex(other => other.id == tab.parentId);
      assert(parentIndex > -1 && parentIndex < index &&
             tabs.slice(parentIndex + 1, index).every(other => isDescendant(other.id, tab.parentId)),
             `${message}: ${tabs.map(other => `${this.nameOf(other.id) || '?'}${other.parentId ? `<${this.nameOf(other.parentId) || '?'}` : ''}`).join(' ')}`);
    }
  }

  // Compares the order and ancestors of tabs written in the expected tree. Other
  // tabs are ignored.
  // With "by: 'opener'", openers of tabs are treated as parents. It is for tabs
  // opened from pinned tabs, which cannot be parents in the tree.
  async assertTree(expected, message = 'unexpected tree structure', { by = 'tree' } = {}) {
    // A list like ['A', 'B', 'A => C'] can be given also, for cases where
    // positions of tabs don't agree with the tree structure.
    const items = Array.isArray(expected) ?
      expected.map(chain => ({ name: chain.split(' => ').pop(), chain })) :
      parseTree(expected);
    const ids = new Set(items.map(item => this.id(item.name)));
    const tabs = await this.tabs();
    const byId = new Map(tabs.map(tab => [tab.id, tab]));
    const chain = tab => {
      const parentId = by == 'opener' && tab.openerTabId > 0 && tab.openerTabId != tab.id ?
        tab.openerTabId :
        tab.parentId;
      if (!parentId)
        return this.nameOf(tab.id) || '?';
      const parent = ids.has(parentId) && byId.get(parentId);
      return `${parent ? chain(parent) : '?'} => ${this.nameOf(tab.id) || '?'}`;
    };
    assert.deepStrictEqual(
      tabs.filter(tab => ids.has(tab.id)).map(chain),
      items.map(item => item.chain),
      message
    );
  }

  // The sidebar page of the window must be laid out in the direction.
  async assertDirection(rtl) {
    const { classes } = await this.command('sidebarDom', { windowId: this.windowId, selector: ':root' });
    assert.strictEqual(classes.includes('rtl'), !!rtl, `the direction of the sidebar: ${classes.join(' ')}`);
  }

  // Compares split views written like ['B C', 'E F'], in the order of tabs.
  async assertSplits(expected, message = 'unexpected split views') {
    const splits = new Map();
    for (const tab of await this.tabs()) {
      if (tab.splitViewId === undefined || tab.splitViewId == -1)
        continue;
      if (!splits.has(tab.splitViewId))
        splits.set(tab.splitViewId, []);
      splits.get(tab.splitViewId).push(this.nameOf(tab.id) || '?');
    }
    assert.deepStrictEqual(Array.from(splits.values(), names => names.join(' ')), expected, message);
  }

  async assertActive(name, message) {
    const active = (await this.tabs()).find(tab => tab.active);
    assert.strictEqual(this.nameOf(active.id), name, message);
  }

  async assertClosed(names, message) {
    const ids = new Set((await this.tabs()).map(tab => tab.id));
    assert.deepStrictEqual(names.filter(name => ids.has(this.id(name))), [], message);
  }

  async assertOpen(names, message) {
    const ids = new Set((await this.tabs()).map(tab => tab.id));
    assert.deepStrictEqual(names.filter(name => ids.has(this.id(name))), names, message);
  }
}

export { TestContext, parseTree };
