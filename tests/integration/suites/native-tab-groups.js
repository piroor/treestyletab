/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Operations on native tab groups with the mouse.
import assert from 'assert';

// Firefox saves a group by middle click on it.
export async function testMiddleClickOnGroup(t, { members, collapsed }) {
  const urls = { A: `${t.origin}/?middle-A`, B: `${t.origin}/?middle-B`, C: `${t.origin}/?middle-C` };
  await t.openTabs(`
    A
    B
    C
  `, { urls });
  await t.sleep(1000); // wait until they are loaded
  const groupId = await t.api('tabs.group', { tabIds: t.idsOf(members), createProperties: { windowId: t.windowId } });
  await t.api('tabGroups.update', groupId, { title: 'group', collapsed });
  await t.settle();

  const point = await t.pointOf(`#group-${groupId} tab-item-substance`);
  await t.assertOperable(point);
  await t.moveTo(point);
  await t.press('middle');
  await t.sleep(100);
  await t.release('middle');
  await t.sleep(2000);
  await t.settle();

  const ids = (await t.tabs()).map(tab => tab.id);
  assert.deepStrictEqual(members.filter(name => ids.includes(t.id(name))), [], 'tabs must be closed');
  const saved = await t.chrome(`return Services.wm.getMostRecentWindow('navigator:browser').SessionStore.savedGroups
    .map(group => group.tabs.map(tab => tab.state.entries.at(-1)?.url));`);
  assert.deepStrictEqual(saved, [members.map(name => urls[name])]);
}
testMiddleClickOnGroup.params = {
  'expanded':   { members: ['A', 'B'], collapsed: false },
  'collapsed':  { members: ['A', 'B'], collapsed: true },
  'single tab': { members: ['A'], collapsed: true },
};
