// Runs tests on an extension page, and reports results to the Node process
// (../run.js) via storage.sync.
'use strict';

import { nextFrame, configs } from '/common/common.js';
import * as ApiTabsListener from '/background/api-tabs-listener.js';
import * as Utils from './utils.js';

import * as TestContextMenu from './test-context-menu.js';
import * as TestHidden from './test-hidden.js';
import * as TestNewTab from './test-new-tab.js';
import * as TestSuccessor from './test-successor.js';
import * as TestTree from './test-tree.js';
import * as TestCloseParentBehavior from './test-close-parent-behavior.js';
import * as TestSidebar from './test-sidebar.js';

const NO_RESET_CONFIG_KEYS = new Set([
  'debug',
  'logFor',
  'style', // prevent reloading of the background page
  'useCachedTree' // prevent reloading of the background page
]);

let mLastReport = 0;
let mPromisedReported = Promise.resolve();
function report(detail) {
  const key = `testreport:${String(++mLastReport).padStart(6, '0')}`;
  // an item of storage.sync must be smaller than 8KB
  for (const name of ['message', 'expected', 'actual', 'stack']) {
    if (detail[name] != null)
      detail[name] = String(detail[name]).slice(0, 1000);
  }
  mPromisedReported = mPromisedReported.then(() => browser.storage.sync.set({ [key]: detail }));
}

function backupConfigs() {
  const values = {};
  for (const key of Object.keys(configs.$default).sort()) {
    values[key] = configs[key];
  }
  return JSON.parse(JSON.stringify(values));
}

async function restoreConfigs(values) {
  const resetConfigs = {};
  for (const key of Object.keys(values)) {
    if (!NO_RESET_CONFIG_KEYS.has(key))
      resetConfigs[key] = values[key];
  }
  await Utils.setConfigs(resetConfigs);
  await nextFrame();
}

const mParams = new URLSearchParams(window.location.search);

// same format as the URL parameter of webextensions/tests/runner.html
function parseMatchers() {
  return (mParams.get('tests') || '')
    .split(',')
    .map(part => part.trim())
    .filter(part => !!part)
    .map(part => {
      const matched = part.match(/^\/([^/]+)\/(i)?$/);
      return matched ?
        new RegExp(matched[1], matched[2] || '') :
        new RegExp(`^${part}$`, 'i');
    });
}

async function runAll() {
  const matchers = parseMatchers();
  const suites = [
    TestContextMenu,
    TestHidden,
    TestNewTab,
    TestSuccessor,
    TestTree,
    TestCloseParentBehavior,
    TestSidebar,
  ];
  const allTests = suites.flatMap(tests => Object.keys(tests)
    .filter(name => name.startsWith('test') &&
                    (matchers.length == 0 ||
                     matchers.some(matcher => matcher.test(name))))
    .map(name => ({ tests, name })));
  // tests are distributed to multiple Firefox instances running in parallel
  const [shard, shards] = (mParams.get('shard') || '0/1').split('/').map(Number);
  for (const { tests, name } of allTests.filter((_test, index) => index % shards == shard)) {
    await restoreConfigs(configs.$default);
    report({ type: 'start', name });
    const startAt = Date.now();
    let error = null;
    try {
      await tests.setup?.();
      await tests[name]();
    }
    catch(e) {
      error = e;
    }
    try {
      await tests.teardown?.();
    }
    catch(e) {
      error ||= e;
    }
    report({
      type:     !error ? 'success' : error.name == 'AssertionError' ? 'failure' : 'error',
      name,
      duration: Date.now() - startAt,
      message:  error ? (error.name == 'AssertionError' ? error.message : String(error)) : null,
      expected: error?.expected ?? null,
      actual:   error?.actual ?? null,
      stack:    error?.stack ?? null,
    });
  }
}

async function run() {
  await configs.$loaded;
  ApiTabsListener.init();
  ApiTabsListener.start();
  const configValues = backupConfigs();
  await runAll();
  ApiTabsListener.destroy();
  await restoreConfigs(configValues);
  report({ type: 'done' });
}

window.addEventListener('DOMContentLoaded', run, { once: true });
