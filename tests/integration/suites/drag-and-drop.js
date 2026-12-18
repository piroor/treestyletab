/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Tests of drag and drop operations with the mouse. Behaviors of the sidebar for
// dropped things are tested in detail with synthesized events, in
// tabs-and-trees/suites/drag-and-drop.js.
import assert from 'assert';
import http from 'http';
import { showShield } from '../input.js';

const TABS = `
  A
  B
  C
`;

export async function testDropTabOnTab(t) {
  await t.openTabs(TABS);
  await t.drag(await t.tabPoint('C'), await t.tabPoint('A'), {
    async whileDragging() {
      assert(await t.dropIndicator(), 'the drop position must be indicated');
    },
  });
  await t.assertTree(`
    A
      C
    B
  `);
}

export async function testDropTabAboveTab(t) {
  await t.openTabs(TABS);
  await t.drag(await t.tabPoint('B'), await t.tabPoint('A', { at: 0.15 }));
  await t.assertTree(`
    B
    A
    C
  `);
}

export async function testDropTabWithControlKey(t) {
  await t.openTabs(TABS);
  const count = (await t.tabs()).length;
  await t.drag(await t.tabPoint('A'), await t.tabPoint('B'), {
    // the key is pressed after dragging is started, because Ctrl-click selects
    // the tab
    async whileDragging() {
      const [x, y] = await t.tabPoint('B');
      await t.keyDown('control');
      await t.moveTo([x - 1, y]);
      await t.sleep(300);
    },
  });
  await t.keyUp('control');
  const tabs = await t.waitFor(() => t.tabs(), tabs => tabs.length > count, 5000);
  const copy = tabs.find(tab => tab.url == 'about:blank?A' && tab.id != t.id('A'));
  assert(copy, 'the tab must be duplicated');
  assert.strictEqual(copy.parentId, t.id('B'));
  assert(!tabs.find(tab => tab.id == t.id('A')).parentId, 'the source is not moved');
}

export async function testDropTreeOnAnotherWindow(t) {
  await t.openTabs(`
    A
      B
    C
  `);
  const sourceWindow = t.windowId;
  await t.placeWindow(sourceWindow, { width: 600 });

  const windowId = await t.openWindow({});
  await t.placeWindow(windowId, { left: 620, width: 600 });
  await t.showSidebar(windowId);
  t.windowId = windowId;
  await t.openTabs('X');
  await t.sleep(500);
  t.windowId = sourceWindow;

  await t.drag(await t.tabPoint('A'), await t.tabPoint('X', { windowId }));
  const find = (tabs, name) => tabs.find(tab => tab.id == t.id(name));
  const tabs = await t.waitFor(
    () => t.command('tabs', {}),
    tabs => find(tabs, 'A')?.windowId == windowId && find(tabs, 'B')?.windowId == windowId,
    5000
  );
  assert.strictEqual(find(tabs, 'A').windowId, windowId);
  assert.strictEqual(find(tabs, 'A').parentId, t.id('X'));
  assert.strictEqual(find(tabs, 'B').parentId, t.id('A'));
  assert.strictEqual(find(tabs, 'C').windowId, sourceWindow);
}

export async function testDropTabOutsideOfWindows(t) {
  await t.openTabs(TABS);
  const sourceWindow = t.windowId;
  await t.placeWindow(sourceWindow, { width: 600 });
  const [x, y, width, height] = await t.inWindow(sourceWindow, `return [win.screenX + win.outerWidth + 100, win.screenY + 100, 300, 300]
    .map(value => Math.round(value * win.devicePixelRatio));`);
  const shield = await showShield({ x, y, width, height });
  try {
    t.processIds.add(shield.processId);
    await t.drag(await t.tabPoint('C'), [x + Math.round(width / 2), y + Math.round(height / 2)]);
    const tab = await t.waitFor(
      async () => (await t.command('tabs', {})).find(tab => tab.id == t.id('C')),
      tab => tab.windowId != sourceWindow,
      5000
    );
    assert.notStrictEqual(tab.windowId, sourceWindow, 'the tab must be moved to a new window');
  }
  finally {
    shield.close();
  }
}

export async function testDropLinkFromWebPage(t) {
  const server = http.createServer((request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=UTF-8' });
    response.end(request.url == '/page' ?
      '<!DOCTYPE html><a href="/dropped" style="display:block;font-size:48px;margin:100px">link</a>' :
      '<!DOCTYPE html>dropped');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    await t.openTabs(TABS, { urls: { A: `${base}/page` } });
    await t.activate('A');
    await t.sleep(1000);
    await t.drag(await t.contentPoint(`${base}/page`, 'a'), await t.tabPoint('C', { at: 0.15 }));
    const url = `${base}/dropped`;
    const dropped = await t.waitFor(
      async () => (await t.tabs()).find(tab => tab.url == url),
      tab => !!tab,
      5000
    );
    assert(dropped, 'the link must be opened in a new tab');
    const indexOf = async name => (await t.tab(name)).index;
    assert(await indexOf('B') < dropped.index && dropped.index < await indexOf('C'), 'at the dropped position');
  }
  finally {
    server.closeAllConnections();
    server.close();
  }
}

export async function testCancelDraggingWithEscapeKey(t) {
  await t.openTabs(TABS);
  await t.drag(await t.tabPoint('C'), await t.tabPoint('A'), {
    async whileDragging() {
      assert(await t.dropIndicator(), 'the drop position must be indicated');
      await t.keyDown('escape');
      await t.keyUp('escape');
      await t.sleep(500);
    },
  });
  await t.assertTree(TABS);
  assert(!await t.dropIndicator(), 'the indicator must disappear');
}

export async function testDropHighlightedTabsInTree(t) {
  await t.openTabs(`
    A
      B
        C
      D
      E
  `);
  await t.activate('B');
  await t.sleep(500);
  const point = await t.tabPoint('D');
  await t.keyDown('control');
  await t.click(point);
  await t.keyUp('control');
  await t.drag(await t.tabPoint('B'), await t.tabPoint('A', { at: 0.15 }));
  await t.assertTree(`
    B
    D
    A
      C
      E
  `);
}
