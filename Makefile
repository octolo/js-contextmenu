NPM ?= npm

.PHONY: audit
audit:
	$(NPM) run audit
