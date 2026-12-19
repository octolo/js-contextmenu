# js-contextmenu

Vanilla TypeScript core for the context menu, with no framework dependencies.
The React, Vue and Web Component wrappers build on this API.

## Shared appearance types

Menus, dropdown menus, tooltips, popovers, dialogs, drawers, alert dialogs, and
lightboxes, toasts, and snackbars share the `theme`, `size`, `colorScheme`, and
`radius` options through `OverlayAppearanceOptions`. Use `OverlayTheme`,
`OverlaySize`, and `OverlayColorScheme` when defining APIs for additional
overlay primitives.
The existing `MenuTheme`, `MenuSize`, and `ColorScheme` names remain available
as compatible aliases.

The bundled Default and Glass themes keep the same zero-spacing defaults as
No theme. Glass is the frosted-layer architecture (`::before` blur so fixed
submenus are not clipped); colors, opacity and blur are configured with
`itemStyle` (or Appearance color presets in the builder). Explicit layout
`padding` and `margin` options remain available.
Custom themes can define spacing through CSS, including
`--jscm-item-pad-block` and `--jscm-item-pad-inline` for menu rows and surfaces.
Explicit layout spacing takes precedence over normal theme rules; a theme
can deliberately enforce spacing with `!important`.
Submenu carets use the same icon cells and glyph size as other row icons.
Their default is the Unicode character `›` with semibold weight. It inherits
the text color and mirrors in RTL, without SVG or CSS-drawn shapes.

Overlay surfaces clip their content to the configured rounded outline.
Menus and popovers retain native scrolling; dialogs, drawers and lightboxes
scroll their content containers. Toasts and snackbars clip progress bars and
other children at their outer border. Tooltips use an inner clipped row so
their positioning arrow remains visible outside the surface. Fixed submenus
and separately mounted overlays remain independent of this content clipping.

## Layout helpers

`createRow` and `createBlock` create lightweight DOM containers for composing
overlay content. A row uses flex by default; `columns` switches it to a
responsive CSS grid. A block arranges its children vertically. Pass existing
DOM nodes as children; no HTML strings are interpreted. Rows and blocks add no
spacing between their children by default.

```js
import { createBlock, createRow } from "@octolo/js-contextmenu";

const header = createRow([title, actions], {
  padding: "0.75rem 1rem",
  border: "bottom"
});
const body = createBlock([description, form]);
const preview = createRow([form, previewPanel], { columns: 2 });
```

Load `@octolo/js-contextmenu/base.css` or `style.css` to apply the layout
styles. The helpers do not create or manage overlay lifecycle. Both support
`grow: true` to take remaining space along their parent's flex axis and
`scroll: true` for vertical overflow. The parent must have a constrained
height for remaining-height allocation or scrolling to be visible.
Returned containers expose `destroy()` to dispose their managed descendants.
Rows and blocks also accept CSS `padding` and `margin`, and a themed `border`
on `top`, `right`, `bottom`, `left` or `all` edges. These options also work in
structured content and are editable in the Builder's Composition controls.
`createContentBlock` accepts either an array of children or a complete
`{ type: "block", items, padding, margin, border, grow, scroll }` definition to
configure the root without an extra wrapper.

### Structured content

Set `itemStyle.borderWidth` to a non-negative number of pixels to override the
overlay surface border. Zero removes it; omit it to keep the theme default.

`createContentRow` renders the same label/detail, icon, badge, shortcut and
inline-action primitives used by menu rows, without menu navigation. Menu rows
retain their native list and keyboard semantics while using the shared row
layout. Direct and discovered tooltips both use content rows and the same
full-height inline action buttons as menus. Toast, snackbar, lightbox and alert
dialog controls share the same action-button foundation; their specialized
appearance and behavior remain specific to their purpose.
`createContentBlock` composes these rows with nested `{ type: "block", items }`
containers, headings and separators. Rows can also have `items`: these children
are laid out inline, not opened as a submenu. An empty `label` allows a row to
serve only as a container. Children and external content are optional.
Strings are never interpreted as HTML.
Pass the resulting DOM to a dialog, drawer, popover or hover card:

