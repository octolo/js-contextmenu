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

## Commands

```bash
npm install
npm run typecheck
npm run build
npm test
```

Pages that can be opened without a server after building:

- `examples/vanilla/index.html`
- `examples/web-component/index.html`
- `packages/builder/presets/index.html`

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

Update the package version and commit the change, then tag that commit with the
matching stable version and push the tag. For example:

```bash
git tag core-v0.1.1
git push origin core-v0.1.1
```

The tag prefixes are `core-v`, `builder-v`, `react-v`, `vue-v`, and
`web-component-v`. The version must match the corresponding package's
`package.json`; already published versions cannot be published again. When a
wrapper or builder needs a new core version, update its dependency and publish
the core first.

## Integrations

| Package | Role |
| --- | --- |
| [`@octolo/js-contextmenu`](packages/core/README.md) | Vanilla menu |
| [`@octolo/js-contextmenu-builder`](packages/builder) | Visual builder |
| [`@octolo/js-contextmenu-web-component`](packages/web-component) | `<js-contextmenu>` |
| [`@octolo/js-contextmenu-react`](packages/react) | React hook and component |
| [`@octolo/js-contextmenu-vue`](packages/vue) | Composable, Octolo mixin and Vue component |
