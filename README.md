# js-contextmenu

Context menu monorepo, extracted and modernized from Octolo's
`contextualmenu` tool using framework-agnostic TypeScript.

```text
packages/core            @octolo/js-contextmenu
packages/builder         @octolo/js-contextmenu-builder
packages/web-component   @octolo/js-contextmenu-web-component
packages/react           @octolo/js-contextmenu-react
packages/vue             @octolo/js-contextmenu-vue
examples/vanilla
examples/web-component
examples/react
examples/vue
```

Once published, the core package can be installed with `npm install @octolo/js-contextmenu`.
The Vue, React and Web Component wrappers reuse the same `createContextMenu` API.

CSS is never injected. Import the base styles and a theme:

```js
import "@octolo/js-contextmenu/base.css";
import "@octolo/js-contextmenu/themes/default.css";
// or "@octolo/js-contextmenu/themes/glass.css"
```

Choose sizes `small` / `normal` / `large`, color schemes `auto` / `light` /
`dark`, and an optional CSS corner radius via
`createContextMenu({ size, colorScheme, radius: "0.125rem" })` or the builder.
Rows can also contain independent icon actions before or after their labels;
see the [core documentation](packages/core/README.md#inline-actions).
For non-interactive hints, the core also provides a separate
[`createTooltip`](packages/core/README.md#tooltip) API.

## Commands

```bash
npm install
npm run build
npm run typecheck
npm test
npx playwright install chromium
npm run test:browser
npm run pack:check
```

The Tests workflow runs on pushes and pull requests to `main`, or manually.
It checks lint, types, unit tests on Node 18/20/22/24, Chromium integration,
and package contents without publishing. Package builds use Node 24 because
the development tooling requires a newer Node version than the library.

Pages that can be opened without a server after building:

- `examples/vanilla/index.html`
- `examples/web-component/index.html`
- `packages/builder/presets/index.html`

The vanilla, Web Component, React and Vue examples also demonstrate the
separate core tooltip API. The presets index includes a tooltip preview.

React / Vue :

```bash
npm run dev:react
npm run dev:vue
```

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
