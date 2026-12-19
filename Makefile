NPM ?= npm

.PHONY: audit
audit:
	$(NPM) run audit

.PHONY: dev
dev:
	$(NPM) run dev

.PHONY: build
build:
	$(NPM) run build

.PHONY: demo-static
demo-static:
	$(NPM) run demo:static