```js
import { createContentBlock, createDialog } from "@octolo/js-contextmenu";

const content = createContentBlock([
  { label: "Record details", detail: "Optional subtitle", icons: [{ icon: "◇" }] },
  {
    type: "block", grow: true, scroll: true,
    items: [{ label: "The body of the dialog." }]
  },
  {
    label: "Actions",
    icons: [{ name: "close", label: "Close", icon: "×" }]
  }
]);
const dialog = createDialog(content, { label: "Record details" });
content.addEventListener("jscm:row-action", ({ detail }) => {
  if (detail.name === "close") dialog.close();
});
dialog.open();
// On application teardown, dispose the overlay before its owned composition.
// dialog.destroy();
// content.destroy();
```

Header, body and footer are ordinary rows/blocks: omit or reorder them in the
configuration rather than adding a component-specific content renderer.
Actions emit `jscm:row-action` with `{ name, item, action }` and invoke their
optional callback. Content rows have no submenus, file pickers or navigation.
The `icons` list accepts decorative and interactive icons in the same format.
An icon without `name` is decorative and hidden from assistive technology; a
named icon is a button and requires an accessible `label`. Use `position` to
place either kind before or after the row text. Decorative icons default to
the left and named icons to the right. Existing `icon` and `inlineActions`
properties remain supported.
Decorative and interactive icons share the same cell dimensions and glyph
size. Tooltip edge spacing does not depend on whether an icon has an action.
Tooltip labels have no added margin or padding.
Set a named icon's `showLabel: true` to display its label beside its icon,
for example for explicit confirmation and cancellation buttons.

Rows and blocks accept `content` alongside or instead of `items`:

- A string renders as plain text.
- `{ html: "<strong>Details</strong>" }` renders DOMPurify-sanitized HTML.
  Scripts, event handlers, inline styles and embedded browsing contexts are
  not accepted. Use CSS classes for styling. No string is evaluated as code.
- A DOM node is moved without cloning; `destroy()` restores its original
  position and preserves its state and listeners. Do not mount the same node
  into multiple active compositions.
- A trusted application function receives a host element at creation and may
  return a cleanup function. Use it to mount other components, including
  framework views, and return their unmount/disposal operation.

```js
const content = createContentBlock([
  { label: "", items: [
    { label: "Title", grow: true },
    { label: "Status", badge: { text: "Draft" } }
  ] },
  { type: "block", grow: true, scroll: true, content: existingForm },
  { label: "", content(host) {
    const widget = mountApplicationWidget(host);
    return () => widget.destroy();
  } }
]);
```

Calling `content.destroy()` is idempotent and disposes nested mounts.
Destroy a dialog, drawer or popover before destroying its supplied composition:
these primitives borrow and restore DOM, rather than owning application mounts.
Toasts and tooltips own the rows they construct and dispose them automatically.
If content construction fails, already-mounted children are disposed.

## Dropdown menu

`createDropdownMenu` turns a button into an anchored menu trigger while
reusing the context menu renderer, submenus, keyboard navigation, and
appearance:

```js
import { createDropdownMenu } from "@octolo/js-contextmenu";
import "@octolo/js-contextmenu/base.css";

const dropdown = createDropdownMenu(
  document.querySelector("#actions"),
  [
    { label: "Edit", action: () => editRecord() },
    { label: "Archive", action: () => archiveRecord() }
  ],
  { offset: 8, position: ["bottom-left", "top-left"] }
);

// The button toggles the menu; application code can also close it directly.
dropdown.close();

// When the trigger is no longer used:
dropdown.destroy();
```

Use a `<button type="button">` trigger. Items may be a static menu result or a
factory receiving `(trigger, event)`; asynchronous menu results are supported.
The trigger's `aria-haspopup`, `aria-expanded`, and `aria-controls` are managed
and restored on destroy. Escape, Tab, selection, and outside pointerdown close
the menu; `onOpenChange(open)` can observe state changes. `offset` defaults to
zero. The dropdown stays open while the pointer leaves the menu.

