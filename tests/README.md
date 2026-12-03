# Automated tests

Run `make test` at the root of the project.

| Command | Tests |
|---|---|
| `make test` | all of followings |
| `make test-webextension` | behaviors of tabs and trees (`tests/webextension/cases/`) |
| `make test-webextension-legacy` | the original tests in `webextensions/tests/` (slow, not included in `make test`) |
| `make test-sync` | features to send tabs to other devices (`tests/sync/`) |

Specific tests of `make test-webextension(-legacy)` can be chosen in the same format as the
URL parameter of `runner.html`:

    make test-webextension TESTS='testInheritMutedState,/^testMove.+/'

Tests of `make test-webextension` run on 4 Firefox instances in parallel. The
number can be changed with the environment variable `JOBS`, and `TIMING=1`
prints the duration of each test.

## Requirements

* Submodules (`git submodule update --init`)
* Node.js, make, and tools required to build the addon (`npm`, `jq`)
* Firefox
  * On WSL, Firefox installed on the host Windows is used.
  * On Linux, Firefox installed on the system is used.
  * The path can be specified with the environment variable `FIREFOX`.

## How it works

* Headless Firefox instances are launched with temporary profiles, and controlled
  via Marionette (`lib/firefox.js`).
* A copy of the addon with test only modules (`lib/test-hook.js` and so on) is
  installed temporarily. The original source is not modified.
* `webextension/run.js` runs tests in `webextension/cases/` on an extension page.
  They are ported from `webextensions/tests/`, and wait until tabs and trees
  become stable instead of fixed delays.
* `webextension/run-legacy.js` opens the options page, follows the link to run
  tests (`webextensions/tests/runner.html`) like users do.
* `sync/run.js` uses two Firefox instances as two devices. Firefox Sync is
  emulated by copying items of `storage.sync` between them, so the actual
  synchronization is not tested and no account is required.
* It takes several minutes.
* While both of the original tests and the ported tests exist, changes of tests
  must be applied to both of them.
