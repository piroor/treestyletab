/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Launches Firefox and controls it via the Marionette protocol.
//
// * On WSL, Firefox installed on the host Windows is used.
// * On Linux (and Windows), Firefox installed on the system itself is used.
// The path of Firefox can be specified with the environment variable "FIREFOX".
import fs from 'fs';
import net from 'net';
import os from 'os';
import path from 'path';
import { spawn, execFileSync } from 'child_process';

const ADDON_ID = 'treestyletab@piro.sakura.ne.jp';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function detectPlatform() {
  if (process.platform == 'win32')
    return 'windows';
  if (process.platform != 'linux')
    return process.platform;
  const version = fs.readFileSync('/proc/version', 'utf8');
  if (!/microsoft/i.test(version))
    return 'linux';
  return /WSL2|microsoft-standard/i.test(version) ? 'wsl2' : 'wsl1';
}

const platform = detectPlatform();
const isWSL = platform.startsWith('wsl');

// "/init" requires "argv[0]" after the path of the executable, if the interpreter
// is registered with the "P" flag.
function isArgv0Required() {
  const directory = '/proc/sys/fs/binfmt_misc';
  return fs.readdirSync(directory)
    .filter(name => name.startsWith('WSLInterop'))
    .some(name => /^flags: .*P/m.test(fs.readFileSync(path.join(directory, name), 'utf8')));
}

// Windows executables on WSL may not have the executable permission, depending
// on the mount options of the drive. They can be launched via "/init" then.
function windowsCommand(executable, args) {
  try {
    fs.accessSync(executable, fs.constants.X_OK);
    return [executable, args];
  }
  catch(_error) {
    return ['/init', [executable, ...(isArgv0Required() ? [executable] : []), ...args]];
  }
}

function toUnixPath(windowsPath) {
  return execFileSync('wslpath', ['-u', windowsPath], { encoding: 'utf8' }).trim();
}

// Converts a path to the form understandable for the launched Firefox.
function toFirefoxPath(localPath) {
  return isWSL ?
    execFileSync('wslpath', ['-w', localPath], { encoding: 'utf8' }).trim() :
    localPath;
}

function powershellPath() {
  if (!isWSL)
    return 'powershell.exe';
  return toUnixPath('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe');
}

// Runs PowerShell on Windows asynchronously, to communicate via its stdio.
function spawnPowerShell(args, options) {
  const allArgs = ['-NoProfile', '-NonInteractive', ...args];
  const [command, commandArgs] = isWSL ? windowsCommand(powershellPath(), allArgs) : [powershellPath(), allArgs];
  return spawn(command, commandArgs, { ...options, cwd: isWSL ? '/mnt/c' : undefined });
}

function runPowerShell(script) {
  const args = ['-NoProfile', '-NonInteractive', '-Command', `[Console]::OutputEncoding = [Text.Encoding]::UTF8; ${script}`];
  const [command, commandArgs] = isWSL ? windowsCommand(powershellPath(), args) : [powershellPath(), args];
  return execFileSync(command, commandArgs, { encoding: 'utf8', cwd: isWSL ? '/mnt/c' : undefined }).trim();
}

function createWorkDirectory() {
  // Firefox on Windows cannot use profiles on the WSL file system certainly,
  // and Firefox installed with snap cannot access "/tmp".
  const base = isWSL ? toUnixPath(runPowerShell('[IO.Path]::GetTempPath()')) :
    platform == 'linux' ? os.homedir() :
      os.tmpdir();
  return fs.mkdtempSync(path.join(base, 'tst-sync-test-'));
}

function findFirefox() {
  const specified = process.env.FIREFOX;
  if (specified)
    return isWSL && /^[a-z]:/i.test(specified) ? toUnixPath(specified) : specified;

  if (platform == 'linux')
    return 'firefox';

  const candidates = [
    'C:\\Program Files\\Mozilla Firefox\\firefox.exe',
    'C:\\Program Files (x86)\\Mozilla Firefox\\firefox.exe',
  ].map(candidate => isWSL ? toUnixPath(candidate) : candidate);
  const found = candidates.find(candidate => fs.existsSync(candidate));
  if (!found)
    throw new Error('Firefox is not found. Specify its path with the environment variable "FIREFOX".');
  return found;
}

