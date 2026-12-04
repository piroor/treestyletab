// notifications about tabs and trees, and ways to suppress behaviors of TST
import assert from 'assert';
import { TREE } from '../helpers.js';

// A > (B > C), D, E > F, G
export async function setup(t) {
  await t.openTabs(TREE);
}

const listen = async (t, ...types) => {
  await t.register({ listeningTypes: types, lightTree: true });
  await t.clearNotifications();
};

const isCollapsed = async (t, name) => (await t.tab(name)).states.split(' ').includes('subtree-collapsed');

const ALLOWED_OR_CANCELED = {
  'allowed':  { cancel: false },
  'canceled': { cancel: true },
};

export async function testTreeAttachedAndDetached(t) {
  await listen(t, 'tree-attached', 'tree-detached');
  await t.operate('attach', { parent: t.id('E'), child: t.id('G') });
  const attached = await t.waitNotification('tree-attached');
  assert.deepStrictEqual([attached.tab.id, attached.parent.id], [t.id('G'), t.id('E')]);

  await t.operate('detach', { tab: t.id('G') });
  const detached = await t.waitNotification('tree-detached');
  assert.deepStrictEqual([detached.tab.id, detached.oldParent.id], [t.id('G'), t.id('E')]);
}

export async function testTreeCollapsedStateChanged(t) {
  await listen(t, 'tree-collapsed-state-changed');
  await t.operate('collapse-tree', { tab: t.id('E') });
  await t.waitNotification('tree-collapsed-state-changed', message => message.tab.id == t.id('E') && message.collapsed);
  await t.operate('expand-tree', { tab: t.id('E') });
  await t.waitNotification('tree-collapsed-state-changed', message => message.tab.id == t.id('E') && !message.collapsed);
}

export async function testTabStickyStateChanged(t) {
  await listen(t, 'tab-sticky-state-changed');
  await t.operate('add-tab-state', { tabs: [t.id('E')], state: 'sticky' });
  await t.waitNotification('tab-sticky-state-changed', message => message.tab.id == t.id('E') && message.sticky);
  await t.operate('remove-tab-state', { tabs: [t.id('E')], state: 'sticky' });
  await t.waitNotification('tab-sticky-state-changed', message => message.tab.id == t.id('E') && !message.sticky);
}

export async function testNewTabProcessed(t) {
  await listen(t, 'new-tab-processed');
  const tab = await t.open('H', { url: 'about:blank?H', openerTabId: t.id('E'), active: false });
  const message = await t.waitNotification('new-tab-processed', message => message.tab.id == tab.id);
  // "restored" can be undefined
  assert.deepStrictEqual([!!message.restored, message.duplicated], [false, false]);
  assert.deepStrictEqual(t.names(message.tab.ancestorTabIds), ['E']);
  assert.strictEqual(typeof message.fromExternal, 'boolean');
}

export async function testNewTabProcessedForDuplicatedTab(t) {
  await listen(t, 'new-tab-processed');
  await t.newTabs(['H'], () => t.request('duplicate', { tab: t.id('G') }));
  const message = await t.waitNotification('new-tab-processed', message => message.tab.id == t.id('H'));
  assert.strictEqual(message.duplicated, true);
}

export async function testOriginalTabOfDuplicatedTab(t) {
  await listen(t, 'new-tab-processed');
  await t.newTabs(['H'], () => t.request('duplicate', { tab: t.id('G') }));
  const message = await t.waitNotification('new-tab-processed', message => message.tab.id == t.id('H'));
  assert.strictEqual(message.originalTab?.id, t.id('G'));
}
testOriginalTabOfDuplicatedTab.todo = '"originalTab" is not provided for tabs duplicated by TST (background/api-tabs-listener.js)';

export async function testTryHandleNewTab(t, { cancel }) {
  // autofixing also must be suppressed to prevent attaching
  await t.reply({ 'try-handle-newtab': cancel, 'try-fixup-tree-on-tab-moved': cancel });
  await listen(t, 'try-handle-newtab', 'try-fixup-tree-on-tab-moved');
  await t.activate('E');
  await t.open('H', { url: 'about:blank?H', openerTabId: t.id('E'), active: false });
  const message = await t.waitNotification('try-handle-newtab', message => message.tab.id == t.id('H'));
  assert.strictEqual(message.activeTab.id, t.id('E'));
  assert.strictEqual(message.openerTab?.id, t.id('E'));
  assert.strictEqual(message.context, 'with-opener');
  await t.settle();
  assert.strictEqual((await t.tab('H')).parentId, cancel ? null : t.id('E'));
}
testTryHandleNewTab.params = ALLOWED_OR_CANCELED;

export async function testTryFixupTreeOnTabMoved(t, { cancel }) {
  await t.reply({ 'try-fixup-tree-on-tab-moved': cancel });
  await listen(t, 'try-fixup-tree-on-tab-moved');
  const index = (await t.api('tabs.get', t.id('F'))).index;
  await t.api('tabs.move', t.id('G'), { index }); // between E and F
  const message = await t.waitNotification('try-fixup-tree-on-tab-moved', message => message.tab.id == t.id('G'));
  assert.strictEqual(message.action, 'attach');
  assert.strictEqual(message.parent?.id, t.id('E'));
  assert.deepStrictEqual([typeof message.fromIndex, message.toIndex], ['number', index]);
  await t.settle({ quiet: 500 });
  assert.strictEqual((await t.tab('G')).parentId, cancel ? null : t.id('E'));
}
testTryFixupTreeOnTabMoved.params = ALLOWED_OR_CANCELED;