## Optional movement

`createMoveInteraction` adds drag and keyboard movement to a positioned
element. It is opt-in: existing menus and tooltips do not install these
listeners or change their positioning. Movement uses the CSS `translate`
property, so the element's existing `transform` remains intact. Any existing
`translate` must use pixel values.

```js
import { createMoveInteraction } from "@octolo/js-contextmenu";

const movement = createMoveInteraction(dialog, {
  handle: dialog.querySelector("[data-move-handle]"),
  bounds: "viewport",
  step: 10
});

// When the dialog closes:
movement.destroy();
```

The handle must have a meaningful accessible name; the interaction adds
keyboard shortcut and movement instructions, and makes a non-focusable handle
focusable. Focus the handle and use the arrow keys to move; hold Shift for
five-times larger steps. `bounds` accepts `"viewport"` (the default) or a
same-document element whose bounds constrain movement. `step` must be a
positive finite number. Destroying the interaction removes its listeners and
restores the original inline styles and accessibility attributes.

## Modal dialog

`createDialog` moves an existing content element into a centered modal. The
dialog traps keyboard focus, makes the rest of the document inert, and locks
document scrolling while open. Escape closes the topmost active overlay;
backdrop clicks do not close by default. Set `closeOnEscape: false` to disable
Escape dismissal without closing an underlying overlay instead. This option
also applies to drawers, lightboxes and alert dialogs.

```js
import {
  createDialog,
  createDropdownMenu,
  createRow
} from "@octolo/js-contextmenu";
import "@octolo/js-contextmenu/base.css";

const dialog = createDialog(document.querySelector("#edit-panel"), {
  label: "Edit record"
});

// Call from an application action, such as a button click.
dialog.open();
dialog.close();

// When the dialog is no longer used:
dialog.destroy();
```

The dialog focuses an `[autofocus]` element, the first focusable element, or
the dialog itself when no focusable content exists. Focus and document
scrolling are restored on close; `destroy()` also restores the content to its
original DOM position. Set `closeOnBackdrop: true` to make backdrop clicks
dismiss it. The default width is `42rem`; override it with
`--jscm-dialog-width` on `dialog.element`. Use `onOpenChange(open)` to observe
Escape, backdrop, and programmatic state changes.

Use the layout helpers to compose headers, actions, and bodies. If a menu is
opened from inside the dialog, set its `mount` to `dialog.element` so it
remains above the backdrop and inside the focus boundary:

```js
const header = createRow([title, actions]);
const menu = createDropdownMenu(trigger, items, { mount: dialog.element });
```

## Drawer

`createDrawer` reuses the modal Dialog lifecycle and places its panel against
the left, right, or bottom viewport edge. It traps focus, makes the background
inert, and locks scrolling while open. The panel slides in unless the user
prefers reduced motion.

```js
import { createDrawer } from "@octolo/js-contextmenu";
import "@octolo/js-contextmenu/base.css";

const drawer = createDrawer(document.querySelector("#filter-panel"), {
  label: "Filters",
  side: "right",
  closeOnBackdrop: true
});

drawer.open();
drawer.close();
drawer.destroy();
```

`side` defaults to `"right"`; `"left"` and `"bottom"` are also available.
Backdrop dismissal follows the Dialog default (off) unless
`closeOnBackdrop: true` is set. The default width for left and right drawers is
`28rem`; customize it with `--jscm-drawer-width` on `drawer.element`. A bottom
drawer is limited to 80% of the viewport height by default; adjust it with
`--jscm-drawer-height`.

## Lightbox

`createLightbox` uses Dialog's modal lifecycle to show caller-supplied media or
content in an immersive surface. It focuses a close button, closes on Escape
or backdrop by default, and constrains images and video to the viewport.