// WSL2 cannot connect to the loopback address of the host Windows, so we relay
// the connection with a PowerShell process running on the host.
const RELAY_SCRIPT = port => `
$ErrorActionPreference = 'Stop'
$client = New-Object Net.Sockets.TcpClient('127.0.0.1', ${port})
$stream = $client.GetStream()
$input = [Console]::OpenStandardInput()
$output = [Console]::OpenStandardOutput()
$up = $input.CopyToAsync($stream)
$buffer = New-Object byte[] 65536
while (($length = $stream.Read($buffer, 0, $buffer.Length)) -gt 0) {
  $output.Write($buffer, 0, $length)
  $output.Flush()
}
`;

function connect(port) {
  if (platform == 'wsl2' || process.env.TST_TEST_USE_RELAY) {
    const encoded = Buffer.from(RELAY_SCRIPT(port), 'utf16le').toString('base64');
    const args = ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded];
    const [command, commandArgs] = isWSL ? windowsCommand(powershellPath(), args) : [powershellPath(), args];
    const relay = spawn(command, commandArgs, { stdio: ['pipe', 'pipe', 'inherit'], cwd: isWSL ? '/mnt/c' : undefined });
    return Promise.resolve({
      onData: listener => relay.stdout.on('data', listener),
      write:  data => relay.stdin.write(data),
      close:  () => relay.kill(),
    });
  }
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, '127.0.0.1', () => resolve({
      onData: listener => socket.on('data', listener),
      write:  data => socket.write(data),
      close:  () => socket.destroy(),
    }));
    socket.on('error', reject);
  });
}

function createClient(connection) {
  let buffer = Buffer.alloc(0);
  let lastId = 0;
  const pending = new Map();
  connection.onData(data => {
    buffer = Buffer.concat([buffer, data]);
    while (true) {
      const colon = buffer.indexOf(':');
      const length = colon > 0 ? Number(buffer.subarray(0, colon)) : NaN;
      if (!(buffer.length >= colon + 1 + length))
        return;
      const message = JSON.parse(buffer.subarray(colon + 1, colon + 1 + length));
      buffer = buffer.subarray(colon + 1 + length);
      if (!Array.isArray(message))
        continue;
      const [, id, error, result] = message;
      const { resolve, reject } = pending.get(id);
      pending.delete(id);
      if (error)
        reject(new Error(error.message));
      else
        resolve(result);
    }
  });
  return (command, params = {}) => new Promise((resolve, reject) => {
    pending.set(++lastId, { resolve, reject });
    const json = JSON.stringify([0, lastId, command, params]);
    connection.write(`${Buffer.byteLength(json)}:${json}`);
  });
}

