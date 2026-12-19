# @octolo/js-contextmenu-builder

All presets use the same mixed-component Builder. Its
toolbar has an **Add root item** button, opening a modal catalogue of
components, layouts and presets. Add root rows, blocks, menus, tooltips, notifications, popovers
or modal components to the same tree. Roots reuse the existing row/block
tree editor without separate cards or repeated Builder headings, and can be
removed entirely, including the last root.
Root layouts render directly in the Playground, without an overlay trigger.
There is no separate Workspace mode. The preset selector loads a complete
tree; its refresh icon sits inside the native dynamic-form left service slot,
with **Global options** and **+ Add root item** below the selector. The refresh
button resets the entire tree to the original preset, including removal of added roots.
Drafts, including an empty tree, persist separately for each preset.
The Playground creates one button per type present and cycles through that
type's instances on successive clicks. Removing the last instance removes
its trigger and disposes its overlays.
Its background uses subtle theme-aware radial colors and a decorative
Playground pattern.
Component appearance and behavior remain in the Options drawer; the header
keeps Vanilla ES modules, classic, React and Vue source generation available.
The global Theme selector includes No theme, Default and Glass.
Glass owns the frosted surface: blur, saturation, and the alphas for the
background, border, separator and hover. Presets supply colors only. Use
`appearanceColorPresets` (or the Appearance demo presets Frosted / Midnight /
Ocean / Rose / Ink) for ready-made looks.
Global palette pickers show and apply their colors directly, without activation
checkboxes. Resetting a palette color restores its automatic interface color;
it does not disable palette generation. Advanced color fields are optional:
leave them empty to inherit the primary/secondary palette.
Their placeholders and adjacent pickers show the calculated colors.
Calculated colors are separate from field values: empty overrides stay empty
in the form state and are omitted from saved preferences as the palette changes.
Entering a color or using its picker creates an override; clearing or
resetting the field restores inheritance. On Glass, the theme tints those
colors and leaves generated hover fills empty so the frosted layer stays
visible.
Notification level indicators retain their semantic accent colors.
**Clear advanced colors** clears all five color overrides at once while
preserving the primary/secondary palette and other appearance settings.
The global **Border (px)** number field controls overlay border thickness.
Set it to zero to remove borders or clear it to restore the theme default.
**Truncate titles and subtitles** and **Close when pointer leaves menu**
belong to the edited element, in its Options tab. Truncation is on unless that
element sets `wrapLabels: true`. Closing on leave stays on unless that
element sets `closeOnMouseLeave: false`.
The JavaScript/HTML switch sits in a bottom-divided header, with unframed source
code directly below it.
Dedicated component/preset pages remain available from the Component selector
and their existing hash links.
Pass `preview: false` to reuse an editor without creating its internal menu
or showing its preview controls when an external Playground owns rendering.

