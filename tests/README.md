# Automated tests

Run `make test` at the root of the project.

| Command | Tests |
|---|---|
| `make test` | `make test-tabs-and-trees`, `make test-sync` and `make test-api` |
| `make test-tabs-and-trees` | behaviors of tabs and trees (`tests/tabs-and-trees/suites/`) |
| `make test-sync` | features to send tabs to other devices (`tests/sync/`) |
| `make test-api` | APIs for other addons (`tests/api/`) |
| `make test-dom-updater` | benchmark of DOMUpdater and morphdom (`tests/dom-updater/`, not included in `make test`) |

Scenarios for manual tests are in `scenario.md`.

`make lint` at the root of the project also checks files in this directory
(`eslint.config.mjs`).

## Requirements

* Submodules (`git submodule update --init`)
* Node.js, make, and tools required to build the addon (`npm`, `jq`)
* Firefox
  * On WSL, Firefox installed on the host Windows is used.
  * On Linux, Firefox installed on the system is used.
  * The path can be specified with the environment variable `FIREFOX`.

## CI

Tests are run on GitHub Actions (`.github/workflows/test.yml`) for each push.
All tests are run:

* when a pull request is merged,
* when they are run manually from the "Actions" tab, and
* when there is no record of the last run on the branch.

Otherwise only these tests are run:

* ones not succeeded last time: failed ones, ones not finished, and new ones,
* ones in changed files of `*/suites/`, and
* about a fifth of other succeeded ones, chosen in rotation.

The rotation is based on the run number of the workflow: tests are divided into
5 groups (`TEST_INTERVAL`) by their names, and the group matching the number is
run. So breakage of a test succeeded before may be detected only some pushes
later. The number is shared by all branches and not changed by re-running, so it
is not guaranteed that every test is run within 5 pushes to a branch.

Changes of common files of tests (`context.js`, `lib/` and so on) are not
detected.

The record is the directory specified with the environment variable
`TEST_RESULTS_DIR`, passed to the next run as an artifact (`test-results`).
It works also on local: tests recorded as succeeded there are skipped, except
ones in turn of `TEST_TURN` if `TEST_INTERVAL` is also specified.

## How it works

* Headless Firefox instances are launched with temporary profiles, and controlled
  via Marionette (`lib/firefox.js`).
* A copy of the addon with test only modules (`lib/test-hook.js` and so on) is
  installed temporarily. The original source is not modified.
* Tests run on Node.js. Test only modules in the background page just operate and
  observe tabs, on commands given via `storage.sync`.
* Tests except the benchmark are run by the common runner (`lib/runner.js`).
* `sync/run.js` uses two Firefox instances as two devices. Firefox Sync is
  emulated by copying items of `storage.sync` between them, so the actual
  synchronization is not tested and no account is required.
* `dom-updater/run.js` runs the benchmark in the background page. The number of
  tries can be changed with the environment variable `TRIES`.

## Tests of sending tabs to devices

They are written in `sync/suites/`, in the same notation as tests of tabs and
trees. Each test receives operations defined in `sync/context.js`:

```js
export async function testSendToAllDevices({ url, send, deliver, received }) {
  await deliver(await send({ urls: [url('all')] }));
  assert.deepStrictEqual((await received()).map(tab => tab.url), [url('all')]);
}
```

Each test starts with two devices (`A` and `B`) knowing each other. A test with
the property `freshDevices` uses new profiles instead. If it is a function, it is
called before the addon is installed.

`TESTS`, `TIMING` and `JOBS` are available same as for tests of tabs and trees.
`JOBS` is the number of pairs of Firefox instances (2 by default).

## Tests of APIs

`api/suites/` tests APIs described in the
[wiki](https://github.com/piroor/treestyletab/wiki/API-for-other-addons).
A test only addon (`api/helper/`) is installed together with TST, to call APIs
and to receive notifications as another addon. Operations are defined in
`api/context.js`, in addition to ones of tests of tabs and trees:

```js
export async function testTreeAttached(t) {
  await t.register({ listeningTypes: ['tree-attached'] });
  await t.openTabs(/* ... */);
  await t.operate('attach', { parent: t.id('A'), child: t.id('B') });
  await t.waitNotification('tree-attached');
}
```

`autoCollapseExpandSubtreeOnAttach` and `autoCollapseExpandSubtreeOnSelect`
are disabled by default in these tests. A test with the property `freshDevice`
uses its own Firefox.

The sidebar page is opened in another window instead of the actual sidebar, and
mouse operations are emulated with synthesized events, except tests in
`api/suites/real-input.js`. They test things caused by operations of users, with
real mouse and key events (`device.performActions()`) on the actual sidebar and
web pages.

`api/suites/privacy.js` tests that information is not given without
permissions. Pages provided by `api/secret-server.js` have marked URL, title
and favicon, and whole of responses and notifications are scanned for the marks,
so leaks via any property are detected. TST is installed with the permission to
run in private windows.

Not tested:

* drag and drop (`data-drag-data`, `get-drag-data`): such events do not start
  drag sessions
* context menu items for bookmarks on sub panels and extra contents: they didn't
  appear in this environment, and the reason is unknown
* `override-context` sent while the right button is pressed: the menu is opened
  immediately by emulated events, so it is sent before the click
* `try-expand-tree-from-focused-bundled-parent`
* `fake-` prefixed types
* canceling of the default action of clicks on the blank area of the tab bar
* behaviors in private windows, except information given to other addons

## Known problems

A test (or an item of `params`) with the property `todo` is expected to fail, by
a problem of TST described with its value. Such failures don't make the result
failed. They are listed after the tests, with errors if `KNOWN_ERRORS=1`. When a
test with `todo` passes, it is reported to remove the property.

## Flaky tests

Some results depend on timing, especially under high load. Failed tests (except
the benchmark) are run again one by one after all tests, up to 2 times. Tests
passed by retrying are reported as flaky ones (as warnings on GitHub Actions):
they should be investigated though the result is successful. `RETRIES=0` disables
retrying.

Interrupt tests with Ctrl-C or `SIGTERM`, to terminate Firefox instances too.
They are left if the runner is killed with `SIGKILL`.

## Benchmark

`make test-dom-updater` measures performance, so it does not need to be run
every time. Run it when the implementation (`dom-updater.js`, `diff.js` or
morphdom), the benchmark itself, or the code to run it is changed.

## Tests of tabs and trees

Specific tests can be chosen with names or regular expressions:

    make test-tabs-and-trees TESTS='testInheritMutedState,/^testCustomMode_/'

Tests are distributed to 4 Firefox instances running in parallel. The number can
be changed with the environment variable `JOBS`, and `TIMING=1` prints the
duration of each test.

Functions with names starting with `test`, exported by files in
`tabs-and-trees/suites/`, are tests. Each test starts with default configs and a new
window:

```js
export async function testPromoteFirstChild(t) {
  await t.configure({ /* configs */ });
  await t.openTabs(`
    A
      B
        C
  `);
  await t.close('A');
  await t.assertTree(`
    B
      C
  `);
}
```

A test with the property `params` is run for each item of it, as an individual
test named like `testName: key`:

```js
export async function testExample(t, { collapsed }) { /* ... */ }
testExample.params = {
  'collapsed': { collapsed: true },
  'expanded':  { collapsed: false },
};
```

Optionally:

* `testName.configs`, or `configs` exported by the file: configs applied before
  the test. An object, a function receiving constants of TST, or an array of them.
* `setup(t)` exported by the file: called before each test.
* `windowParams` exported by the file: parameters of the window of each test.

See `tabs-and-trees/context.js` for available operations and assertions.
