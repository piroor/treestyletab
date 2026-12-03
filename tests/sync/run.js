// Tests of features to send tabs to other devices.
// Two instances of Firefox work as two devices, and Firefox Sync is emulated by
// copying items of storage.sync between them. Run with "make test".
'use strict';

const assert = require('assert');
const path = require('path');
const { platform, wait, createWorkDirectory, removeWorkDirectory, launchFirefox } = require('../lib/firefox');
const { prepareAddon, inject } = require('../lib/addon');

function prepareSyncTestAddon(destination) {
  prepareAddon(destination);
  const configs = path.join(destination, 'extlib/Configs.js');
  // to emulate slow loading, and to know whether the sync storage is read
  inject(configs, 'lockedKeys.push(...this._lockedDefaultKeys);', `const { testDelay } = await browser.storage.local.get('testDelay');
      if (testDelay)
        await new Promise(resolve => setTimeout(resolve, testDelay));
      $&`);
  inject(configs, 'this.$listeningChanges = true;', '$&\n      window.testSyncAtCheck = this.sync;');
}

const results = [];
async function check(label, task) {
  let result = `OK  ${label}`;
  try {
    await task();
  }
  catch(error) {
    result = `NG  ${label} : ${error.message.slice(0, 600)}`;
  }
  results.push(result);
  console.log(result);
}

