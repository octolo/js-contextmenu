# js-contextmenu

Vanilla TypeScript core for the context menu, with no framework dependencies.
The React, Vue and Web Component wrappers build on this API.

## Tooltip

`createTooltip` is a separate, non-interactive text tooltip with an arrow
pointing toward its target. It opens above the target by default after 500 ms
on mouse/pen hover or keyboard focus. Choose `position: "top"`, `"bottom"`,
`"left"` or `"right"`; it flips to the opposite side when the preferred side
does not fit and the opposite side has more room. It closes when the pointer leaves or focus is lost
(unless the other is still active), and on Escape. It does not move focus.
Touch does not open it; essential information should not depend on a tooltip.

```js
import { createTooltip } from "@octolo/js-contextmenu";
import "@octolo/js-contextmenu/base.css";
import "@octolo/js-contextmenu/themes/default.css";

const tooltip = createTooltip(document.querySelector("#save"), "Save the document", {
  delay: 500,
  offset: 8,
  position: "top",
  theme: "default",
  size: "small",
  colorScheme: "auto",
  radius: "8px",
  itemStyle: {
    background: "#333",
    borderColor: "#666",
    color: "#fff"
  }
});

// Update appearance later, or omit the radius to restore the theme default.
tooltip.setTheme("glass");
tooltip.setSize("large");
tooltip.setColorScheme("dark");
tooltip.setRadius();

// When the target is no longer used:
tooltip.destroy();
```

The tooltip uses the menu themes and defaults to `small`. `delay` is in
milliseconds and `offset` in pixels; both must be finite and non-negative.
`offset` measures the gap between the tooltip box and the target; the arrow
extends into that gap. Top and bottom tooltips are centered on their target
when space allows. Tooltip text wraps at a maximum width of `20rem` by default;
set `--jscm-width` on `tooltip.element` to customize that limit.
Keep tooltip text short: content taller than the available viewport space is
clipped and cannot be scrolled with the pointer. Use visible content or an
interactive disclosure for longer information.
Like a context menu, a tooltip accepts `radius` and `itemStyle` for background,
border and text colors, plus `bold`, `italic` and `underline`. Colors and radius
must be valid CSS values. Hover and badge styles do not apply to a tooltip.
Text is inserted as text, not HTML. The target's existing `aria-describedby`
is preserved, and `destroy()` removes only the tooltip's reference. Newlines in
the text are displayed as line breaks.

## Context menu

