# js-contextmenu

Context menu monorepo, extracted and modernized from Octolo's
`contextualmenu` tool using framework-agnostic TypeScript.

```text
packages/core            @octolo/js-contextmenu
packages/builder         @octolo/js-contextmenu-builder
packages/web-component   @octolo/js-contextmenu-web-component
packages/react           @octolo/js-contextmenu-react
packages/vue             @octolo/js-contextmenu-vue
```

Once published, the core package can be installed with `npm install @octolo/js-contextmenu`.
The Vue, React and Web Component wrappers reuse the same `createContextMenu` API.

CSS is never injected. Import the base styles for a minimal interface and
optionally add a theme:

```js
import "@octolo/js-contextmenu/base.css";
import "@octolo/js-contextmenu/themes/default.css";
// or "@octolo/js-contextmenu/themes/glass.css"
```

Use `theme: "none"` for base styling even when theme stylesheets are loaded.
Choose sizes `small` / `normal` / `large`, color schemes `auto` / `light` /
`dark`, and an optional CSS corner radius via
`createContextMenu({ size, colorScheme, radius: "0.125rem" })` or the builder.
Rows can also contain independent icon actions before or after their labels;
see the [core documentation](packages/core/README.md#inline-actions).
For non-interactive hints, the core also provides a separate
[`createTooltip`](packages/core/README.md#tooltip) API.
For large or dynamic collections, it also supports delegated tooltip discovery
with `data-jscm-tooltip`; tooltips are shared by default, with independent
instances available per target. Context menus can also be discovered from
`data-jscm-menu`, using a registry, factory or safe inline JSON configuration.
React exposes lifecycle hooks and Vue exposes native directives for both over
the same core API; see the [core documentation](packages/core/README.md).

## Commands

```bash
npm install
npm run build
npm run typecheck
npm test
npx playwright install chromium
npm run test:browser
npm run pack:check
make audit
```

`make audit` (or `npm run audit`) runs whitespace checks, lint, TypeScript
with unused-local and unused-parameter checks, Biome's cognitive complexity
check (default limit: 15), one build, unit tests with Node's experimental
coverage report, Chromium tests, package dry runs, and `npm audit`.
Install dependencies and the Playwright Chromium browser before running it.
Use Node 24, as for CI builds.

The audit continues after failures and prints a final summary, returning a
nonzero status if any check fails. Tests and package checks are explicitly
skipped if the build fails, rather than using stale bundles. The build
regenerates `dist/`, browser bundles and preset data. Dependency auditing
requires access to the configured npm registry and reports development
dependencies too; it does not apply fixes.

Coverage is informational and covers the Node tests, not browser execution.
Unused declaration checks do not detect orphan files or unused public exports.
The complexity check fails on existing violations without changing the source.
Its audit-only configuration does not change the normal lint command.

The Tests workflow runs on pushes and pull requests to `main`, or manually.
It checks lint, types, unit tests on Node 18/20/22/24, Chromium integration,
and package contents without publishing. Package builds use Node 24 because
the development tooling requires a newer Node version than the library.

Pages that can be opened without a server after building:

- `packages/builder/presets/index.html`

The unified preset browser includes the menu, tooltip, discovery and overlay
examples. React, Vue and Web Component integrations remain available as
packages.

## Publishing

Each package is released independently with GitHub Actions and npm trusted
publishing. First publish each new package manually, then configure its npm
package settings under **Trusted Publisher** for GitHub Actions:

- Organization: `octolo`
- Repository: `js-contextmenu`
- Workflow filename: `publish.yml`
- Allow direct `npm publish`

Push the workflow to GitHub before configuring the trusted publisher. A new
trusted publisher configuration must publish successfully within two days.
Protect release tags so only authorized maintainers can create them.

Give every package the same new version, including each wrapper's
`@octolo/js-contextmenu` dependency, and commit that change. Tag the commit
`v` plus that version and push the tag. For example:

```bash
git tag v0.5.0
git push origin v0.5.0
```

The workflow publishes every package from that one tag. The version in each
`package.json` must match the tag, and a version already on npm cannot be
published again.

## Integrations

| Package | Role |
| --- | --- |
| [`@octolo/js-contextmenu`](packages/core/README.md) | Vanilla menu |
| [`@octolo/js-contextmenu-builder`](packages/builder) | Visual builder |
| [`@octolo/js-contextmenu-web-component`](packages/web-component) | `<js-contextmenu>` |
| [`@octolo/js-contextmenu-react`](packages/react) | React hook and component |
| [`@octolo/js-contextmenu-vue`](packages/vue) | Composable, Octolo mixin and Vue component |
