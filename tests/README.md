# Automated tests

Run `make test` at the root of the project.

| Command | Tests |
|---|---|
| `make test` | all of followings |
| `make test-webextension` | `webextensions/tests/` |
| `make test-sync` | features to send tabs to other devices (`tests/sync/`) |

Specific tests in `webextensions/tests/` can be chosen in the same format as the
URL parameter of `runner.html`:

    make test-webextension TESTS='testInheritMutedState,/^testMove.+/'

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
* `webextension/run.js` opens the options page, follows the link to run tests
  (`webextensions/tests/runner.html`) like users do, and prints its results.
* `sync/configs.test.js` tests the Configs library with mocked APIs.
* `sync/run.js` uses two Firefox instances as two devices. Firefox Sync is
  emulated by copying items of `storage.sync` between them, so the actual
  synchronization is not tested and no account is required.
* It takes several minutes.
