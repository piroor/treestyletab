PACKAGE_NAME = treestyletab

.PHONY: all xpi install_hook update_extlib lint format knip fix_locale_errors test prepare-test test-webextension test-webextension-legacy test-sync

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

format:
	cd webextensions && $(MAKE) $@

knip:
	cd webextensions && $(MAKE) $@

fix_locale_errors:
	cd webextensions && $(MAKE) $@

# Requires Firefox: the one on the host Windows is used on WSL.
# All tests are run even if some of them are failed.
test: prepare-test
	status=0; \
	node tests/webextension/run.js || status=1; \
	node tests/sync/run.js || status=1; \
	exit $$status

prepare-test:
	cd webextensions && $(MAKE) install_extlib

test-webextension: prepare-test
	node tests/webextension/run.js

# The original tests in webextensions/tests/
test-webextension-legacy: prepare-test
	node tests/webextension/run-legacy.js

test-sync: prepare-test
	node tests/sync/run.js
