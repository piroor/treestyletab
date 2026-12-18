/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// open-all-bookmarks-with-structure
import assert from 'assert';

// "> " in titles means the depth in the tree
async function createBookmarks(t) {
  const create = params => t.api('bookmarks.create', params);
  const folder = await create({ title: 'test-folder' });
  const children = [];
  for (const [title, name] of [['A', 'a'], ['> B', 'b'], ['C', 'c']]) {
    children.push(await create({ parentId: folder.id, title, url: `about:blank?${name}` }));
  }
  const subFolder = await create({ parentId: folder.id, title: 'sub' });
  await create({ parentId: subFolder.id, title: 'D', url: 'about:blank?d' });
  return { folder, children };
}

async function openBookmarks(t, params) {
  const count = (await t.tabs()).length;
  await t.request('open-all-bookmarks-with-structure', params);
  await t.waitFor(() => t.tabs(), tabs => tabs.length >= count + 4);
  await t.settle({ quiet: 1000 });
  const tabs = (await t.tabs()).slice(count);
  const query = tab => tab.url.includes('group-tab.html') ? 'group' : tab.url.replace(/^.*\?/, '');
  const byId = new Map(tabs.map(tab => [tab.id, query(tab)]));
  return tabs.map(tab => `${byId.get(tab.parentId) || ''}>${query(tab)}`);
}

export async function testOpenFolder(t, { recursively, expected }) {
  const { folder } = await createBookmarks(t);
  try {
    assert.deepStrictEqual(await openBookmarks(t, { id: folder.id, discarded: false, recursively }), expected);
  }
  finally {
    await t.api('bookmarks.removeTree', folder.id);
  }
}
testOpenFolder.params = {
  'not recursively': { recursively: false, expected: ['>group', 'group>a', 'a>b', 'group>c'] },
  'recursively':     { recursively: true, expected: ['>group', 'group>a', 'a>b', 'group>c', 'group>d'] },
};

export async function testOpenBookmarkOpensItsFolder(t) {
  const { folder, children } = await createBookmarks(t);
  try {
    assert.deepStrictEqual(await openBookmarks(t, { id: children[2].id, discarded: false }), ['>group', 'group>a', 'a>b', 'group>c']);
  }
  finally {
    await t.api('bookmarks.removeTree', folder.id);
  }
}