```js
import { createContextMenu } from "@octolo/js-contextmenu";
import "@octolo/js-contextmenu/base.css";
import "@octolo/js-contextmenu/themes/default.css";

const menu = createContextMenu({
  theme: "default", // "default" | "glass"
  size: "normal",   // "small" | "normal" | "large"
  radius: "0.125rem", // optional CSS border-radius
  colorScheme: "auto", // "auto" | "light" | "dark"
  showShortcuts: true
});

menu.attach(document.querySelector("#zone"), () => [
  { type: "heading", label: "File" },
  { label: "Copy", icon: "⧉", shortcut: "⌘C", action: () => {} },
  { type: "separator" },
  { type: "heading", label: "Options" },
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

## Anchored dropdown

Attach a menu to a trigger and select `position: "anchor"` to align it with
the attached element rather than the pointer. The trigger may contain other
elements; clicking a child still anchors to the attached element.

```js
const menu = createContextMenu({ closeOnMouseLeave: false });
menu.attach(document.querySelector("#trigger"), () => [
  { label: "Open", action: () => console.log("Open") }
], {
  openEvents: ["click"],
  position: "anchor",
  offset: 8,
  longPressMs: false
});
```

The menu starts below the trigger, aligned with its visible left border, and
aligns right if it would overflow the viewport. It opens above if there is not
enough space below, choosing the side with more room and scrolling when neither
side fits. `offset` is a non-negative, finite pixel gap (default `0`), applied
below or above the trigger. CSS margins already affect the trigger's position;
they are not added to the gap. The default positioning remains `"event"`.

A separator is a dedicated item (`{ type: "separator" }`) that can be placed
between actions, including in submenus.

Use `{ type: "heading", label: "..." }` for a non-clickable title or section
label, including inside submenus. Headings are not focusable and do not affect
keyboard navigation.

A block wraps any items — actions, checkboxes, headings, separators, submenus —
and stays in the menu. Set `lines` to show at most that many rows; further rows
scroll inside the block. `lines` is an integer of at least 1; any other value
throws a `TypeError`. Omit it to show every row. The height is `lines` times
the first action row. Items before and after the block stay put.

```js
{
  type: "block",
  lines: 4,
  items: [
    { label: "Notes.txt", action: () => {} },
    { type: "checkbox", label: "Pin", checked: false },
    { label: "Draft.docx", action: () => {} }
  ]
}
```

## Custom content

Use a `custom` item to mount DOM created by your application or another
library. The renderer receives a container and the menu's `data`; return a
cleanup function when the mounted content needs to release resources:

```js
{
  type: "custom",
  render(container, data) {
    const input = document.createElement("input");
    input.placeholder = "Filter…";
    input.value = data?.query ?? "";
    container.appendChild(input);
    return () => input.remove();
  }
}
```

The renderer runs each time the menu opens. Its cleanup runs when the menu
closes, is destroyed, or is rendered again. Custom content can include inputs,
forms, or other DOM elements; the application is responsible for their
behavior and styling. Use DOM APIs rather than inserting untrusted HTML.

Items with `type: "checkbox"` or `type: "radio"` display their `checked` state.
Their action receives the new state as its third argument; for radio items,
`radioGroup` makes choices mutually exclusive within the menu. Toggling a
checkbox or radio leaves the menu open.
Set `danger: true` to draw an action in red. Set `detail` for a muted second
line under the label. Set `href` to navigate when the item is activated;
`target: "_blank"` opens a new tab. `javascript:` URLs are ignored.
`getItems` may return a promise: the menu opens when it resolves, and a newer
open or a close discards a stale result. If it rejects, the menu dispatches a
bubbling `contextmenu:error` event from `menu.element` with the error in
`event.detail.error`. A submenu's `subMenu` may be a
function instead of an array. It runs the first time that submenu opens and
may return a promise; the row shows "Loading…" until then.
Moving the pointer toward an open submenu does not switch to the row
underneath. Submenus open in the reading direction: to the right, or to the
left when the menu is right-to-left. The arrow keys follow the same direction.
Visual shortcuts are hidden by default. Set `showShortcuts: true` to display
them; `shortcut` is only a visual hint, and the application must handle the
keyboard shortcut itself.

Navigate menus with the arrow keys, `Home` / `End`, `Enter` / `Space` and
`Escape`. Focus returns to the previously active element on closing unless the
user moved it outside the menu. Submenus also open on click or touch. On touch
screens, a long press opens the menu (500 ms by default); pass
`longPressMs: false` to `attach()` to disable it. Long menus scroll within the
available height. A block with `lines` keeps that row limit when it is shorter
than the screen.

By default, the menu closes when the mouse or pen leaves it. Pass
`closeOnMouseLeave: false` to keep it open on pointer exit. It can still close
on an outside click, focus leaving the menu, Escape or item activation.

Menus and submenus size themselves to their contents, up to the viewport
dimensions. They scroll vertically when they reach the height limit. Set the
CSS custom properties `--jscm-width` and `--jscm-max-height` on the menu to
choose smaller maximum dimensions; they apply to submenus too:

```js
menu.element.style.setProperty("--jscm-width", "250px");
menu.element.style.setProperty("--jscm-max-height", "60vh");
```

Long labels are truncated on one line when the width is limited. Pass
`wrapLabels: true` to `createContextMenu` to wrap them instead, including in
submenus. Labels use as many lines as necessary, including for long unbroken
words. Shortcut hints remain single-line and may still be truncated.

```js
const menu = createContextMenu({ wrapLabels: true });
```

## Corner radius

Set `radius` to a CSS `border-radius` value for the menu and all submenus.
For the former Line appearance, use `0.1rem` for small, `0.125rem` for normal,
or `0.2rem` for large. A configured radius stays fixed when the size changes.
Use `menu.setRadius("2px")` to change it, or `menu.setRadius()` to restore the
size-dependent default. Invalid values throw a `TypeError`.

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

Use `itemStyle` to style menus and items, including submenus. Unspecified options
keep the current theme's appearance:

```js
const menu = createContextMenu({
  colorScheme: "light",
  itemStyle: {
    bold: true,
    italic: false,
    underline: false,
    background: "#fff5eb",
    borderColor: "#8a3600",
    badgeBackground: "#8a3600",
    badgeColor: "#ffffff",
    color: "#8a3600",
    hoverBackground: "#ffe3c2",
    hoverColor: "#8a3600"
  }
});
```

Colors accept CSS color values and invalid values throw a `TypeError`.
`background` applies to menus and submenus; `borderColor` also colors separators.
`badgeBackground` and `badgeColor` set badge defaults, overridden by per-item
badge colors.
Choose text and background colors with sufficient contrast, including in
hover and dark mode. `hoverColor` is independent of `color`; if omitted,
the theme's hover text color is used. Formatting affects labels, not icon fonts.
The same options work in the React, Vue and Web Component integrations.

## Icons

### Inline actions

Add independent icon buttons before or after a row's text, including on
checkboxes, radio items and submenu parents. The borderless action area fills
the row height and is square for a single-line row. Actions are placed at the
row's left or right edge, outside the item icon, badge, shortcut and submenu
indicator:

```js
const menu = createContextMenu({ closeOnMouseLeave: false });
menu.element.addEventListener("contextmenu:action", (event) => {
  const { name, item, data } = event.detail;
  console.log(name, item.label, data);
});

const items = [{
  label: "Document",
  action: (data) => console.log("Open", data),
  inlineActions: [
    { name: "edit", label: "Edit document", icon: "✎", position: "left",
      action: (data) => console.log("Edit", data) },
    { name: "delete", label: "Delete document", icon: "×", closeOnActivate: true }
  ]
}];
```

Each action requires a `name`, accessible `label` and `icon` (using the same
formats as item icons). `position` defaults to `"right"`; `disabled` disables
the button. Activating a button emits the bubbling `contextmenu:action` event
with `{ name, item, data }` in `detail` and invokes its optional `action(data)`
callback, without invoking the row's action. The menu stays open unless
`closeOnActivate` is true. Set `closeOnMouseLeave: false` if the menu should
also remain open when the pointer leaves it.

From the row, press Right Arrow to focus its first enabled icon action; use
Left/Right to move between actions and back to the row, Enter or Space to
activate, and Up/Down to move to another row. Enter on a submenu row opens its
submenu.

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

CSS is never injected. Load the base styles and the default theme:

```js
import "@octolo/js-contextmenu/base.css";
import "@octolo/js-contextmenu/themes/default.css";
```

`theme` is `"default"` or `"glass"`. Glass is a frosted, translucent panel;
load `@octolo/js-contextmenu/themes/glass.css` instead of, or in addition to,
the Default theme. `@octolo/js-contextmenu/style.css` imports the base styles
and both themes.
