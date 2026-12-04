// get-version, ping, wait-for-shutdown, and ways to send messages
import assert from 'assert';

export async function testPing(t) {
  assert.strictEqual(await t.request('ping'), true);
}

export async function testGetVersion(t) {
  const version = await t.request('get-version');
  assert.match(version, /^\d+\.\d+/);
}

export async function testBulkRequest(t) {
  const responses = await t.helper.command('send', { message: { messages: [
    { type: 'ping' },
    { type: 'get-version' },
    { type: 'get-light-tree', window: t.windowId },
  ] } });
  assert.strictEqual(responses.value[0], true);
  assert.strictEqual(responses.value[1], await t.request('get-version'));
  assert(Array.isArray(responses.value[2]));
}

export async function testMessagesViaConnect(t) {
  await t.openTabs(`
    A
      B
  `);
  await t.helper.command('post', { messages: [{ type: 'collapse-tree', tab: t.id('A') }] });
  const states = await t.waitFor(async () => (await t.tab('A')).states, states => states.includes('subtree-collapsed'));
  assert.match(states, /subtree-collapsed/);
}

export async function testBulkMessagesViaConnect(t) {
  await t.openTabs(`
    A
      B
    C
      D
  `);
  await t.helper.command('post', { messages: [{ messages: [
    { type: 'collapse-tree', tab: t.id('A') },
    { type: 'collapse-tree', tab: t.id('C') },
  ] }] });
  for (const name of ['A', 'C']) {
    const states = await t.waitFor(async () => (await t.tab(name)).states, states => states.includes('subtree-collapsed'));
    assert.match(states, /subtree-collapsed/, name);
  }
}

// TST is reloaded by these tests, to emulate that it is disabled.
async function reloadTST(t) {
  await t.command('reload');
  await t.sleep(10000); // wait until TST is initialized again
  await t.command('environment'); // reopen the page to send messages
}

export async function testReady(t) {
  await t.register({ listeningTypes: ['ready'] });
  await t.clearNotifications();
  await reloadTST(t);
  await t.waitNotification('ready');
}
testReady.freshDevice = true;

export async function testWaitForShutdown(t) {
  await t.helper.command('sendDetached', { name: 'shutdown', message: { type: 'wait-for-shutdown' } });
  await t.sleep(500);
  assert.strictEqual((await t.helper.command('pending', { name: 'shutdown' })).done, false,
                     'the response must not be returned while TST is working');
  await reloadTST(t);
  const result = await t.helper.command('pending', { name: 'shutdown' });
  assert.strictEqual(result.done, true, 'the promise must be settled when TST is unloaded');
  assert(result.error, 'the promise must be rejected');
}
testWaitForShutdown.todo = 'the response is resolved with no value (not rejected): Firefox does so for pending responses of an unloaded addon, so TST cannot reject it';
testWaitForShutdown.freshDevice = true;
