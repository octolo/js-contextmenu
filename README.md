# js-contextmenu

Context menu monorepo, extracted and modernized from Octolo's
`contextualmenu` tool using framework-agnostic TypeScript.

```text
packages/core            js-contextmenu
packages/builder         js-contextmenu-builder
packages/web-component   @octolo/js-contextmenu-web-component
packages/react           @octolo/js-contextmenu-react
packages/vue             @octolo/js-contextmenu-vue
examples/vanilla
examples/web-component
examples/react
examples/vue
```

Once published, the core package can be installed with `npm install js-contextmenu`.
The Vue, React and Web Component wrappers reuse the same `createContextMenu` API.

CSS is never injected. Import the base styles and a theme:

```js
import "js-contextmenu/base.css";
import "js-contextmenu/themes/default.css";
```

Choose sizes `small` / `normal` / `large` and color schemes `auto` / `light` /
`dark` via `createContextMenu({ size, colorScheme })` or the builder.
To change themes at runtime, load both `default.css` and `line.css`, then call
`menu.setTheme("default")` or `menu.setTheme("line")`.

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

## Integrations

| Package | Role |
| --- | --- |
| [`js-contextmenu`](packages/core/README.md) | Vanilla menu |
| [`js-contextmenu-builder`](packages/builder) | Visual builder |
| [`@octolo/js-contextmenu-web-component`](packages/web-component) | `<js-contextmenu>` |
| [`@octolo/js-contextmenu-react`](packages/react) | React hook and component |
| [`@octolo/js-contextmenu-vue`](packages/vue) | Composable, Octolo mixin and Vue component |