```js
import { createLightbox } from "@octolo/js-contextmenu";
import "@octolo/js-contextmenu/base.css";

const image = document.querySelector("#gallery-image");
const lightbox = createLightbox(image, {
  label: "Image viewer",
  closeLabel: "Close image viewer"
});

document.querySelector("#open-image").addEventListener("click", () => {
  lightbox.open();
});

// When the image viewer is no longer used:
lightbox.destroy();
```

The supplied content is moved into the modal and returned to its original DOM
position on `destroy()`. Set `closeOnBackdrop: false` to disable backdrop
dismissal. Localize `label` and `closeLabel`; the default maximum panel width
is `96rem`, customizable with `--jscm-lightbox-width` on `lightbox.element`.
Entrance motion respects the user's reduced-motion preference.

## Alert dialog

`createAlertDialog` provides a standard confirmation prompt with a title,
plain-text description, cancel button, and confirmation button. It uses the
modal Dialog’s focus management and scroll lock. Clicking the trigger opens
the alert; the cancel button and Escape close it. Backdrop clicks do not
dismiss confirmation prompts.

```js
import { createAlertDialog } from "@octolo/js-contextmenu";
import "@octolo/js-contextmenu/base.css";

const confirmation = createAlertDialog(
  document.querySelector("#delete-record"),
  {
    title: "Delete record?",
    description: "This action cannot be undone.",
    cancelLabel: "Keep record",
    confirmLabel: "Delete",
    onConfirm: () => deleteRecord()
  }
);

// The trigger opens it; code can also control it directly.
confirmation.open();
confirmation.close();

// When the confirmation is no longer used:
confirmation.destroy();
```

The cancel button receives initial focus. `onConfirm` runs synchronously when
the confirmation button is pressed; if it returns normally, the alert closes.
The trigger’s `aria-haspopup`, `aria-expanded`, and `aria-controls` are managed
and restored on destroy. Use localized labels and descriptions for your
application.

Pass an optional `content` element, such as a `createContentBlock(...)` result,
to add rich supporting rows between the explanation and native action buttons.
An element moved from an existing parent is restored there on destroy.

For a complete custom composition, pass `layout` instead of `content`.
Include enabled buttons with `data-jscm-action="cancel"` and
`data-jscm-action="confirm"`; shared inline actions named `"cancel"` and
`"confirm"` set these attributes automatically. The native confirmation
handler and safe initial focus stay attached to those buttons. The layout
owns the visible title, explanation and footer; `title` and `description`
remain the accessible name and description. The layout is restored on destroy.
Lightboxes can set `closeButton: false` when their composition supplies its
own close action; the default built-in close control remains unchanged.

## Toast

`createToast` displays a non-blocking notification in a shared screen region.
Status messages dismiss after five seconds by default; pointer hover and focus
pause the timeout. Each toast has a dismiss button. The message accepts plain
text or a `ContentRow` with title, detail, icon, badge and inline actions.
Row actions marked `closeOnActivate` dismiss the notification.
Set `level` to `"info"`, `"success"`, `"warning"` or `"error"` for a semantic
accent on the border and icon. The level does not change announcement priority;
use `role: "alert"` for an assertive announcement. Set `progress: true` to show
the remaining duration. Its countdown pauses with the timeout on hover or focus
and is omitted for persistent (`duration: 0`) notifications. Use
`progressColor` to style the countdown bar independently from the level accent.

```js
import { createToast } from "@octolo/js-contextmenu";
import "@octolo/js-contextmenu/base.css";

const toast = createToast("Record saved", {
  position: "bottom-right",
  duration: 5000,
  level: "success",
  progress: true,
  progressColor: "#0ea5e9"
});

// The notification also has a dismiss button.
toast.close();
```

Choose `top-left`, `top-center`, `top-right`, `bottom-left`, `bottom-center`,
or `bottom-right`; toasts at the same position share a container. Set
`duration: 0` to keep a status message open until dismissed. Alerts
(`role: "alert"`) persist by default; set `closeLabel` to localize the
dismiss-button name. The default role is `"status"`. Customize the region's
stacking order with `--jscm-z-toast` on `document.body`.

