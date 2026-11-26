# js-contextmenu

Vanilla TypeScript core for the context menu, with no framework dependencies.
The React, Vue and Web Component wrappers build on this API.

```js
import { createContextMenu } from "@octolo/js-contextmenu";
import "@octolo/js-contextmenu/base.css";
import "@octolo/js-contextmenu/themes/default.css";

const menu = createContextMenu({
  theme: "default", // or "line"
  size: "normal",   // "small" | "normal" | "large"
  colorScheme: "auto", // "auto" | "light" | "dark"
  showShortcuts: true
});

menu.attach(document.querySelector("#zone"), () => [
  { label: "Copy", icon: "⧉", shortcut: "⌘C", action: () => {} },
  { type: "separator" },
  {
    type: "checkbox",
    label: "Show hidden files",
    checked: false,
    action: (_data, _file, checked) => console.log("Hidden files:", checked)
  },
  { type: "separator" },
  {
    label: "More",
    icon: "⋯",
    subMenu: [
      { label: "Rename", icon: "✎", action: () => {} },
      { label: "Delete", icon: "×", action: () => {} }
    ]
  }
]);
```

A separator is a dedicated item (`{ type: "separator" }`) that can be placed
between actions, including in submenus. The Line theme retains the Default
theme's appearance with less rounded corners; separators remain independent
of action row styling.

Items with `type: "checkbox"` or `type: "radio"` display their `checked` state.
Their action receives the new state as its third argument; for radio items,
`radioGroup` makes choices mutually exclusive within the menu.
Visual shortcuts are hidden by default. Set `showShortcuts: true` to display
them; `shortcut` is only a visual hint, and the application must handle the
keyboard shortcut itself.

Navigate menus with the arrow keys, `Home` / `End`, `Enter` / `Space` and
`Escape`. Focus returns to the previously active element on closing unless the
user moved it outside the menu. Submenus also open on click or touch. On touch
screens, a long press opens the menu (500 ms by default); pass
`longPressMs: false` to `attach()` to disable it. Long menus scroll within the
available height.

Long labels are truncated on one line by default. Pass `wrapLabels: true` to
`createContextMenu` to wrap them instead, including in submenus. Labels use as
many lines as necessary, including for long unbroken words. Shortcut hints
remain single-line and may still be truncated.

```js
const menu = createContextMenu({ wrapLabels: true });
```

## Notification badges

Add a `badge` to an action, checkbox or radio item, including in submenus:

```js
{ label: "Messages", badge: { text: 3 } }
{ label: "Updates", badge: { backgroundColor: "#00815a", ariaLabel: "New updates" } }
{ label: "Inbox", badge: { text: "New", color: "#ffffff", backgroundColor: "#155eef" } }
```

An empty or omitted `text` displays a dot; `0` is displayed as a number.
Colors are CSS values and invalid colors throw a `TypeError`. The default is
white text on a red background. Choose colors with sufficient contrast.
Set `ariaLabel` to provide an accessible, localized description; otherwise
the default is "Notification" followed by the badge text, if present.

## Item style

Use `itemStyle` to style all items, including submenus. Unspecified options
keep the current theme's appearance:

```js
const menu = createContextMenu({
  colorScheme: "light",
  itemStyle: {
    bold: true,
    italic: false,
    underline: false,
    color: "#8a3600",
    hoverBackground: "#ffe3c2",
    hoverColor: "#8a3600"
  }
});
```

Colors accept CSS color values and invalid values throw a `TypeError`.
Choose text and background colors with sufficient contrast, including in
hover and dark mode. `hoverColor` is independent of `color`; if omitted,
the theme's hover text color is used. Formatting affects labels, not icon fonts.
The same options work in the React, Vue and Web Component integrations.

## Icons

By default, `icon` is a **Unicode symbol** (no icon stylesheet required).
For Material Symbols, Font Awesome or a custom font, pass a `{ class, text }`
object. The host page loads the font, not the library.

```js
// Unicode (default)
{ label: "Favorite", icon: "★" }

// Material Symbols (CSS loaded by the app)
{ label: "Favorite", icon: { class: "material-symbols-outlined", text: "star" } }

// Font Awesome
{ label: "Favorite", icon: { class: "fa-solid fa-star" } }
```

See `examples/vanilla/icons.html`.

CSS is never injected. To use a fixed theme, load the base styles and the
corresponding stylesheet, then specify the same theme for the menu:

```js
import "@octolo/js-contextmenu/base.css";
import "@octolo/js-contextmenu/themes/line.css";

const menu = createContextMenu({ theme: "line" });
```

To switch themes at runtime, load both stylesheets; `setTheme("default")` and
`setTheme("line")` then select the style via `data-jscm-theme`.
`@octolo/js-contextmenu/style.css` imports the base styles and Default theme.
