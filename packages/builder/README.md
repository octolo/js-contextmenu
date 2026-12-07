# @octolo/js-contextmenu-builder

Visual builder for editing a JSON menu with a live preview, modeled after
`js-dynamic-form-builder`: nested tree, radius control, light / dark mode and
Small / Normal / Large sizes.
The "Add heading" button inserts a non-clickable `{ type: "heading", label }`
section title at the root or in a submenu. The "Add separator" button inserts
a `{ type: "separator" }` item. The form also supports checkboxes, radio
groups, initial states, a second line, a destructive style, links and displayed shortcuts.
The item editor also supports notification dots and text or number badges,
with per-item text and background colors and an accessible description.
Leave badge text empty for a dot. Badges are included in the exported menu JSON.
The item editor also adds multiple inline icon actions before or after a label.
Each action has a name, accessible label, icon, optional disabled state and
optional close-on-activation setting. They are exported in the menu JSON and
can be tested in the preview; connect application behavior to the core's
`contextmenu:action` event or action callbacks after export.
Open `presets/inline-actions.html` to try and edit several icon actions,
including actions in a submenu. Right-click the preview area to open the menu.
Open `presets/dropdown.html` to try an anchored dropdown with an 8px gap.
The `previewDropdown: { offset: 8 }` builder option adds the trigger to the
preview; positioning is configured through the core's `attach` options, not
the exported menu JSON.
Open `presets/tooltip.html` to try tooltips above, below, left and right,
in small, normal and large sizes, including multiline text. Its controls update
the preview text, position, theme, color scheme, radius, colors and text styles
and show the corresponding core options.
Tooltips use
the core `createTooltip` API and are not edited or exported as menu items.
Shortcuts are hidden by default in the preview; pass `showShortcuts: true`
to display them. The `complete.html` preset enables label wrapping and limits
menu width to 260px. It shows every item kind together, including a five-level
submenu, a submenu loaded on open, a destructive action, a link, a detail line
and a right-to-left switch. Submenus move left, up or down when they would leave
the screen. Moving toward an open submenu does not switch to the row underneath.
Each kind also has its own page, listed in `presets/index.html`. The `long.html` preset tests scrolling
in a long root menu. The `scroll.html` preset wraps recent files in a block
capped at four rows with `lines: 4`.
The `sections.html` preset demonstrates editable headings at the root and in a
submenu, together with an input, checkbox, select, button and div in the same
preview menu. The custom renderer cannot be represented in the builder's JSON.
Use `transformPreviewItems` to add runtime-only items to the preview and
`closeOnMouseLeave: false` to keep interactive controls open while using them.
In the builder, uncheck "Close when pointer leaves menu" to keep the menu open
when the mouse or pen leaves it. Outside clicks, focus changes, Escape and item
activation can still close it. The option is enabled by default.
Enable "Wrap long labels" to preview labels on multiple lines instead of
truncating them. The option also applies to submenus.
The radius field accepts a CSS `border-radius` value for menus and submenus;
leave it empty to use the size-dependent default.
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
import { createContextMenuBuilder } from "@octolo/js-contextmenu-builder";
import "@octolo/js-contextmenu/base.css";
import "@octolo/js-contextmenu/themes/default.css";
import "@octolo/js-contextmenu/themes/glass.css";
import "@octolo/js-contextmenu-builder/style.css";

const builder = createContextMenuBuilder(document.querySelector("#app"), [
  { label: "Copy", icon: "content_copy" }
], {
  radius: "0.125rem",
  wrapLabels: true,
  itemStyle: {
    bold: true,
    color: "#8a3600",
    hoverBackground: "#ffe3c2",
    hoverColor: "#8a3600"
  },
  colorScheme: "light",
  onItemStyleChange: (style) => console.log(style)
});
```

Preset pages: `presets/index.html`.
The "Menu options JSON" section contains `itemStyle`, `wrapLabels`, `closeOnMouseLeave` and the configured `radius`
that can be passed to `createContextMenu`. Use `builder.getItemStyle()` or
listen for `contextmenubuilder:itemstylechange` to retrieve style changes.
Use `builder.getWrapLabels()`, `builder.setWrapLabels(value)`, or listen for
`contextmenubuilder:wraplabelschange` to manage label wrapping.
Use `builder.getCloseOnMouseLeave()`, `builder.setCloseOnMouseLeave(value)`, or
listen for `contextmenubuilder:closeonmouseleavechange` to manage this option.
Use `builder.getRadius()`, `builder.setRadius(value)` or listen for
`contextmenubuilder:radiuschange` to manage the radius. Omit the setter's
value to restore the default; the event's detail is then `null`.
