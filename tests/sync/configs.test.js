// Tests of behaviors of the Configs library required by features to sync data.
'use strict';

const assert = require('assert');
const path = require('path');
const src = require('fs').readFileSync(path.join(__dirname, '../../submodules/webextensions-lib-configs/Configs.js'), 'utf8');
const listeners = [], writes = [], errors = [];
const local = {};
global.browser = { storage: {
  local: { get: async () => ({}), set: async v => Object.assign(local, v), remove: async keys => keys.forEach(k => delete local[k]) },
  sync: { get: async () => ({ a: 5 }), set: async v => { writes.push(['set', v]); if (v.b == 'huge') throw new Error('quota'); }, remove: async k => writes.push(['remove', k]) },
  onChanged: { addListener: l => listeners.push(l) } }, runtime: { sendMessage: async () => [], onMessage: { addListener() {} } } };
global.location = { href: 'x' };
console.error = (...args) => errors.push(args);
const Configs = new Function(src + '\nreturn Configs;')();
const c = new Configs({ a: 1, b: '' }, { localKeys: [] });
const wait = () => new Promise(r => setTimeout(r, 50));
const synced = () => writes.filter(w => !JSON.stringify(w).includes('__ConfigsMigration'));
(async () => {
  await c.$loaded; await wait();
  assert.equal(c.a, 5); assert.equal(local.a, 5);
  assert.deepStrictEqual(synced(), [], 'no write back on load');
  listeners[0]({ a: { oldValue: 5, newValue: 7 } }, 'sync'); await wait();
  assert.equal(c.a, 7); assert.equal(local.a, 7);
  listeners[0]({ a: { oldValue: 7 } }, 'sync'); await wait();
  assert.equal(c.a, 1); assert(!('a' in local));
  assert.deepStrictEqual(synced(), [], 'no write back on changes');
  c.a = 3; c.b = 'huge'; await wait();
  assert.equal(synced().length, 2, 'own changes are synced');
  assert.equal(errors.length, 1, 'failure is caught');
  c.sync = false;
  const before = c.a;
  listeners[0]({ a: { oldValue: before, newValue: 9 } }, 'sync'); await wait();
  assert.equal(c.a, before, 'change ignored while disabled');
  listeners[0]({ a: { oldValue: before } }, 'sync'); await wait();
  assert.equal(c.a, before, 'removal ignored while disabled');
  c.sync = true;
  listeners[0]({ a: { oldValue: before, newValue: 9 } }, 'sync'); await wait();
  assert.equal(c.a, 9);
  console.log('OK  behaviors of the Configs library');
  process.exit(0);
})().catch(e => { console.log(e); process.exit(1); });
