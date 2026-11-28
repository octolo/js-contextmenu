# js-contextmenu-builder

Visual builder for editing a JSON menu with a live preview, modeled after
`js-dynamic-form-builder`: nested tree, theme controls (Default / Line),
light / dark mode and Small / Normal / Large sizes.
The "Add heading" button inserts a non-clickable `{ type: "heading", label }`
section title at the root or in a submenu. The "Add separator" button inserts
a `{ type: "separator" }` item. The form also supports checkboxes, radio
groups, initial states and displayed shortcuts.
The item editor also supports notification dots and text or number badges,
with per-item text and background colors and an accessible description.
Leave badge text empty for a dot. Badges are included in the exported menu JSON.
Shortcuts are hidden by default in the preview; pass `showShortcuts: true`
to display them. The `complete.html` preset enables label wrapping and limits
menu width to 260px to demonstrate wrapping in the menu and a submenu. It also
shows keyboard navigation and a long submenu. The `long.html` preset tests scrolling
in a long root menu.
The `sections.html` preset demonstrates editable headings at the root and in a
submenu, together with an input, checkbox, select, button and div in the same
preview menu. The custom renderer cannot be represented in the builder's JSON.
Use `transformPreviewItems` to add runtime-only items to the preview and
`closeOnMouseLeave: false` to keep interactive controls open while using them.
Enable "Wrap long labels" to preview labels on multiple lines instead of
truncating them. The option also applies to submenus.
The item style controls apply bold, italic, underline and CSS colors to the
whole preview, including submenus. Without either palette color, empty item color
fields use the theme defaults. Color fields also offer a color picker; item
color inputs accept other CSS colors and can be cleared to restore the default.
Set a primary hex color to use it as the menu background and generate borders,
separators, badges, hover backgrounds and contrasting text. An optional
secondary hex color influences the accents and is used as the basis for text;
otherwise the primary color is used. If only a secondary color is set, it is
used as the background and as the basis for the palette. Manually entered
menu and item colors and per-badge colors take precedence. Generated
colors appear as placeholders and remain automatic until overridden. Generated
text targets a 4.5:1 contrast ratio, borders a 3:1 ratio and hover backgrounds
a 1.5:1 ratio against their respective backgrounds.
The exported item style contains the generated colors for the current color
scheme; change the scheme in the builder to generate colors for another scheme.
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
