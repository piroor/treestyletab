PACKAGE_NAME = treestyletab

.PHONY: all xpi install_hook update_extlib lint format knip fix_locale_errors test prepare-test prepare-unit-test test-unit test-tabs-and-trees test-sync test-api test-integration test-dom-updater

all: xpi

xpi:
	cd webextensions && $(MAKE)
	cp webextensions/$(PACKAGE_NAME)*.xpi ./

install_hook:
	echo '#!/bin/sh\nmake lint' > "$(CURDIR)/.git/hooks/pre-commit" && chmod +x "$(CURDIR)/.git/hooks/pre-commit"

update_extlib:
	cd webextensions && $(MAKE) $@

lint:
	cd webextensions && $(MAKE) $@
	cd tests && ../webextensions/node_modules/.bin/eslint . --report-unused-disable-directives
	./webextensions/node_modules/.bin/jsonlint --quiet tests/package.json

format:
	cd webextensions && $(MAKE) $@
	cd tests && ../webextensions/node_modules/.bin/eslint . --report-unused-disable-directives --fix

knip:
	cd webextensions && $(MAKE) $@

fix_locale_errors:
	cd webextensions && $(MAKE) $@

# Requires Firefox except unit tests: the one on the host Windows is used on WSL.
# All tests are run even if some of them are failed.
test: prepare-test prepare-unit-test
	status=0; \
	node tests/unit/run.js || status=1; \
	node tests/tabs-and-trees/run.js || status=1; \
	node tests/sync/run.js || status=1; \
	node tests/api/run.js || status=1; \
	exit $$status

prepare-test:
	cd webextensions && $(MAKE) install_extlib

prepare-unit-test:
	[ -e tests/node_modules/tiny-esm-test-runner ] || (cd tests && npm install)

# Unit tests of internal modules, without Firefox
test-unit: prepare-test prepare-unit-test
	node tests/unit/run.js

test-tabs-and-trees: prepare-test
	node tests/tabs-and-trees/run.js

test-sync: prepare-test
	node tests/sync/run.js

test-api: prepare-test
	node tests/api/run.js

# Tests with real mouse operations on Windows, not included in "make test"
# because they occupy the mouse of the desktop while running.
test-integration: prepare-test
	node tests/integration/run.js

# Benchmark, not included in "make test"
test-dom-updater: prepare-test
	node tests/dom-updater/run.js