## Snackbar

`createSnackbar` uses Toast's lifecycle, rich content rows, levels, countdown
and independent `progressColor` with a bottom-center default and an optional
action button:

```js
import { createSnackbar } from "@octolo/js-contextmenu";
import "@octolo/js-contextmenu/base.css";

const snackbar = createSnackbar("Record archived", {
  action: {
    label: "Undo",
    onAction: () => restoreRecord()
  }
});
```

The action button is optional. Its callback runs synchronously; the snackbar
closes when the callback returns normally and stays open if it throws. The
action label and `closeLabel` should be localized for the application.
`duration`, `position`, and appearance options are inherited from Toast.

## Popover

`createPopover` displays interactive DOM content in a non-modal dialog anchored
to a trigger. The trigger toggles it on click; Escape and pointer interaction
outside the trigger and popover dismiss it. Opening moves focus to the dialog;
Escape or a programmatic close restores focus when it was inside. It does not
trap focus. Supply a non-empty accessible `label` and an `HTMLElement` from the
same document as the trigger:

```js
import { createPopover } from "@octolo/js-contextmenu";
import "@octolo/js-contextmenu/base.css";

const popover = createPopover(
  document.querySelector("#settings-trigger"),
  document.querySelector("#settings-panel"),
  {
    label: "Settings",
    position: ["bottom-left", "top-left"],
    offset: 8,
    theme: "default",
    size: "normal",
    colorScheme: "auto"
  }
);

// The trigger opens/closes it; methods are available for application control.
popover.open();
popover.close();

// When the trigger is no longer used:
popover.destroy();
```

The supplied content node is moved into a dialog mounted under
`document.body`, then returned to its original position by `destroy()`. The
popover uses shared placement, appearance, and Escape coordination. It flips
and stays within the viewport; the default placement order is bottom-left,
top-left, bottom-right, then top-right. `itemStyle` can customize surface,
border, and text colors. Appearance setters can update an open popover.

## HoverCard

`createHoverCard` reuses Popover's positioning and dismissal behavior, opening
after a pointer-hover delay or immediately when its trigger receives keyboard
focus. Opening on focus does not move focus into the card. Pointer movement
between trigger and card keeps it open; Escape and outside interaction dismiss
it.

```js
import { createHoverCard } from "@octolo/js-contextmenu";
import "@octolo/js-contextmenu/base.css";

const hoverCard = createHoverCard(
  document.querySelector("#profile-trigger"),
  document.querySelector("#profile-preview"),
  {
    label: "Profile preview",
    openDelay: 300,
    closeDelay: 150
  }
);

// Use hoverCard.open(), hoverCard.close(), or hoverCard.destroy() as needed.
```

Both delays are non-negative finite numbers and default to 300 ms and 150 ms,
respectively. The trigger's click opens the card without toggling it closed.
The supplied content is restored to its original DOM position on destroy.

## Tooltip

`createTooltip` accepts plain text or a structured `ContentRow`, with an arrow
pointing toward its target. It opens above the target by default after 500 ms
on mouse/pen hover or keyboard focus. Choose `position: "top"`, `"bottom"`,
`"left"` or `"right"`; it flips to the opposite side when the preferred side
does not fit and the opposite side has more room. It closes when the pointer leaves or focus is lost
(unless the other is still active), and on Escape. It does not move focus.
Touch does not open it; essential information should not depend on a tooltip.
Plain text and rows without actions remain non-interactive `role="tooltip"`.
Rows with actions use a non-modal `role="dialog"` and allow pointer/focus
movement into the action buttons. Menu hierarchy is not supported.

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
Like a context menu, a tooltip accepts `radius` and the full `itemStyle`
surface API (colors, `*Opacity`, `*Blur`, `bold`, `italic`, `underline`).
Colors and radius must be valid CSS values. Hover and badge colors mainly
affect menus; structured rows can still provide individually styled badges.
Text is inserted as text, not HTML. The target's existing `aria-describedby`
is preserved, and `destroy()` removes only the tooltip's reference. Newlines in
the text are displayed as line breaks.