async function launchFirefox({ name, workDirectory, headless = true, prefs = {} }) {
  const profile = path.join(workDirectory, `profile-${name}`);
  fs.mkdirSync(profile);
  fs.writeFileSync(path.join(profile, 'user.js'), Object.entries({
    'marionette.port':                            0, // the actual port is written to "MarionetteActivePort"
    'browser.shell.checkDefaultBrowser':          false,
    'browser.aboutwelcome.enabled':               false,
    'app.update.disabledForTesting':              true,
    'datareporting.policy.dataSubmissionEnabled': false,
    'privacy.userContext.enabled':                true,
    ...prefs,
  }).map(([key, value]) => `user_pref(${JSON.stringify(key)}, ${JSON.stringify(value)});`).join('\n'));

  const executable = findFirefox();
  const args = ['-marionette', ...(headless ? ['-headless'] : []), '-no-remote', '-profile', toFirefoxPath(profile), '--remote-allow-system-access'];
  if (platform != 'linux')
    args.push('-wait-for-browser');
  const [command, commandArgs] = isWSL ? windowsCommand(executable, args) : [executable, args];
  const child = spawn(command, commandArgs, {
    env: {
      ...process.env,
      MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1',
      // pass the environment variable to the Windows process
      WSLENV:                         [process.env.WSLENV, 'MOZ_REMOTE_ALLOW_SYSTEM_ACCESS'].filter(value => !!value).join(':'),
    },
    stdio: 'ignore',
    cwd:   isWSL ? '/mnt/c' : undefined,
  });
  let launchError = null;
  child.on('error', error => launchError = error);

  const portFile = path.join(profile, 'MarionetteActivePort');
  let connection = null;
  for (let i = 0; i < 120 && !connection; i++) {
    await wait(500);
    if (launchError)
      throw new Error(`failed to launch Firefox (${executable}): ${launchError.message}`);
    if (!fs.existsSync(portFile))
      continue;
    const port = parseInt(fs.readFileSync(portFile, 'utf8'));
    if (port)
      connection = await connect(port).catch(_error => null);
  }
  if (!connection)
    throw new Error(`cannot connect to Firefox (${executable})`);

  const call = createClient(connection);
  await call('WebDriver:NewSession');
  await call('Marionette:SetContext', { value: 'chrome' });

  // Accesses the storage.sync of the addon. This is used both to control the
  // addon and to emulate synchronization by Firefox Sync.
  const accessStorage = async (addonId, method, arg) => {
    const { value: result } = await call('WebDriver:ExecuteAsyncScript', {
      script: `const [method, arg, id, done] = arguments;
        const { extensionStorageSync } = ChromeUtils.importESModule('resource://gre/modules/ExtensionStorageSync.sys.mjs');
        extensionStorageSync[method]({ id }, arg, {}).then(value => done({ value }), error => done({ error: String(error) }));`,
      args: [method, arg, addonId],
    });
    if (result.error)
      throw new Error(result.error);
    return result.value;
  };

  // Operations for an addon. "command" runs a command defined in test-hook.js,
  // or in a test only addon using the same protocol.
  const channel = addonId => {
    let lastCommandId = 0;
    return {
      get:    () => accessStorage(addonId, 'get', null),
      set:    items => accessStorage(addonId, 'set', items),
      remove: keys => accessStorage(addonId, 'remove', keys),
      async command(command, args, timeout = 60000) {
        const id = ++lastCommandId;
        await this.set({ testcmd: { id, command, args } });
        for (let elapsed = 0; elapsed < timeout; elapsed += 20) {
          await wait(20);
          const items = await this.get();
          if (items.testresult?.id !== id)
            continue;
          const { value, error } = JSON.parse(Array.from(
            { length: items.testresult.parts },
            (_value, i) => items[`testresult:${i}`]
          ).join(''));
          if (error)
            throw new Error(error);
          return value;
        }
        throw new Error(`timeout: ${name} ${command}`);
      },
    };
  };

  // runs a script in the browser, which gives an error message or null to the
  // callback
  const runScript = async (script, ...args) => {
    const { value: error } = await call('WebDriver:ExecuteAsyncScript', { script, args });
    if (error)
      throw new Error(error);
  };

  // Input events are given to the window selected for the session.
  const selectFrontWindow = async () => {
    const handles = await call('WebDriver:GetWindowHandles');
    for (const handle of handles) {
      await call('WebDriver:SwitchToWindow', { handle, focus: false });
      const { value: isFront } = await call('WebDriver:ExecuteScript', {
        script: `return window == Services.wm.getMostRecentWindow('navigator:browser');`,
      });
      if (isFront)
        return;
    }
    throw new Error('cannot select the front window');
  };

  // Runs a function in the content of the page whose URL includes the string.
  // This is available also for pages in private windows, which cannot be
  // accessed from the background page.
  const runInPage = async (url, operation, params) => {
    const { value: initial } = await call('WebDriver:GetWindowHandle');
    await call('Marionette:SetContext', { value: 'content' });
    try {
      // handles of tabs in the content context
      for (const handle of await call('WebDriver:GetWindowHandles')) {
        await call('WebDriver:SwitchToWindow', { handle, focus: false });
        const { value: currentURL } = await call('WebDriver:GetCurrentURL');
        if (!currentURL.includes(url))
          continue;
        const { value } = await call('WebDriver:ExecuteScript', {
          script: `return (${operation})(window, arguments[0]);`,
          args:   [params],
        });
        return value;
      }
      throw new Error(`no page: ${url}`);
    }
    finally {
      await call('Marionette:SetContext', { value: 'chrome' });
      await call('WebDriver:SwitchToWindow', { handle: initial, focus: false });
    }
  };

  const tst = channel(ADDON_ID);
  return {
    // There is no WebExtensions API to create or remove split views yet, so
    // features of Firefox are called directly. "operation" is one of "create",
    // "unsplit" and "reverse".
    splitView: (operation, tabIds) => runScript(`const [operation, ids, addonId, done] = arguments;
      try {
        const { ExtensionParent } = ChromeUtils.importESModule('resource://gre/modules/ExtensionParent.sys.mjs');
        const tabs = ids.map(id => ExtensionParent.apiManager.global.tabTracker.getTab(id));
        const gBrowser = tabs[0].ownerDocument.defaultView.gBrowser;
        if (operation == 'create') {
          if (!gBrowser.addTabSplitView(tabs, { insertBefore: tabs[0] }))
            return done('cannot create a split view');
        }
        else if (operation == 'unsplit')
          tabs[0].splitview.unsplitTabs();
        else
          tabs[0].splitview.reverseTabs();
        done(null);
      }
      catch(error) {
        done(String(error));
      }`, operation, tabIds, ADDON_ID),
    // There is no WebExtensions API to control mini windows. "operation" is one of
    // "open", "close" (the close button), "closeWindow" (Ctrl-Shift-W and others)
    // and "restore" (the button to put the tab back).
    miniWindow: (operation, tabId) => runScript(`const [operation, id, done] = arguments;
      try {
        const { ExtensionParent } = ChromeUtils.importESModule('resource://gre/modules/ExtensionParent.sys.mjs');
        const tab = ExtensionParent.apiManager.global.tabTracker.getTab(id);
        if (operation == 'open') {
          const { MiniWindowManager } = ChromeUtils.importESModule('moz-src:///browser/components/miniwindow/MiniWindowManager.sys.mjs');
          MiniWindowManager.popTabs([tab], 'tab_context_menu').then(() => done(null), error => done(String(error)));
          return;
        }
        const doc = tab.ownerDocument;
        if (!doc.documentElement.hasAttribute('mini-window'))
          return done('not in a mini window');
        const command = doc.getElementById({
          close:       'mini-window-close-button',
          closeWindow: 'cmd_closeWindow',
          restore:     'mini-window-restore-button',
        }[operation]);
        // the window of the script must not be closed before it finishes
        Services.tm.dispatchToMainThread(() => command.doCommand());
        done(null);
      }
      catch(error) {
        done(String(error));
      }`, operation, tabId),
    runInPage,
    ...tst,
    call,
    channel,
    messages: async () => Object.fromEntries(
      Object.entries(await tst.get()).filter(([key]) => key.startsWith('message:'))
    ),
    installAddon:    (directory, options = {}) => call('Addon:Install', { path: toFirefoxPath(directory), temporary: true, ...options }),
    setAddonEnabled: (addonId, enabled) => runScript(`const [id, enabled, done] = arguments;
      const { AddonManager } = ChromeUtils.importESModule('resource://gre/modules/AddonManager.sys.mjs');
      AddonManager.getAddonByID(id)
        .then(addon => enabled ? addon.enable() : addon.disable())
        .then(() => done(null), error => done(String(error)));`, addonId, enabled),
    // "method" is "reload" or "uninstall"
    stopAddon: (addonId, method) => runScript(`const [id, method, done] = arguments;
      const { AddonManager } = ChromeUtils.importESModule('resource://gre/modules/AddonManager.sys.mjs');
      AddonManager.getAddonByID(id)
        .then(addon => addon[method]())
        .then(() => done(null), error => done(String(error)));`, addonId, method),
    // Closes all sidebars and tabs showing pages of TST.
    closeAddonPages: () => runScript(`const [id, done] = arguments;
      const base = 'moz-extension://' + WebExtensionPolicy.getByID(id).mozExtensionHostname + '/';
      for (const win of Services.wm.getEnumerator('navigator:browser')) {
        win.SidebarController.hide();
        for (const tab of Array.from(win.gBrowser.tabs)) {
          if (tab.linkedBrowser.currentURI.spec.startsWith(base))
            win.gBrowser.removeTab(tab);
        }
      }
      done(null);`, ADDON_ID),
    // Opens a page of TST in a tab of the front window.
    openAddonPage: path => runScript(`const [id, path, done] = arguments;
      const win = Services.wm.getMostRecentWindow('navigator:browser');
      win.gBrowser.addTrustedTab('moz-extension://' + WebExtensionPolicy.getByID(id).mozExtensionHostname + path);
      done(null);`, ADDON_ID, path),
    // Emulates another addon with "chrome_url_overrides.newtab".
    overrideNewTabPage: url => runScript(`const [url, done] = arguments;
      const { AboutNewTab } = ChromeUtils.importESModule('resource:///modules/AboutNewTab.sys.mjs');
      AboutNewTab.newTabURL = url;
      done(null);`, url),
    resetNewTabPage: () => runScript(`const [done] = arguments;
      const { AboutNewTab } = ChromeUtils.importESModule('resource:///modules/AboutNewTab.sys.mjs');
      AboutNewTab.resetNewTabURL();
      done(null);`),
    // Adds a search engine and makes it the default one. "url" must include
    // "{searchTerms}".
    addDefaultSearchEngine: (name, url) => runScript(`const [name, url, done] = arguments;
      (async () => {
        const service = Services.search ||
          ChromeUtils.importESModule('moz-src:///toolkit/components/search/SearchService.sys.mjs').SearchService;
        await service.init();
        const engine = await service.addUserEngine({ name, url });
        await service.setDefault(engine, 0);
      })().then(() => done(null), error => done(String(error)));`, name, url),
    // The original default engine becomes the default again.
    removeSearchEngine: name => runScript(`const [name, done] = arguments;
      (async () => {
        const service = Services.search ||
          ChromeUtils.importESModule('moz-src:///toolkit/components/search/SearchService.sys.mjs').SearchService;
        await service.removeEngine(service.getEngineByName(name), 0);
      })().then(() => done(null), error => done(String(error)));`, name),
    hideSidebars: () => runScript(`const [done] = arguments;
      for (const win of Services.wm.getEnumerator('navigator:browser')) {
        win.SidebarController.hide();
      }
      done(null);`),
    // Opens the actual sidebar of TST in the front window.
    showSidebar: () => runScript(`const [id, done] = arguments;
      const win = Services.wm.getMostRecentWindow('navigator:browser');
      const sidebarId = Array.from(win.SidebarController.sidebars.keys()).find(key => key.includes('treestyletab'));
      win.SidebarController.show(sidebarId).then(() => done(null), error => done(String(error)));`, ADDON_ID),
    // Performs real input events (see "WebDriver:PerformActions") to the browser.
    // Coordinates are relative to the front window.
    // Keys and buttons are kept pressed after the actions, if "release" is false.
    async performActions(actions, { release = true } = {}) {
      const { value: initial } = await call('WebDriver:GetWindowHandle');
      await selectFrontWindow();
      try {
        await call('WebDriver:PerformActions', { actions });
        if (release)
          await call('WebDriver:ReleaseActions');
      }
      finally {
        // other commands fail if the selected window is closed
        await call('WebDriver:SwitchToWindow', { handle: initial, focus: false });
      }
    },
    // Inputs a text with a composition session of IME, to the focused field.
    compose: text => runScript(`const [text, done] = arguments;
      const win = Services.wm.getMostRecentWindow('navigator:browser');
      const processor = Cc['@mozilla.org/text-input-processor;1'].createInstance(Ci.nsITextInputProcessor);
      if (!processor.beginInputTransactionForTests(win))
        return done('cannot begin an input transaction');
      processor.setPendingCompositionString(text);
      processor.appendClauseToPendingComposition(text.length, processor.ATTR_RAW_CLAUSE);
      processor.setCaretInPendingComposition(text.length);
      processor.flushPendingComposition();
      win.setTimeout(() => {
        processor.commitComposition();
        done(null);
      }, 300);`, text),
    // center of the web page shown in the front window
    contentPosition: () => call('WebDriver:ExecuteScript', {
      script: `const win = Services.wm.getMostRecentWindow('navigator:browser');
        const { x, y, width, height } = win.gBrowser.selectedBrowser.getBoundingClientRect();
        return { x: Math.round(x + (width / 2)), y: Math.round(y + (height / 2)) };`,
    }).then(({ value }) => value),
    // position of the contents of the actual sidebar in the front window
    sidebarPosition: () => call('WebDriver:ExecuteScript', {
      script: `const win = Services.wm.getMostRecentWindow('navigator:browser');
        const { x, y } = win.SidebarController.browser.getBoundingClientRect();
        return { x, y };`,
    }).then(({ value }) => value),
    // Grants optional permissions, which are granted by users in actual cases.
    grantPermissions: (permissions, origins = []) => call('WebDriver:ExecuteAsyncScript', {
      script: `const [permissions, origins, id, done] = arguments;
        const { ExtensionPermissions } = ChromeUtils.importESModule('resource://gre/modules/ExtensionPermissions.sys.mjs');
        ExtensionPermissions.add(id, { permissions, origins }, WebExtensionPolicy.getByID(id).extension)
          .then(() => done(null), error => done(String(error)));`,
      args: [permissions, origins, ADDON_ID],
    }).then(({ value: error }) => {
      if (error)
        throw new Error(error);
    }),
    // Revokes optional permissions, which are revoked by users in actual cases.
    revokePermissions: (permissions, origins = []) => call('WebDriver:ExecuteAsyncScript', {
      script: `const [permissions, origins, id, done] = arguments;
        const { ExtensionPermissions } = ChromeUtils.importESModule('resource://gre/modules/ExtensionPermissions.sys.mjs');
        ExtensionPermissions.remove(id, { permissions, origins }, WebExtensionPolicy.getByID(id).extension)
          .then(() => done(null), error => done(String(error)));`,
      args: [permissions, origins, ADDON_ID],
    }).then(({ value: error }) => {
      if (error)
        throw new Error(error);
    }),
    async quit() {
      await Promise.race([call('Marionette:Quit', { flags: ['eForceQuit'] }).catch(() => {}), wait(5000)]);
      await wait(500);
      connection.close();
      child.kill();
    },
  };
}

async function removeWorkDirectory(workDirectory) {
  // kill remaining processes using the directory
  try {
    if (platform == 'linux')
      execFileSync('pkill', ['-KILL', '-f', path.basename(workDirectory)], { stdio: 'ignore' });
    else
      runPowerShell(`Get-CimInstance Win32_Process -Filter "Name='firefox.exe'" | Where-Object { $_.CommandLine -like '*${path.basename(workDirectory)}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`);
  }
  catch(_error) { // "pkill" fails if there is no process
  }
  await wait(2000);
  try {
    fs.rmSync(workDirectory, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  }
  catch(error) {
    console.log(`cannot remove ${workDirectory}: ${error.message}`);
  }
}

export { platform, wait, toFirefoxPath, runPowerShell, spawnPowerShell, createWorkDirectory, removeWorkDirectory, launchFirefox };