(async () => {
  console.log(`platform: ${platform}`);
  const url = name => `http://sync-test.invalid/${name}`;
  const workDirectory = createWorkDirectory();
  const addon = path.join(workDirectory, 'addon');
  let A, B;
  let failed = false;
  try {
    prepareSyncTestAddon(addon);
    A = await launchFirefox({ name: 'A', workDirectory });
    B = await launchFirefox({ name: 'B', workDirectory });
    const legacy = ['syncDevices', 'syncDevicesLocalCache', 'syncLastMessageTimestamp', 'chunkedSyncData0', 'chunkedSyncData7', 'chunkedSyncDataLocal0'];
    await A.set(Object.fromEntries(legacy.map(k => [k, 'x'])));
    for (const d of [A, B]) {
      await d.installAddon(addon);
    }
    await wait(10000);

    let a, b;
    await check('device ids are initialized and unique', async () => {
      a = await A.command('info'); b = await B.command('info');
      assert(a.device.id && b.device.id && a.device.id != b.device.id);
    });
    await check('migration removes old data from storage.sync on startup', async () => {
      const keys = Object.keys(await A.get());
      assert.deepStrictEqual(legacy.filter(k => keys.includes(k)), []);
      assert.equal(a.flag, true);
    });
    await check('migration removes old data from storage.local', async () => {
      assert.deepStrictEqual(await A.command('migrateLocal'), []);
    });

    const aId = a.device.id, bId = b.device.id;
    const entries = async d => Object.fromEntries(Object.entries(await d.get()).filter(([k]) => k.startsWith('device:')));
    // emulate synchronization of device information
    const syncDevices = async () => { const x = await entries(A), y = await entries(B); await A.set(y); await B.set(x); await wait(2000); };
    await check('each device stores its own key only', async () => {
      assert.deepStrictEqual(Object.keys(await entries(A)), ['device:' + aId]);
      assert.deepStrictEqual(Object.keys(await entries(B)), ['device:' + bId]);
      assert(!('syncDevices' in await A.get()));
    });
    await syncDevices();
    await check('both devices know each other', async () => {
      for (const d of [A, B]) assert.deepStrictEqual(Object.keys((await d.command('info')).devices).sort(), [aId, bId].sort());
      assert.equal((await A.command('others')).length, 1);
    });

    const deliver = async (items) => { await B.set(items); await wait(5000); };
    const syncRemoval = async sent => A.remove(Object.keys(sent));
    const received = async () => B.command('tabs');
    const reset = async () => {
      for (const d of [A, B]) { const keys = Object.keys(await d.messages()); if (keys.length) await d.remove(keys); }
      await B.command('closeTabs'); await wait(1000);
    };

    let single;
    await check('single tab: stored by sender, opened and removed by receiver', async () => {
      await A.command('send', { urls: [url('single')], to: bId });
      single = await A.messages();
      assert.equal(Object.keys(single).length, 1);
      assert(Object.keys(single)[0].startsWith(`message:${bId}:`));
      await deliver(single);
      assert.deepStrictEqual((await received()).map(t => t.url), [url('single')]);
      assert.deepStrictEqual(await B.messages(), {});
      await syncRemoval(single);
    });
    await reset();

    await check('restored message is not received twice', async () => {
      await deliver(single);
      assert.deepStrictEqual(await received(), []);
      assert.deepStrictEqual(await B.messages(), {});
    });

    await check('large tree: split, waits for all parts, keeps structure', async () => {
      const urls = Array.from({ length: 30 }, (_, i) => url(`tree${i}`));
      const longUrls = urls.map(u => `${u}?${'x'.repeat(300)}`);
      await A.command('send', { urls, pad: 300, to: bId, tree: true }, 90000);
      const sent = await A.messages();
      const keys = Object.keys(sent);
      assert(keys.length > 1, `parts: ${keys.length}`);
      await deliver({ [keys[0]]: sent[keys[0]] });
      assert.deepStrictEqual(await received(), [], 'opened before all parts arrived');
      await deliver(sent);
      await wait(5000);
      const tabs = await received();
      assert.equal(tabs.length, 30);
      assert.deepStrictEqual(tabs.map(t => t.url), urls);
      assert(tabs.every((t, i) => t.length == longUrls[i].length));
      assert.deepStrictEqual(tabs.map(t => t.parent), urls.map((_, i) => i == 0 ? null : i == 2 ? urls[1] : urls[0]));
      assert.deepStrictEqual(await B.messages(), {});
      await syncRemoval(sent);
    });
    await reset();

    await check('send to all devices with a single tab', async () => {
      await A.command('send', { urls: [url('all')] });
      const sent = await A.messages();
      assert.equal(Object.keys(sent).length, 1);
      await deliver(sent);
      assert.deepStrictEqual((await received()).map(t => t.url), [url('all')]);
      await syncRemoval(sent);
    });
    await reset();

    await check('quota exceeded: nothing is stored, queued message survives', async () => {
      await A.command('send', { urls: [url('queued')], to: bId });
      const before = await A.messages();
      const urls = Array.from({ length: 12 }, (_, i) => url(`huge${i}`));
      await A.command('send', { urls, pad: 8000, to: bId, tree: true }, 90000);
      assert.deepStrictEqual(Object.keys(await A.messages()).sort(), Object.keys(before).sort());
      await A.remove(Object.keys(before));
    });

    await check('expired message is removed without being opened', async () => {
      const [key, value] = Object.entries(single)[0];
      await deliver({ [key]: { ...value, id: 'expired', timestamp: Date.now() - 15 * 86400000 } });
      assert.deepStrictEqual(await received(), []);
      assert.deepStrictEqual(await B.messages(), {});
    });

    await check('renaming is reflected to the own key and to the other device', async () => {
      await A.command('rename', { name: 'renamed device' });
      await wait(3000);
      assert.equal((await entries(A))['device:' + aId].name, 'renamed device');
      await B.set({ ['device:' + aId]: (await entries(A))['device:' + aId] });
      await wait(2000);
      assert.deepStrictEqual(await B.command('others'), ['renamed device']);
    });

    const bKey = 'device:' + bId;
    const bInfo = (await entries(B))[bKey];
    await check('device updated 2 days ago is not expired', async () => {
      await A.set({ [bKey]: { ...bInfo, timestamp: Date.now() - 2 * 86400000 } });
      await wait(2000);
      assert((await A.command('info')).devices[bId]);
    });

    await check('device updated 15 days ago is expired and its key is removed', async () => {
      await A.set({ [bKey]: { ...bInfo, timestamp: Date.now() - 15 * 86400000 } });
      await wait(2000);
      assert(!(await A.command('info')).devices[bId]);
      assert(!(bKey in await entries(A)));
    });

    await check('removing a device removes its key and messages to it', async () => {
      await A.set({ [bKey]: bInfo });
      await wait(2000);
      await A.command('send', { urls: [url('orphan')], to: bId });
      await A.command('removeDevice', { id: bId });
      await wait(2000);
      assert(!(await A.command('info')).devices[bId]);
      assert.deepStrictEqual(await A.messages(), {});
      assert(!(bKey in await entries(A)));
    });

    await check('a running device restores its information removed by others', async () => {
      await B.remove(bKey);
      await wait(2000);
      assert(bKey in await entries(B));
    });

    await check('device info without id is repaired, and the old key is removed', async () => {
      await A.command('dropId');
      await wait(3000);
      const info = await A.command('info');
      assert(info.device.id && info.device.id != aId);
      assert.equal(info.device.name, 'no id device');
      const own = Object.keys(await entries(A)).filter(k => k != bKey);
      assert.deepStrictEqual(own, ['device:' + info.device.id]);
    });

    await check('containers are matched by their names, not ids', async () => {
      await A.command('createContainers', { names: ['alpha', 'beta', 'only-a'] });
      await B.command('createContainers', { names: ['beta', 'alpha'] });
      await reset();
      const to = (await B.command('info')).device.id;
      await A.command('sendContainerTabs', { url: url('c'), names: ['alpha', 'beta', 'only-a'], to });
      const sent = await A.messages();
      await deliver(sent);
      assert.deepStrictEqual(await B.command('containerTabs'), ['alpha', 'beta', null]);
      await syncRemoval(sent);
    });
    await reset();

    await check('opens a new normal window if there is only a popup window', async () => {
      const to = (await B.command('info')).device.id;
      await B.command('popupOnly');
      await wait(4000);
      const handles = await B.call('WebDriver:GetWindowHandles');
      await B.call('WebDriver:SwitchToWindow', { handle: handles[handles.length - 1], focus: false });
      await A.command('send', { urls: [url('popup-case')], to });
      const sent = await A.messages();
      await deliver(sent);
      await wait(3000);
      const windows = await B.command('windows');
      assert.deepStrictEqual(windows.map(w => w.type).sort(), ['normal', 'popup']);
      assert.deepStrictEqual(windows.find(w => w.type == 'normal').urls, [url('popup-case')]);
    });

    await check('disabling stops all sync, and takes effect without restart', async () => {
      await A.command('setConfig', { key: 'syncEnabled', value: true });
      const bInfoNow = (await B.command('info')).device;
      await A.set({ ['device:' + bInfoNow.id]: bInfoNow });
      await wait(2000);
      for (const k of Object.keys(await A.messages())) await A.remove([k]);

      await A.command('setConfig', { key: 'syncEnabled', value: false });
      await wait(2000);
      assert.deepStrictEqual(await A.command('others'), [], 'no devices while disabled');
      await A.command('send', { urls: [url('disabled')], to: bInfoNow.id });
      assert.deepStrictEqual(await A.messages(), {}, 'nothing sent while disabled');
      await A.command('setConfig', { key: 'baseIndent', value: 1 });
      await A.command('setConfig', { key: 'syncUnsendableUrlPattern', value: '^about:' });
      await wait(1000);
      assert.notEqual((await A.get()).syncUnsendableUrlPattern, '^about:', 'general configs are not synced');
      await A.set({ syncSentTabsNotificationTimeout: 1234 });
      await wait(1500);
      assert.notEqual(await A.command('getConfig', { key: 'syncSentTabsNotificationTimeout' }), 1234, 'remote change is ignored');

      await A.command('setConfig', { key: 'syncEnabled', value: true });
      await wait(3000);
      assert((await A.command('others')).length > 0, 'devices are restored');
      await A.set({ syncSentTabsNotificationTimeout: 4321 });
      await wait(1500);
      assert.equal(await A.command('getConfig', { key: 'syncSentTabsNotificationTimeout' }), 4321, 'remote change is applied again');
      await A.command('setConfig', { key: 'syncUnsendableUrlPattern', value: '^(about:.*|file:.*)$' });
      await wait(1000);
      assert.equal((await A.get()).syncUnsendableUrlPattern, '^(about:.*|file:.*)$', 'own changes are synced again');
    });

    await check('messages kept while disabled are received on enabling', async () => {
      await B.command('closeTabs');
      for (const k of Object.keys(await B.messages())) await B.remove([k]);
      const to = (await B.command('info')).device.id;
      await B.command('setConfig', { key: 'syncEnabled', value: false });
      await wait(1000);
      await A.command('send', { urls: [url('later')], to });
      const sent = await A.messages();
      await deliver(sent);
      assert.deepStrictEqual(await B.command('tabs'), []);
      await B.command('setConfig', { key: 'syncEnabled', value: true });
      await wait(4000);
      assert.deepStrictEqual((await B.command('tabs')).map(t => t.url), [url('later')]);
      await syncRemoval(sent);
    });

    await check('device list is stable (no endless writing)', async () => {
      const before = JSON.stringify(await entries(A));
      await wait(5000);
      assert.equal(JSON.stringify(await entries(A)), before);
    });

    // This restarts the addon, so it must be the last part.
    for (const [label, enabled, delay] of [
      ['startup: sync storage is not read while disabled', false, 0],
      ['startup: configs are loaded even if loading is slow, while disabled', false, 500],
      ['startup: configs are loaded even if loading is slow, while enabled', true, 500],
    ]) {
      await check(label, async () => {
        await A.command('restart', { enabled, delay });
        await wait(10000);
        const state = await A.command('startupState');
        assert(state.loadedAfter !== null, 'configs.$loaded is not resolved');
        assert.equal(state.syncAtCheck, enabled);
      });
    }
  }
  catch(error) {
    failed = true;
    console.log('FATAL', error);
  }
  finally {
    for (const device of [A, B]) {
      if (device)
        await device.quit();
    }
    await removeWorkDirectory(workDirectory);
    const passed = results.filter(result => result.startsWith('OK')).length;
    console.log(`\n${passed}/${results.length} passed`);
    process.exit(failed || passed != results.length ? 1 : 0);
  }
})();
