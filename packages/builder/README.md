# js-contextmenu-builder

Visual builder for editing a JSON menu with a live preview, modeled after
`js-dynamic-form-builder`: nested tree, theme controls (Default / Line),
light / dark mode and Small / Normal / Large sizes.
The "Add separator" button inserts a `{ type: "separator" }` item at the root
or in a submenu. The form also supports checkboxes, radio groups, initial
states and displayed shortcuts.
The item editor also supports notification dots and text or number badges,
with per-item text and background colors and an accessible description.
Leave badge text empty for a dot. Badges are included in the exported menu JSON.
Shortcuts are hidden by default in the preview; pass `showShortcuts: true`
to display them. The `complete.html` preset brings these options together with
keyboard navigation and a long submenu. The `long.html` preset tests scrolling
in a long root menu.
Enable "Wrap long labels" to preview labels on multiple lines instead of
truncating them. The option also applies to submenus.
The item style controls apply bold, italic, underline and CSS colors to the
whole preview, including submenus. Empty color fields use the theme defaults.
Choose colors with sufficient contrast in normal and hover states, in each
color scheme. `styled.html` demonstrates bold orange text with a light orange
hover background in light mode.

```js
import { createContextMenuBuilder } from "js-contextmenu-builder";
import "@octolo/js-contextmenu/base.css";
import "@octolo/js-contextmenu/themes/default.css";
import "js-contextmenu-builder/style.css";

const builder = createContextMenuBuilder(document.querySelector("#app"), [
  { label: "Copy", icon: "content_copy" }
], {
  themes: [
    { value: "default", label: "Default" },
    { value: "line", label: "Line" }
  ],
  theme: "default",
  wrapLabels: true,
  itemStyle: {
    bold: true,
    color: "#8a3600",
    hoverBackground: "#ffe3c2",
    hoverColor: "#8a3600"
  },
  colorScheme: "light",
  onItemStyleChange: (style) => console.log(style),
  onThemeChange: (theme) => {
    document.querySelector("#menu-theme").href = `…/themes/${theme}.css`;
  }
});
```

Preset pages: `presets/index.html`.
The "Menu options JSON" section contains `itemStyle` and `wrapLabels` options
that can be passed to `createContextMenu`. Use `builder.getItemStyle()` or
listen for `contextmenubuilder:itemstylechange` to retrieve style changes.
Use `builder.getWrapLabels()`, `builder.setWrapLabels(value)`, or listen for
`contextmenubuilder:wraplabelschange` to manage label wrapping.
