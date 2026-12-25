# Automated tests

Run `make test` at the root of the project.

| Command | Tests |
|---|---|
| `make test` | `make test-unit`, `make test-tabs-and-trees`, `make test-sync` and `make test-api` |
| `make test-unit` | internal modules without Firefox (`tests/unit/`) |
| `make test-tabs-and-trees` | behaviors of tabs and trees (`tests/tabs-and-trees/`) |
| `make test-sync` | features to send tabs to other devices (`tests/sync/`) |
| `make test-api` | APIs for other addons (`tests/api/`) |
| `make test-integration` | behaviors with real mouse operations (`tests/integration/`, on Windows, not included in `make test`) |
| `make test-dom-updater` | benchmark of DOMUpdater and morphdom (`tests/dom-updater/`, not included in `make test`) |

This document describes common things of tests with Firefox first, then each
suite ([unit tests](#unit-tests) without Firefox are described at the end):
[tabs and trees](#tests-of-tabs-and-trees),
[sending tabs to devices](#tests-of-sending-tabs-to-devices),
[APIs](#tests-of-apis), [integration tests](#integration-tests) and the
[benchmark](#benchmark).

## Requirements

* Submodules (`git submodule update --init`)
* Node.js, make, and tools required to build the addon (`npm`, `jq`)
* Firefox
  * On WSL, Firefox installed on the host Windows is used.
  * On Linux, Firefox installed on the system is used.
  * The path can be specified with the environment variable `FIREFOX`.

## How it works

* Firefox instances are launched with temporary profiles, and controlled via
  Marionette (`lib/firefox.js`). They are headless, except ones of
  [integration tests](#integration-tests).
* A copy of the addon with test only modules (`lib/test-hook.js` and so on) is
  installed temporarily. The original source is not modified.
* Tests run on Node.js. Test only modules in the background page just operate and
  observe tabs, on commands given via `storage.sync`.
* Tests except the benchmark are run by the common runner (`lib/runner.js`).

`make lint` at the root of the project also checks files in this directory
(`eslint.config.mjs`).

## Running tests

These are available for all tests except the benchmark.

Specific tests can be chosen with names or regular expressions:

    make test-tabs-and-trees TESTS='testInheritMutedState,/^testCustomMode_/'

On Git Bash on Windows, set `MSYS_NO_PATHCONV=1` to give regular expressions,
otherwise they are converted as paths.

| Environment variable | Meaning |
|---|---|
| `TESTS` | names or regular expressions of tests to be run, separated with commas |
| `JOBS` | number of tests run in parallel: Firefox instances (4 by default), or pairs of them for tests of sending tabs (2 by default) |
| `TIMING=1` | prints the duration of each test |
| `RETRIES` | how many times failed tests are run again (2 by default) |
| `KNOWN_ERRORS=1` | prints errors of known problems |
| `TEST_RESULTS_DIR` | records succeeded tests there, and skips them next time (see [CI](#ci)) |

Interrupt tests with Ctrl-C or `SIGTERM`, to terminate Firefox instances too.
They are left if the runner is killed with `SIGKILL`.

## Writing tests

Functions with names starting with `test`, exported by files in `suites/` of each
directory, are tests. They are written as ES modules:

```js
export async function testExample(t) { /* ... */ }
```

The argument gives operations for the suite, described in following sections.

A test with the property `params` is run for each item of it, as an individual
test named like `testName: key`. The item is given as the second argument:

```js
export async function testExample(t, { collapsed }) { /* ... */ }
testExample.params = {
  'collapsed': { collapsed: true },
  'expanded':  { collapsed: false },
};
```

### Right-to-left environments

A test (or an item of `params`) with the property `rtl` runs on a Firefox
whose content language is right-to-left, so TST works as in an Arabic
environment. The interface of Firefox itself is not mirrored. It is supported
only by tests of tabs and trees, and of APIs.

```js
export async function testExample(t, { rtl }) {
  t.assertDirection(rtl); // tests of tabs and trees
}
testExample.params = {
  'left':         {},
  'left, in RTL': { rtl: true },
};
```

End names of such items with "in RTL". Such tests use other Firefox instances,
launched only when some are chosen: `JOBS` limits instances of both directions
together, and an instance is restarted to run tests of the other direction.

Everything depending on left and right needs cases for both directions. Helpers
for that are in `tabs-and-trees/direction.js`. In tests of tabs and trees with
`rtl`, the sidebar is at the regular position (at the right side) by default.

### Known problems

A test (or an item of `params`) with the property `todo` is expected to fail, by
a problem of TST described with its value. Such failures don't make the result
failed. They are listed after the tests. When a test with `todo` passes, it is
reported to remove the property.

### Flaky tests

Some results depend on timing, especially under high load. Failed tests are run
again one by one after all tests. Tests passed by retrying are reported as flaky
ones (as warnings on GitHub Actions): they should be investigated though the
result is successful.

## CI

Tests are run on GitHub Actions (`.github/workflows/test.yml`) for each push,
including [integration tests](#integration-tests) in another job. All tests are
run:

* when a pull request is merged,
* when they are run manually from the "Actions" tab, and
* when there is no record of the last run on the branch.

Otherwise only these tests are run:

* ones not succeeded last time: failed ones, ones not finished, and new ones,
* ones in changed files of `*/suites/`, or in ones importing changed files (like
  helpers shared by them), and
* about a fifth of other succeeded ones, chosen in rotation.

The rotation is based on the run number of the workflow: tests are divided into
5 groups (`TEST_INTERVAL`) by their names, and the group matching the number is
run. So breakage of a test succeeded before may be detected only some pushes
later. The number is shared by all branches and not changed by re-running, so it
is not guaranteed that every test is run within 5 pushes to a branch.

Changes of common files of tests which are not imported by files of tests
(`context.js`, `lib/runner.js` and so on) are not detected.

The unit of the record is a file of tests, so split a file when it becomes large,
and move things shared by those files to a module outside of `suites/`.

The record is the directory specified with the environment variable
`TEST_RESULTS_DIR`, passed to the next run as an artifact (`test-results`, or
`integration-test-results` for integration tests).
It works also on local: tests recorded as succeeded there are skipped, except
ones in turn of `TEST_TURN` if `TEST_INTERVAL` is also specified.

## Tests of tabs and trees

They are written in `tabs-and-trees/suites/`. Each test starts with default
configs and a new window:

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

See `tabs-and-trees/context.js` for available operations and assertions.

Don't wait for a fixed time. Operations and `assertWindows()` of drag and drop
tests wait for expected states, but a result can be also broken later, like by
the synchronization of the order of tabs. `t.idle()` waits until TST has no
delayed task and nothing is changed for a while, so a check after it detects such
breakages. It is available only in tests of tabs and trees: the copy of the
addon loads `lib/track-timers.js` to know delayed tasks of the pages.
`t.ready()` is its shorter version for preparation of tests.

Optionally (also for tests of APIs):

* `testName.configs`, or `configs` exported by the file: configs applied before
  the test. An object, a function receiving constants of TST, or an array of them.
* `setup(t)` exported by the file: called before each test.
* `windowParams` exported by the file: parameters of the window of each test.

`tabs-and-trees/suites/drag-and-drop.js` tests dropping on the sidebar with
synthesized drag events (`lib/dom-operations.js`). Behaviors of Firefox itself
about drag sessions are not covered by them: for another window, data of the
session is passed to its sidebar by the test. They are covered by
[integration tests](#integration-tests).

## Tests of sending tabs to devices

They are written in `sync/suites/`. Each test receives operations defined in
`sync/context.js`:

```js
export async function testSendToAllDevices({ url, send, deliver, received }) {
  await deliver(await send({ urls: [url('all')] }));
  assert.deepStrictEqual((await received()).map(tab => tab.url), [url('all')]);
}
```

Each test starts with two devices (`A` and `B`) knowing each other. A test with
the property `freshDevices` uses new profiles instead. If it is a function, it is
called before the addon is installed.

Two Firefox instances are used as two devices. Firefox Sync is emulated by
copying items of `storage.sync` between them, so the actual synchronization is not
tested and no account is required.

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
run in private windows, and also the helper addon is allowed by Firefox, so only
permissions given by TST limit it.

Private windows are used only to test that `get-tree` and notifications do not
give information to addons not allowed to access them, and that those addons
cannot get nor operate anything by specifying private windows (they are treated
as not existing). Other behaviors are tested only on normal windows, on the
assumption that Firefox guarantees TST works same in private windows. All APIs
which give information of tabs, including ones added in future, need to be tested
with private windows.

Actual drag and drop operations, and `override-context` sent while the right
button is pressed, cannot be emulated: they are tested by
[integration tests](#integration-tests).

## Integration tests

`make test-integration` tests things which need real operations of the mouse and
the keyboard. This is the most expensive one:

* **The mouse and the keyboard are occupied** for several minutes. Don't touch
  them while it is running.
* A Firefox with visible windows is launched for each test, one by one (`JOBS` is
  ignored).
* It works only on Windows (including WSL) with an unlocked desktop. So it is not
  included in `make test`.

Run it when changes may affect drag and drop, context menus opened from sub
panels, or operations capturing mouse events: resizing of the sub panel and the
pinned tabs area, and the API to follow dragging on tabs (`tab-dragstart` and so
on).

On GitHub Actions, it runs on Windows for each push, in parallel with other tests.
Tests to be run are chosen in the same way as others (see [CI](#ci)), with its own
record (the artifact `integration-test-results`). Images of the screen on failures
are saved as an artifact (`integration-test-screenshots`, with the environment
variable `SCREENSHOTS_DIR`).

Input events are sent with `SendInput` by PowerShell (`integration/input.ps1`),
while Marionette is used to find positions of targets and to verify results.
Tests are written in `integration/suites/`, with operations defined in
`integration/context.js`. A helper addon in `integration/helper/` provides a sub
panel, to tests with the property `withHelper`. The helper addon of tests of
APIs is also installed to tests with the property `withApiHelper`, to receive
notifications.

For safety, a test fails without clicking if another window is at the target
position, and all of remaining tests are aborted if the pointer is moved by
someone else. So move the mouse to abort them.

Not tested: the shape of the pointer while dragging, and operations on Linux and
macOS.

## Benchmark

`make test-dom-updater` measures performance, so it does not need to be run
every time. Run it when the implementation (`dom-updater.js`, `diff.js` or
morphdom), the benchmark itself, or the code to run it is changed.

`dom-updater/run.js` runs the benchmark in the background page. The number of
tries can be changed with the environment variable `TRIES`.

## Unit tests

Tests in `unit/suites/` import internal modules of the addon and run them on
Node.js, without Firefox. They are for behaviors which can be checked without the
browser, like queries to find tabs, and finish in a moment.

They are run by [tiny-esm-test-runner](https://github.com/piroor/tiny-esm-test-runner)
(`unit/run.js`). Functions with names starting with `test` are tests, and
`setUp` and `tearDown` exported by a file are called for each of them. A test
with the property `parameters` is run for each item of it:

```js
export function testExample({ expected }) { /* ... */ }
testExample.parameters = {
  'case 1': { expected: 'A' },
  'case 2': { expected: 'B' },
};
```

`TESTS` is also available to choose tests by their names (without names of
parameters). Other environment variables and features of tests with Firefox are
not available, and all tests are always run on CI.

* `unit/lib/environment.js` makes modules of the addon loadable: it resolves
  paths like `/common/common.js` and defines minimal global objects including
  `browser`. Add what you need there to test other modules.
* `unit/lib/tabs.js` tracks tabs defined as a tree, without the background page:

  ```js
  const { windowId, tabs, namesOf } = openWindow(`
    A pinned
    B
      C hidden
  `);
  ```

Some tests record current behaviors which look unexpected, with comments. Update
them when the behavior is changed intentionally.