```js
createTooltip(target, {
  label: "Save the document",
  detail: "Changes are stored locally.",
  icon: "★",
  inlineActions: [
    { name: "help", label: "Help", icon: "?", position: "right" }
  ]
});
target.addEventListener("jscm:tooltip-action", ({ detail }) => {
  console.log(detail.name);
});
```

Discovery also accepts `getContent: (target) => contentRow`. Existing
`data-jscm-tooltip` text and `getActions` remain supported. Action buttons in
both tooltip modes support `disabled` and `closeOnActivate`.

### Automatic discovery

Use `createTooltipDiscovery` to discover marked elements with delegated events.
It creates one shared tooltip by default, so a large table does not need a
tooltip instance or event listeners on every cell. Elements added later work
without a DOM observer:

```html
<button data-jscm-tooltip="Save the document">Save</button>
<button
  data-jscm-tooltip="Details stay open until dismissed"
  data-jscm-tooltip-mode="instance"
  data-jscm-tooltip-position="top,bottom-left,right"
>Details</button>
```

```js
import { createTooltipDiscovery } from "@octolo/js-contextmenu";

const root = document.querySelector("#table");
root.addEventListener("jscm:tooltip-action", (event) => {
  const { name, target } = event.detail;
  console.log(name, target);
});

const discovery = createTooltipDiscovery(root, {
  getActions: (target) => target.matches("[data-editable]")
    ? [
        { name: "previous", label: "Previous", icon: "‹", position: "left" },
        { name: "edit", label: "Edit", icon: { class: "material-symbols-outlined", text: "edit" } }
      ]
    : []
});

// When the root is no longer used:
discovery.destroy();
```

`data-jscm-tooltip-position` accepts an ordered, comma- or space-separated
list: `top`, `top-left`, `top-right`, `bottom`, `bottom-left`, `bottom-right`,
`left`, `left-top`, `left-bottom`, `right`, `right-top` or `right-bottom`.
The first placement that fits is used; if none fits, the tooltip uses the
placement with the most room and stays within the viewport. The default order
is `top,bottom`. A single position, such as `left`, also tries its opposite;
use a list to choose a different fallback order.

Set `data-jscm-tooltip-mode="instance"` to create an independent tooltip that
stays open until its close button or Escape is used. Multiple independent
instances can remain open; Escape closes the most recently opened one.
`getActions(target)` supplies icon actions for both shared and independent
tooltips, and is called only when a marked target is activated.
Each action requires a `name`, accessible `label` and `icon`; `position`
defaults to `"right"`. Activating an icon dispatches a bubbling
`jscm:tooltip-action` event from the target with `{ name, target }` in
`event.detail`. Invalid markup or action configuration dispatches
`jscm:tooltip-error` from the discovery root with `{ error, target }`.

The React wrapper exports `useTooltipDiscovery(rootRef, options)` and
`useContextMenuDiscovery(rootRef, options)`; keep `options` stable with
`useMemo` and each hook destroys discovery on unmount. The Vue wrapper exports
`createTooltipPlugin(options)` and `createContextMenuPlugin(options)`, which
register `v-jscm-tooltip` and `v-jscm-menu`. Both directives release targets
when Vue unmounts them. See the [Vue integration guide](../vue/README.md).

## Context menu

### Automatic discovery

`createContextMenuDiscovery` uses one delegated listener on the root and a
shared menu by default. Marked elements can be added later without an observer:

```html
<button data-jscm-menu="file-actions">File actions</button>
<button data-jscm-menu="file-actions" data-jscm-menu-mode="instance">
  Keep this menu independent
</button>
```

Resolve a key through a registry or a factory. Factories receive the marked
target and the context-menu event:

```js
import { createContextMenuDiscovery } from "@octolo/js-contextmenu";

const root = document.querySelector("#files");
const discovery = createContextMenuDiscovery(root, {
  menus: {
    "file-actions": {
      items: [
        { label: "Rename" },
        { label: "Delete", action: () => deleteFile() }
      ],
      data: { source: "file-list" }
    }
  },
  actions: {
    archive: (data) => archiveFile(data)
  }
});
```

`getMenu(target, key, event)` can resolve registry keys dynamically. Instead of
a key, `data-jscm-menu` also accepts an item array or `{ "items": [...] }` JSON
object (optionally prefixed with `json:`). JSON action names resolve through
`actions`; no code is evaluated. Menus without an explicit action dispatch a
bubbling `jscm:menu-select` event from the trigger with `{ menu, item, data,
target }` in `event.detail`. Explicit actions take priority. Invalid
configuration dispatches `jscm:menu-error` from the discovery root.

Set `data-jscm-menu-mode="instance"` for an independently managed menu.
`data-jscm-menu-position` accepts the same ordered placement values as
tooltips; `position` in discovery options sets the fallback order.
`discovery.remove(target)` destroys a target's instance menu, and
`discovery.destroy()` removes delegated listeners and all managed menus.

The context menu and tooltip discovery share placement and mode resolution.
The Builder's [tooltip discovery preset](../builder/presets/index.html#tooltip-discovery)
demonstrates tooltip attributes; the menu API above covers contextual actions.

```js
import { createContextMenu } from "@octolo/js-contextmenu";
import "@octolo/js-contextmenu/base.css";
import "@octolo/js-contextmenu/themes/default.css";

const menu = createContextMenu({
  theme: "default", // "none" | "default" | "glass"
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

Long titles and subtitles in menus and tooltips are truncated on one line when
the width is limited. Pass `wrapLabels: true` to `createContextMenu`,
`createTooltip` or `createTooltipDiscovery` to wrap both instead, including in
submenus. Text uses as many lines as necessary, including for long unbroken
words. Shortcut hints remain single-line and may still be truncated. Other
structured content retains its existing wrapping behavior.

```js
const menu = createContextMenu({ wrapLabels: true });
const tooltip = createTooltip(target, "Long text", { wrapLabels: true });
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
    backgroundOpacity: 0.92,
    backgroundBlur: "12px",
    borderColor: "#8a3600",
    badgeBackground: "#8a3600",
    badgeColor: "#ffffff",
    color: "#8a3600",
    hoverBackground: "#ffe3c2",
    hoverBackgroundOpacity: 0.85,
    hoverColor: "#8a3600"
  }
});
```

Colors accept CSS color values and invalid values throw a `TypeError`.
Each color may be paired with `*Opacity` (0–1) and `*Blur` (a CSS length such
as `18px`). Color may be omitted so opacity or blur alone adjust the theme
surface — useful for glass. `backgroundBlur` drives the frosted surface filter;
on the glass theme it applies to the blur layer behind items.
`background` applies to menus and submenus; `borderColor` also colors separators.
`badgeBackground` and `badgeColor` set badge defaults, overridden by per-item
badge colors.
The same `itemStyle` options apply to tooltips, popovers, dialogs and toasts.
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
indicator. Adjacent actions touch in flex-based menu and content rows,
including tooltips.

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

See the [Icons preset](../builder/presets/index.html#icons).

CSS is never injected. Load only the base styles for a minimal black and
white interface that follows the color scheme:

```js
import "@octolo/js-contextmenu/base.css";
```

Optionally import a theme stylesheet:

```js
import "@octolo/js-contextmenu/themes/default.css";
```

`theme` is `"none"`, `"default"` or `"glass"`; it defaults to `"default"` for
compatibility. Choose `"none"` to use only base styling even when theme
stylesheets are loaded. Glass is a frosted, translucent panel; load
`@octolo/js-contextmenu/themes/glass.css` instead of, or in addition to, the
Default theme. `@octolo/js-contextmenu/style.css` imports the base styles and
both themes.