Visual builder for editing a JSON menu with a live preview, modeled after
`js-dynamic-form-builder`: nested tree, radius control, light / dark mode and
Small / Normal / Large sizes.
Edit (⚙) / Add (+) and Move up / down each share a half-width column of two
stacked square Unicode buttons, without generated SVG.
Long tree labels truncate, with the full label available on hover.
Rows narrower than 30rem hide secondary add controls (heading, separator,
block) while keeping Edit, Add, movement and deletion. Content modes retain
their restrictions. Demo builders follow the shared interface color scheme,
independently of the preview's product theme.
The toolbar below the preset selector opens the shared Options drawer and
provides **Add root item** inside the Builder panel. Builder
scrollports keep square clipping boundaries so the nested
tree's own rounded borders remain intact.
Options use three lightweight groups: Preset, then Colors, then Appearance, with inline
dimensions. A preset sets the theme, the radius, and Primary and Secondary. Bold, italic and underline are component overrides. Primary and Secondary sit side by side as large swatches with their labels above,
which appears only when enabled. Component sections reuse this compact layout
without nested cards, including on narrow screens.
**Add root item** opens the workspace catalogue of bare components and layouts
(not named presets like File or Long menu — those stay in the preset selector).
In-tree "+", opens the same modal filtered by each node's capabilities:
**Contains** (action/row, checkbox, radio, heading, separator, block) and
**Triggers** (toast, snackbar, dialog, …). A trigger is embedded on the item and
rendered as an indented `Trigger · …` child. Every node exposes Edit, Add,
Move, and Delete. The form also supports checkboxes, radio groups, initial
states, a second line, a destructive style, links and displayed shortcuts.
The item editor separates general settings from icons and inline icon actions
with a selector in its header. Its header and actions remain visible while the
form scrolls. Icon settings are unavailable for headings and blocks.
Composition controls expose explicit padding and margin for rows and blocks;
their children have no automatic spacing.
Switches reveal optional shortcut, link and badge settings. Disabling an
option removes it when saving; re-enabling it before saving restores its fields.
The item editor also supports notification dots and text or number badges,
with per-item text and background colors and an accessible description.
Badge colors accept CSS values and include native color pickers.
Leave badge text empty for a dot. Badges are included in the exported menu JSON.
The item editor manages decorative and interactive icons in one list before or
after a label. An icon without an action name is decorative; a named icon has
an accessible label, optional disabled state and optional close-on-activation
setting. Icons are exported in the menu JSON and
can display their label beside the icon with **Show button label**. Actions
can be tested in the preview; connect application behavior to the core's
`contextmenu:action` event or action callbacks after export.
Shortcuts are hidden by default in the preview; pass `showShortcuts: true`
to display them. The complete preset enables label wrapping and limits
menu width to 260px. It shows every item kind together, including a five-level
submenu, a submenu loaded on open, a destructive action, a link, a detail line
and a right-to-left switch. Submenus move left, up or down when they would leave
the screen. Moving toward an open submenu does not switch to the row underneath.
The searchable preset browser includes menu patterns, inline actions,
dropdowns, tooltips, tooltip discovery, Toast, Snackbar, Popover, Hover card,
Dialog, Alert dialog, Drawer and Lightbox. Each component has its own presets.
The `previewDropdown: { offset: 8 }` builder option adds an anchored dropdown
to the preview; positioning is configured through the core's `attach` options,
not the exported menu JSON. Context-menu previews open from the Playground
menu trigger.

The preset catalog in `presets/presets.json` contains data-only records with
`id`, `title`, `description`, `category` and `config`. The menu behavior helper
in `presets/preset-renderers.js` handles interactive behavior that JSON cannot
represent, such as lazy submenus and custom HTML. Preset data never contains
executable JavaScript. `npm run build` generates `presets/presets-data.js`
from the JSON so the browser can load the catalog without a server or `fetch`.

Content modes edit the same composition that the primitive renders. Rows use
optional `items` for inline children, while blocks stack their `items`
vertically. These are not menu sub-items. The editor exposes **Fill available
space**, **Scroll overflowing content**, and optional external plain text or
sanitized HTML on rows and blocks. Empty labels are allowed for containers.
Menu-only controls and item types remain unavailable in content modes.
Row mode keeps one root row but permits nested children; only that root
cannot be moved or deleted.

Dialog and Drawer presets use ordinary header/body/footer rows and blocks.
Alert-dialog presets include their visible heading, explanation and native
confirmation actions in the composition. Lightbox images and close actions
also live in the editable tree rather than being injected outside it.
The form preset demonstrates nested rows and an external HTML form.
Generated source uses the same content and disposes owned compositions.
Use core `content` DOM nodes or trusted mount functions for application
widgets; executable strings are neither stored nor evaluated by the Builder.

The icons preset demonstrates menu items with native Unicode icons.

Demo interface colors are independent from the product theme. The demo's CSS
tokens supply the menu colors while the selected Default or Glass theme keeps
its own visual treatment. Scrollable demo panels use thin, theme-aware native
scrollbars with stable gutters to avoid content shifts. Overlay scrolling
follows browser and OS preferences. The builder also exports `parseHexColor`,
`contrastRatio`, `mixColor`, `toHex` and `contrastingColor` so other demo
surfaces can reuse the same palette calculations.

