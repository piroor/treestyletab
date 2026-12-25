/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Things happening while the sidebar is initialized slowly.
import assert from 'assert';

// The sidebar gets the tree at first and starts to process messages after that,
// so later changes of the tree must be applied even if it isn't ready yet.
export async function testTreeChangeWhileInitializing(t) {
  await t.openTabs(`
    A
    B
      C
    D
  `);
  const names = ['A', 'B', 'C', 'D'];
  // null while tabs are not rendered yet
  const levels = async () => {
    const levels = await t.command('sidebarLevels', { windowId: t.windowId });
    return levels && names.map(name => levels[t.id(name)]).join(' ');
  };

  await t.openWindow({
    url:    `${t.k.kSHORTHAND_URIS.tabbar}?windowId=${t.windowId}&delayInitialization=6000`,
    type:   'popup',
    width:  600,
    height: 500,
  });
  const pong = await t.waitFor(
    () => t.send({ type: t.k.kCOMMAND_PING_TO_SIDEBAR, windowId: t.windowId }).catch(() => null),
    pong => !!pong,
    5000
  );
  assert(pong, 'the sidebar must start to process messages');
  await t.send({ type: 'treestyletab:api:attach', parent: t.id('A'), child: t.id('B') });
  await t.send({ type: 'treestyletab:api:attach', parent: t.id('C'), child: t.id('D') });
  await t.assertTree(`
    A
      B
        C
          D
  `);
  assert.strictEqual(await levels(), null, 'the tree must be changed before the initialization finishes');

  await t.waitFor(levels, levels => !!levels, 10000);
  await t.idle();
  assert.strictEqual(await levels(), '0 1 2 3');
}