export async function testTryMoveFocusFromCollapsingTree(t, { cancel }) {
  await t.reply({ 'try-move-focus-from-collapsing-tree': cancel });
  await listen(t, 'try-move-focus-from-collapsing-tree');
  await t.activate('F');
  await t.operate('collapse-tree', { tab: t.id('E') });
  const message = await t.waitNotification('try-move-focus-from-collapsing-tree');
  assert.strictEqual(message.tab.id, t.id('F'));
  await t.settle({ quiet: 500 });
  await t.assertActive(cancel ? 'F' : 'E');
}
testTryMoveFocusFromCollapsingTree.params = ALLOWED_OR_CANCELED;

// notification => how to trigger it, and the notified tab
const EXPANSIONS = {
  'try-expand-tree-from-focused-parent':        { trigger: t => t.activate('E'), tab: 'E' },
  'try-expand-tree-from-focused-collapsed-tab': { trigger: t => t.activate('F'), tab: 'F' },
  'try-expand-tree-from-attached-child':        { trigger: t => t.request('attach', { parent: t.id('E'), child: t.id('G') }), tab: 'E' },
};

export async function testTryExpandTree(t, { type, cancel }) {
  const { trigger, tab } = EXPANSIONS[type];
  await t.activate('A');
  await t.operate('collapse-tree', { tab: t.id('E') });
  await t.reply({ [type]: cancel });
  await listen(t, type);
  await trigger(t);
  const message = await t.waitNotification(type);
  assert.strictEqual(t.nameOf(message.tab.id), tab);
  if (type == 'try-expand-tree-from-attached-child')
    assert.strictEqual(message.child?.id, t.id('G'));
  await t.settle({ quiet: 1000 });
  assert.strictEqual(await isCollapsed(t, 'E'), cancel);
}
testTryExpandTree.configs = {
  autoCollapseExpandSubtreeOnSelect: true,
  unfocusableCollapsedTab:           true,
  autoExpandOnAttached:              true,
};
testTryExpandTree.params = Object.fromEntries(Object.keys(EXPANSIONS).flatMap(type => [
  [`${type} allowed`, { type, cancel: false }],
  [`${type} canceled`, { type, cancel: true }],
]));

export async function testTryCollapseTreeFromOtherExpansion(t, { cancel }) {
  await t.activate('D');
  await t.operate('collapse-tree', { tab: t.id('E') });
  await t.reply({ 'try-collapse-tree-from-other-expansion': cancel });
  await listen(t, 'try-collapse-tree-from-other-expansion');
  await t.activate('E'); // E is expanded, and A is collapsed
  await t.waitNotification('try-collapse-tree-from-other-expansion', message => message.tab.id == t.id('A'));
  await t.settle({ quiet: 1000 });
  assert.strictEqual(await isCollapsed(t, 'A'), !cancel);
}
testTryCollapseTreeFromOtherExpansion.configs = { autoCollapseExpandSubtreeOnSelect: true };
testTryCollapseTreeFromOtherExpansion.params = ALLOWED_OR_CANCELED;

// commands are emulated with clicks on items of the context menu of tabs
const COMMANDS = {
  'try-collapse-tree-from-collapse-command':     { command: 'collapseTreeRecursively', collapse: true },
  'try-collapse-tree-from-collapse-all-command': { command: 'collapseAll', collapse: true },
  'try-expand-tree-from-expand-command':         { command: 'expandTreeRecursively', collapse: false },
  'try-expand-tree-from-expand-all-command':     { command: 'expandAll', collapse: false },
};

const runCommand = (t, command) =>
  t.send({ type: 'contextMenu-click', info: { menuItemId: command }, tab: { id: t.id('E') } });

export async function testTryCollapseOrExpandFromCommand(t, { type, cancel }) {
  const { command, collapse } = COMMANDS[type];
  if (!collapse)
    await t.operate('collapse-tree', { tab: t.id('E') });
  await t.reply({ [type]: cancel });
  await listen(t, type);
  await runCommand(t, command);
  await t.waitNotification(type, message => message.tab.id == t.id('E'));
  await t.settle({ quiet: 1000 });
  assert.strictEqual(await isCollapsed(t, 'E'), cancel ? !collapse : collapse);
}
testTryCollapseOrExpandFromCommand.params = Object.fromEntries(Object.keys(COMMANDS).flatMap(type => [
  [`${type} allowed`, { type, cancel: false }],
  [`${type} canceled`, { type, cancel: true }],
]));

export async function testRecursivelyExpandedOfCollapseCommand(t) {
  await listen(t, 'try-collapse-tree-from-collapse-command');
  await runCommand(t, 'collapseTreeRecursively');
  const message = await t.waitNotification('try-collapse-tree-from-collapse-command');
  assert.strictEqual(typeof message.recursivelyExpanded, 'boolean');
}
testRecursivelyExpandedOfCollapseCommand.todo = 'the property is "recursivelyCollapsed" instead of documented "recursivelyExpanded" (background/commands.js)';

export async function testBlockGrouping(t, { blocked }) {
  if (blocked)
    assert.strictEqual(await t.request('block-grouping'), true);
  const count = (await t.tabs()).length;
  await t.openAll(['H', 'I', 'J'].map(name => [name, { url: `about:blank?${name}` }]), { parallel: true });
  await t.settle({ quiet: 1000 });
  assert.strictEqual((await t.tabs()).length - count, blocked ? 3 : 4, 'a group tab is opened unless blocked');
  if (blocked)
    assert.strictEqual(await t.request('unblock-grouping'), true);
}
testBlockGrouping.configs = {
  autoGroupNewTabs:           true,
  autoGroupNewTabsFromOthers: true,
  warnOnAutoGroupNewTabs:     false,
};
testBlockGrouping.params = {
  'not blocked': { blocked: false },
  'blocked':     { blocked: true },
};