The `complete` preset includes every item kind, a five-level submenu, a lazy
submenu, and preview-only custom content. The `sections` preset demonstrates
interactive HTML controls; these runtime-only items are added with
`transformPreviewItems` and are not part of the exported menu JSON. Use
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
In the demo settings, a custom background also generates contrasting text when
no text color is explicitly selected; the same applies to hover colors.
Set a primary hex color to generate light and dark tinted menu backgrounds,
borders, separators, badges, hover backgrounds and contrasting text. An optional
secondary hex color influences the accents and is used as the basis for text;
otherwise the primary color is used. If only a secondary color is set, it is
used as the base tint for the palette. Palette generation is independent of
the visual theme, including No theme, and follows explicit or system light/dark
mode changes. Manually entered
menu and item colors and per-badge colors take precedence. Generated
colors appear as placeholders and remain automatic until overridden. Generated
text targets a 4.5:1 contrast ratio, borders a 3:1 ratio and hover backgrounds
a 1.5:1 ratio against their respective backgrounds.
The exported item style contains the generated colors for the current color
scheme; change the interface mode in the demo header to generate colors for
another scheme.
Choose colors with sufficient contrast in normal and hover states, in each
color scheme. The styled preset demonstrates bold orange text with a light
orange hover background in light mode.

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

Open `presets/index.html` for the unified searchable component browser.
The top bar selects a component, while the selector replacing the Builder
title lists only that component's presets. Every component uses the same
independently toggleable Builder / Playground / Code | Source panels.
The last selected preset
is remembered per component while navigating, and direct preset links remain
supported. The demo interface mode and menu theme are
independent preferences: the demo palette colors the menu while Default and
Glass retain their product-specific appearance. Builder / Playground view and
menu defaults persist while navigating between components and presets.
The framework selector offers Vanilla (ES modules), Vanilla (classic), React
and Vue for every component and preserves the choice across components.
All generated examples use the current Builder content and Options.
Non-menu previews share the native component renderer; their React and Vue
examples mount the same core APIs through framework lifecycle hooks and
dispose overlays, discovery listeners and notifications on unmount.
Menu presets retain their live React and Vue trigger adapters.
Both Vanilla modes share the same live
preview: ES modules generates JavaScript imports, while classic generates
HTML stylesheet and script tags using the global `JSContextMenu` API.
The classic snippet assumes the HTML page is beside `node_modules` after
installing `@octolo/js-contextmenu`; adjust asset paths for your deployment.
React and Vue examples expect an existing `<div id="app"></div>` mount point.
Non-menu module examples export `unmount()` for teardown.
The Code | Source panel places its JavaScript and HTML buttons directly in the
bottom-bordered header, with the same button styling as the workspace controls.
It switches between the JavaScript example and the
last HTML rendered by the components, including portal-mounted menus.
Open or interact with the preview to update the HTML. The last populated
structure remains available after closing a menu and is discarded when its
component is destroyed. HTML is displayed as text, not executed or recreated.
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

Builder edits content, while appearance and behavior remain in Options.
Tooltip and discovery presets reuse the item editor for a single content row
with title, subtitle, icon, badge, shortcut and inline actions, without menu
hierarchy controls. Toast and Snackbar also edit a single rich row. In the
demo, a single-row component is displayed once, with its content and component
actions on the same root. Other primitives compose rows and nested blocks,
including headers with close icons
and optional action footers, through the same `createContentBlock` API.
Alert dialog retains its native accessible title, explanation and confirmation
buttons, with its supporting content edited in Builder.
All primitives share the Playground, generated JavaScript / DOM source and
per-component JSON options editor. Drawer presets include side panels and
bottom sheets.
Toast presets cover success, information, warning and persistent error levels;
timed notifications show a countdown that pauses on hover or focus.
Toast and Snackbar component options expose level, progress and an independent
`progressColor` for the countdown bar.
Lightbox presets retain a fixed demo image with editable caption/action rows.
Demo-only actions report their name in Playground rather than simulating
downloads, sharing or application navigation.
The former `#overlays` link redirects to the Dialog preset.
Omitted appearance values inherit
the shared defaults in Options; explicit component values override them.
Tooltip and tooltip-discovery placement and timing come from the preset.
Interface color mode remains in the header and
cannot be overridden in a component editor; menu preview callbacks stay in the
menu behavior helper because they cannot be represented as JSON.

For embedded content editing, pass `contentMode: "row"` or `"block"` to
`createContextMenuBuilder`. Row mode requires exactly one row. Block mode
supports rows, nested blocks, headings and separators. Both modes reuse the
same editor and JSON events, but do not mount a menu preview or expose
menu-specific navigation, checkbox/radio types or hierarchy on rows.
