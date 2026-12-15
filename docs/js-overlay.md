# js-overlay

A lightweight, extensible JavaScript overlay system.

`js-overlay` is the proposed direction for evolving `js-contextmenu` into a
broader, modular overlay library. It will manage floating UI elements and
layered interfaces through shared, reusable systems.

This is an evolution of the current library, not a rewrite that discards its
capabilities. Existing positioning and visual customization—including themes,
colors, borders, sizes, and corner radii—should be preserved and made reusable
across the new primitives. New capabilities, such as moving an overlay by
dragging it, should be optional shared systems rather than duplicated
primitive-specific implementations.

The goal is to provide a consistent foundation for contextual overlays, modal
interfaces, and notifications without duplicating lifecycle, positioning,
appearance, dismissal, and interaction logic.

> **Status:** This document describes the target architecture and roadmap. It
> is not a claim that every primitive or capability below is already
> implemented. The current library provides context menus, tooltips, popovers,
> hover cards, dropdown menus, dialogs, alert dialogs, drawers, lightboxes,
> toasts, and snackbars, with shared placement, discovery, and lifecycle logic.
> New capabilities should be introduced incrementally without breaking
> existing APIs.

## Features

- **Shared overlay engine** — Centralized lifecycle and overlay management.
- **Positioning engine** — Anchor-based placement and collision handling.
- **Shared appearance** — Reusable themes, colors, borders, sizes, and radii.
- **Shared composition** — Lightweight `Row` and `Block` layout helpers.
- **Overlay stack** — Manage multiple overlays and their stacking order.
- **Dismiss management** — Handle Escape, outside clicks, and dismissal rules.
- **Focus management** — Trap focus and restore it for modal overlays.
- **Composable interactions** — Add optional behaviors such as moving an
  overlay without coupling them to a particular primitive.
- **Portal support** — Render overlays outside the regular DOM hierarchy.
- **Modular architecture** — Use only the primitives and capabilities needed.
- **Extensible** — Build custom overlay components on top of the core.

## Overlay primitives

### Anchored overlays

Overlays positioned relative to a trigger, reference element, or pointer.

| Primitive | Description |
| --- | --- |
| `Tooltip` | Displays contextual, non-interactive information. |
| `Popover` | Displays interactive contextual content. |
| `HoverCard` | Displays rich contextual previews on hover. |
| `ContextMenu` | Displays a menu triggered by a context-menu interaction. |
| `DropdownMenu` | Displays a menu of actions or navigation options. |
| `Submenu` | Displays nested menu options. |

### Modal overlays

Overlays that can take control of the interface and optionally block
background interactions.

| Primitive | Description |
| --- | --- |
| `Dialog` | Displays modal or non-modal content. |
| `AlertDialog` | Requests confirmation for an important action. |
| `Drawer` | Displays a sliding panel attached to a viewport edge. |
| `Sheet` | Covered by `Drawer` with `side: "bottom"`. |
| `Lightbox` | Displays media in an immersive overlay. |

`Drawer`'s `side: "bottom"` option covers the bottom-sheet pattern. A separate
`Sheet` primitive is not planned unless it develops distinct behavior.

### Notification overlays

Temporary, non-blocking messages displayed above the application interface.

| Primitive | Description |
| --- | --- |
| `Toast` | Displays temporary feedback or status information. |
| `Snackbar` | Displays temporary feedback with an optional action. |

Toast and Snackbar may share an underlying implementation while using
different presentation presets.

## Architecture

The primitive catalog above is still the target; simplifying the source layout
does not remove any of those primitives. Start with a small set of cohesive
shared modules, and add each primitive module when its implementation begins.
Split modules into subfolders when their implementation or number of related
files makes that useful; avoid creating empty directories for future internal
capabilities. This is a logical target layout, not a requirement to move
existing files all at once:

```text
js-overlay/
└── src/
    ├── core/
    │   ├── appearance.ts
    │   ├── dom.ts
    │   ├── overlay-manager.ts
    │   ├── overlay.ts
    │   └── positioning.ts
    ├── interactions/
    │   └── move.ts
    ├── layout.ts
    ├── primitives/
    │   ├── menu/
    │   │   ├── context-menu.ts
    │   │   ├── dropdown-menu.ts
    │   │   └── context-menu-discovery.ts
    │   ├── tooltip/
    │   │   ├── tooltip.ts
    │   │   └── tooltip-discovery.ts
    │   ├── popover/
    │   │   ├── popover.ts
    │   │   └── hover-card.ts
    │   ├── modal/
    │   │   ├── dialog.ts
    │   │   ├── alert-dialog.ts
    │   │   ├── drawer.ts
    │   │   └── lightbox.ts
    │   └── notifications/
    │       ├── toast.ts
    │       └── snackbar.ts
    ├── types.ts
    └── index.ts
```

The current core follows these service boundaries: shared runtime services live
in `core/`, and public primitives are grouped by behavior. CSS files remain at
the source root to preserve existing package subpath exports. Keep menu
variants together where they share rendering and keyboard behavior; split
shared modules further only when their responsibilities grow.

### Core and lifecycle

The shared engine is responsible for:

- Overlay lifecycle and open/close state.
- Overlay registration and coordination.
- Stacking order and z-index management.
- Dismissal handling.
- Portal management.

### Positioning

The positioning engine handles anchored overlay placement:

- Reference-element and pointer tracking.
- Placement and alignment.
- Viewport collision detection.
- Flip and shift strategies.
- Dynamic repositioning when the reference or viewport changes.

### Appearance

The shared appearance system preserves current styling capabilities and makes
them available to every primitive through common tokens and themes:

- Theme and color-scheme selection.
- Surface, text, and accent colors.
- Borders and corner radii.
- Sizes, spacing, and elevation.
- Primitive-specific presentation presets built on shared defaults.

Primitives should keep their own visual identity where needed, while reusing
the same validated options and design tokens. Existing menu and tooltip
appearance options should remain supported during the evolution.

### Layout and composition

Layout helpers arrange content inside overlays; they are not overlay
primitives and do not own content state or lifecycle:

- `Row` uses a horizontal flex layout by default, suitable for a title beside
  actions.
- An optional `columns` setting on `Row` switches its content to a CSS grid
  for layouts such as a form beside a preview.
- `Block` groups content vertically.
- Responsive column stacking is handled with CSS, not runtime measurement.

Dialog headers, bodies, and footers can compose these helpers while still
allowing arbitrary application content. Keep the API small and CSS-driven.
Coordinate the meaning of `columns` with the `Columns` layout component planned
for `@octolo/js-dynamic-form`, but do not make the overlay runtime depend on
the form library.

### Interactions

Interaction behaviors should be independently composable. A shared move
capability could let an opted-in overlay be repositioned by dragging, with
constraints such as the viewport or a containing element. It should not be
enabled indiscriminately: for example, a tooltip normally stays attached to its
reference, while a dialog or popover may offer a movable mode. Pointer
interactions should also have accessible keyboard alternatives where
appropriate.

### Focus management

Focus capabilities provide accessibility and keyboard behavior:

- Focus trapping for modal overlays.
- Focus restoration after dismissal.
- Initial focus management.
- Keyboard navigation.
- Background interaction management for modal overlays.

### Primitives

Each primitive composes shared capabilities while preserving its own
interaction model. For example, a tooltip needs positioning and dismissal but
does not move focus; a dialog may need a portal, focus trap, scroll lock, and
background interaction management.

## Shared capabilities

Each primitive uses only the capabilities it needs. This matrix is a
high-level target; exact behavior may vary by configuration and accessibility
requirements.

| Capability | Tooltip | Popover | ContextMenu | Dialog | Drawer |
| --- | --- | --- | --- | --- | --- |
| Portal | Yes | Yes | Yes | Yes | Yes |
| Positioning | Anchor | Anchor | Pointer | Center | Edge |
| Shared appearance | Yes | Yes | Yes | Yes | Yes |
| Move / drag | — | Optional | Optional | Optional | Optional |
| Escape dismissal | Yes | Yes | Yes | Yes | Yes |
| Outside dismissal | Yes | Yes | Yes | Optional | Optional |
| Focus trap | — | Optional | — | Yes | Yes |
| Scroll lock | — | — | — | Yes | Yes |
| Focus restoration | — | Optional | Yes | Yes | Yes |

## Design principles

### 1. Shared engine, specialized primitives

All overlays share common infrastructure, but each primitive maintains its own
interaction model and behavior.

### 2. Composition over configuration

Avoid a monolithic overlay component with dozens of conditional properties.
Each primitive should expose a clear API and compose the capabilities it
needs.

### 3. Accessibility first

Keyboard navigation, focus management, ARIA attributes, and dismissal behavior
are fundamental parts of the system, not optional afterthoughts.

### 4. Framework independence

Keep the core independent of any UI framework whenever possible. Build
framework-specific integrations separately on top of the shared core.

### 5. Minimal public API

Expose meaningful overlay primitives rather than every UI component that
happens to use an overlay. Higher-level components such as `DatePicker`,
`ColorPicker`, `Select`, and `Combobox` should consume primitives such as
`Popover` rather than becoming part of the overlay core.

## Goals

- Provide a reusable foundation for overlay-based interfaces.
- Eliminate duplicated positioning and dismissal logic.
- Offer consistent interaction behavior.
- Preserve and share existing appearance options across all primitives.
- Make complex layered interfaces easier to build.
- Keep the core lightweight and extensible.
- Preserve existing `js-contextmenu` APIs as capabilities are migrated.

## Migration plan from the current repository

The migration should follow the existing package boundaries first. The current
repository already separates the framework-independent core from framework
adapters and the visual builder; keep those boundaries instead of moving
everything into a new package at once.

| Current location | Responsibility to preserve | Migration direction |
| --- | --- | --- |
| `packages/core/src/primitives/menu/` | Menu rendering, dropdown facade, and discovery | Keep menu variants together; share rendering and delegated discovery. |
| `packages/core/src/primitives/tooltip/` | Tooltip behavior and discovery | Keep discovery delegated and reuse shared positioning and appearance. |
| `packages/core/src/primitives/popover/` | Popover and HoverCard | Reuse anchored positioning and dismissal behavior. |
| `packages/core/src/primitives/modal/` | Dialog, AlertDialog, Drawer, and Lightbox | Compose modal lifecycle and keep modal-specific coordination local. |
| `packages/core/src/primitives/notifications/` | Toast and Snackbar | Share notification lifecycle while keeping Snackbar as a preset. |
| `packages/core/src/core/` | Appearance, DOM, overlay, and positioning services | Keep these framework-independent and avoid a catch-all service. |
| `packages/core/src/interactions/` | Optional reusable interactions | Keep opt-in behavior, such as movement, independent of primitives. |
| `packages/core/src/types.ts` and `index.ts` | Public contracts and package entry point | Preserve the public API through the root entry point. |
| `packages/core/src/themes/` and root CSS files | CSS themes and public stylesheets | Preserve existing CSS subpath exports. |
| `packages/react`, `vue`, `web-component` | Framework integrations | Keep as thin adapters over the core; do not reimplement overlay behavior. |
| `packages/builder` and `@octolo/js-dynamic-form` | Demo tooling and form layouts | Keep the builder separate from runtime code; align `Row`'s optional columns behavior with dynamic form's planned `Columns` component without coupling the overlay runtime to it. |

### Phases and acceptance gates

Progress: shared appearance types are exported with their legacy aliases.
Initial layout composition is also in place: the core provides `createRow` and
`createBlock`, and `@octolo/js-dynamic-form` provides a responsive `columns`
node. Lifecycle coordination now uses a lazy per-document Escape stack shared
by active menus, tooltips, and popovers. A performance checkpoint has now been
recorded after these initial migrations; it is not a retroactive pre-migration
measurement. Existing appearance and positioning modules are reused by the
current primitives. The opt-in movement interaction, non-modal Popover, and
DropdownMenu facade are implemented. Escape and outside-pointer dismissal are
coordinated by the per-document overlay manager; it installs listeners only
while overlays that need them are active. The first modal primitive,
`createDialog`, adds focus trapping, a per-document inert background and scroll
lock, and preserves the existing overlay stack for Escape dismissal.
`createAlertDialog` reuses that modal lifecycle for a standard confirm/cancel
prompt. `createDrawer` reuses it for a viewport-edge panel with optional
left/right/bottom placement and reduced-motion-aware entrance animation.
`createToast` adds transient, accessible notifications with per-document
position regions and no listeners or DOM until a toast is requested.
`createSnackbar` reuses that lifecycle with a bottom-center preset and an
optional synchronous action. `createLightbox` composes Dialog for immersive
media presentation, with a built-in close control and reduced-motion-aware
entrance. `createHoverCard` reuses Popover positioning and dismissal, with
delayed pointer opening and immediate focus opening that preserves trigger
focus.

#### Baseline checkpoint

At the pre-movement checkpoint, the public core entry point exposed these
runtime values:
`createContextMenu`, `createContextMenuDiscovery`, `createTooltip`,
`createTooltipDiscovery`, `createRow`, `createBlock`, `DEFAULT_CLASS_NAMES`,
`escapeText`, `iconPreview`, `mergeClassNames`, `resolveAction`, and
`resolveIcon`. Its public types are exported from
[`packages/core/src/index.ts`](../packages/core/src/index.ts); compatibility
names `MenuTheme`, `MenuSize`, and `ColorScheme` remain available alongside
the generic overlay appearance types.

At this pre-movement checkpoint, the test inventory was 42 Node unit tests and
49 configured Playwright browser tests. Use `npm test` and
`npm run test:browser` to run them.

The pre-movement bundle sizes below are from a production build and exclude
source maps. Gzip sizes use the system `gzip` command.

| Artifact | Raw bytes | Gzip bytes |
| --- | ---: | ---: |
| Core browser bundle (`packages/core/browser/js-contextmenu.js`) | 42,714 | 12,760 |
| Core ESM bundle (`packages/core/dist/index.js`) | 42,243 | 12,557 |
| Core base stylesheet (`packages/core/src/base.css`) | 13,814 | 2,746 |

Tooltip discovery was measured with the bundled core, `base.css`, Chromium
159.0.8154.6, Node 22.17.0, and a 1280 × 800 viewport. The benchmark grid uses
320, 1,000, or 5,000 marked buttons. Setup is the average duration of 1,000
create/destroy cycles; activation is the median time from a synthetic
`pointerover` to a visible tooltip across 30 runs. Activation includes the
zero-delay timer and positioning work, but not paint.

| Marked targets | Setup average | Activation median | Active tooltip nodes |
| ---: | ---: | ---: | ---: |
| 320 | 0.0038 ms | 4.70 ms | 1 |
| 1,000 | 0.0020 ms | 4.70 ms | 1 |
| 5,000 | 0.0024 ms | 4.70 ms | 1 |

Reproduce the timing measurement with `npm run benchmark:tooltip-discovery`.
Run `npm run build` first after changing core source so the benchmark uses the
latest browser bundle. These local measurements are comparison points, not
performance guarantees or CI thresholds.

#### Movement phase comparison

The optional movement API adds no CSS. Its bundle-size change is:

| Artifact | Before raw / gzip | After raw / gzip | Gzip change |
| --- | ---: | ---: | ---: |
| Core browser bundle | 42,714 / 12,760 B | 46,714 / 14,029 B | +1,269 B |
| Core ESM bundle | 42,243 / 12,557 B | 46,242 / 13,834 B | +1,277 B |
| Core base stylesheet | 13,814 / 2,746 B | 13,814 / 2,746 B | 0 B |

Phase 6 adds the public `createMoveInteraction` helper and its
`MoveOptions`/`MoveInteraction` types. After movement, the benchmark still
produced one shared tooltip at each grid size, with a 4.70 ms activation
median:

| Marked targets | Setup average | Activation median | Active tooltip nodes |
| ---: | ---: | ---: | ---: |
| 320 | 0.0023 ms | 4.70 ms | 1 |
| 1,000 | 0.0023 ms | 4.70 ms | 1 |
| 5,000 | 0.0022 ms | 4.70 ms | 1 |

The movement checkpoint passes all 42 Node unit tests and all 51 configured
Playwright browser tests.

#### Popover phase comparison

Phase 7 adds `createPopover(trigger, content, options)` to the core API. It
reuses `positionElement`, overlay appearance, and per-document Escape
coordination. The trigger controls a non-modal dialog mounted under
`document.body`; its content is restored to its original DOM position on
destroy. Escape and outside-pointer dismissal are active only while open, and
the dialog receives focus on open without trapping it.

| Artifact | Before raw / gzip | After raw / gzip | Gzip change |
| --- | ---: | ---: | ---: |
| Core browser bundle | 46,714 / 14,029 B | 50,333 / 14,944 B | +915 B |
| Core ESM bundle | 46,242 / 13,834 B | 49,860 / 14,738 B | +904 B |
| Core base stylesheet | 13,814 / 2,746 B | 14,049 / 2,769 B | +23 B |

After adding Popover, tooltip discovery still creates one active tooltip at
each grid size. Activation medians remain between 4.7 and 4.8 ms:

| Marked targets | Setup average | Activation median | Active tooltip nodes |
| ---: | ---: | ---: | ---: |
| 320 | 0.0029 ms | 4.70 ms | 1 |
| 1,000 | 0.0018 ms | 4.70 ms | 1 |
| 5,000 | 0.0020 ms | 4.80 ms | 1 |

The Popover phase passes all 42 Node unit tests and all 56 configured
Playwright browser tests.

#### DropdownMenu and shared outside-dismissal comparison

Phase 7 now includes `createDropdownMenu`, a trigger-bound facade over
`createContextMenu`. It shares rendering, submenu support, and keyboard
navigation, while maintaining trigger ARIA state and closing on Escape, Tab,
selection, or outside pointerdown. The Popover and DropdownMenu both use the
same lazy per-document outside-dismissal listener; existing context menus
retain their prior default behavior.

| Artifact | Before DropdownMenu raw / gzip | After raw / gzip | Gzip change |
| --- | ---: | ---: | ---: |
| Core browser bundle | 50,333 / 14,944 B | 53,060 / 15,690 B | +746 B |
| Core ESM bundle | 49,860 / 14,738 B | 52,586 / 15,491 B | +753 B |
| Core base stylesheet | 14,049 / 2,769 B | 14,049 / 2,769 B | 0 B |

Tooltip discovery remains delegated and keeps one active tooltip at each
grid size. Activation medians are 4.6–4.7 ms:

| Marked targets | Setup average | Activation median | Active tooltip nodes |
| ---: | ---: | ---: | ---: |
| 320 | 0.0024 ms | 4.70 ms | 1 |
| 1,000 | 0.0023 ms | 4.60 ms | 1 |
| 5,000 | 0.0026 ms | 4.70 ms | 1 |

The DropdownMenu phase passes all 42 Node unit tests and all 61 configured
Playwright browser tests.

#### First modal primitive: Dialog

`createDialog(content, options)` moves existing content into a centered modal
surface. It traps Tab navigation, focuses the first suitable element (or the
dialog itself when empty), makes other body children inert, and locks both
document and body scrolling. Modal locks are reference-counted per document,
so nested dialogs restore focus and page state in stack order. Escape uses the
shared overlay manager; backdrop dismissal is opt-in. Menus opened inside a
dialog can use `mount: dialog.element` to stay within its focus boundary and
above the backdrop.

| Artifact | Before Dialog raw / gzip | After raw / gzip | Gzip change |
| --- | ---: | ---: | ---: |
| Core browser bundle | 53,060 / 15,690 B | 57,465 / 16,916 B | +1,226 B |
| Core ESM bundle | 52,586 / 15,491 B | 56,990 / 16,710 B | +1,219 B |
| Core base stylesheet | 14,049 / 2,769 B | 14,633 / 2,883 B | +114 B |

Tooltip discovery remains delegated and maintains one active tooltip at each
grid size. Repeated activation medians range from 5.1 to 5.3 ms; this is
0.4–0.6 ms above the previous checkpoint and is recorded for continued
comparison:

| Marked targets | Setup average | Activation median | Active tooltip nodes |
| ---: | ---: | ---: | ---: |
| 320 | 0.0020 ms | 5.10 ms | 1 |
| 1,000 | 0.0023 ms | 5.20 ms | 1 |
| 5,000 | 0.0032 ms | 5.20 ms | 1 |

The Dialog phase passes all 42 Node unit tests and all 67 configured
Playwright browser tests.

#### AlertDialog phase comparison

`createAlertDialog(trigger, options)` builds a localized confirmation prompt
with a plain-text description and cancel/confirm buttons. It reuses Dialog's
focus trap, background inerting, scroll lock, and Escape stack. The cancel
button receives initial focus; backdrop dismissal stays disabled. Trigger
ARIA state is synchronized across button, Escape, and programmatic dismissal.

| Artifact | Before AlertDialog raw / gzip | After raw / gzip | Gzip change |
| --- | ---: | ---: | ---: |
| Core browser bundle | 57,465 / 16,916 B | 60,257 / 17,574 B | +658 B |
| Core ESM bundle | 56,990 / 16,710 B | 59,781 / 17,371 B | +661 B |
| Core base stylesheet | 14,633 / 2,883 B | 15,402 / 3,007 B | +124 B |

A follow-up tooltip benchmark measured 4.7–4.8 ms activation, matching the
pre-Dialog checkpoint; the earlier 5.1–5.3 ms result did not reproduce. One
shared tooltip remained active at every grid size:

| Marked targets | Setup average | Activation median | Active tooltip nodes |
| ---: | ---: | ---: | ---: |
| 320 | 0.0021 ms | 4.80 ms | 1 |
| 1,000 | 0.0024 ms | 4.70 ms | 1 |
| 5,000 | 0.0025 ms | 4.70 ms | 1 |

The AlertDialog phase passes all 42 Node unit tests and all 71 configured
Playwright browser tests.

#### Drawer phase comparison

`createDrawer(content, options)` reuses Dialog's focus trap, inert background,
scroll lock, Escape handling, and focus restoration. Its panel is aligned to
the left, right (default), or bottom viewport edge. Backdrop dismissal remains
off by default, matching Dialog; the entrance animation respects reduced-motion
preferences.

| Artifact | Before Drawer raw / gzip | After raw / gzip | Gzip change |
| --- | ---: | ---: | ---: |
| Core browser bundle | 60,257 / 17,574 B | 60,682 / 17,695 B | +121 B |
| Core ESM bundle | 59,781 / 17,371 B | 60,204 / 17,484 B | +113 B |
| Core base stylesheet | 15,402 / 3,007 B | 16,605 / 3,221 B | +214 B |

Tooltip discovery remains delegated after Drawer was added. The benchmark
still creates exactly one active tooltip at each grid size, with a 4.7 ms
activation median:

| Marked targets | Setup average | Activation median | Active tooltip nodes |
| ---: | ---: | ---: | ---: |
| 320 | 0.0030 ms | 4.70 ms | 1 |
| 1,000 | 0.0022 ms | 4.70 ms | 1 |
| 5,000 | 0.0029 ms | 4.70 ms | 1 |

The Drawer phase passes all 42 Node unit tests and all 77 configured
Playwright browser tests.

#### Toast phase comparison

`createToast(message, options)` creates a non-blocking status notification.
Alerts use assertive announcements and persist by default; status messages
dismiss after five seconds. Hover and focus pause an active timeout, and all
toasts in the same document and position share a region that is removed when
empty. Notifications use text content, not HTML.

| Artifact | Before Toast raw / gzip | After raw / gzip | Gzip change |
| --- | ---: | ---: | ---: |
| Core browser bundle | 60,682 / 17,695 B | 63,964 / 18,582 B | +887 B |
| Core ESM bundle | 60,204 / 17,484 B | 63,485 / 18,372 B | +888 B |
| Core base stylesheet | 16,605 / 3,221 B | 18,751 / 3,508 B | +287 B |

Tooltip discovery remains delegated after Toast was added, with one active
tooltip at each target count. A repeated benchmark measured 4.7–4.8 ms
activation; an initial 4.9 ms result at 5,000 targets did not reproduce:

| Marked targets | Setup average | Activation median | Active tooltip nodes |
| ---: | ---: | ---: | ---: |
| 320 | 0.0021 ms | 4.70 ms | 1 |
| 1,000 | 0.0024 ms | 4.70 ms | 1 |
| 5,000 | 0.0019 ms | 4.80 ms | 1 |

The Toast phase passes all 42 Node unit tests and all 83 configured
Playwright browser tests.

#### Snackbar phase comparison

`createSnackbar(message, options)` reuses Toast's appearance, live-region,
timeout, and cleanup behavior, defaulting to the bottom-center position and
status announcements. Its optional action button closes the snackbar only
after its synchronous callback returns normally.

| Artifact | Before Snackbar raw / gzip | After raw / gzip | Gzip change |
| --- | ---: | ---: | ---: |
| Core browser bundle | 63,964 / 18,582 B | 64,601 / 18,771 B | +189 B |
| Core ESM bundle | 63,485 / 18,372 B | 64,121 / 18,557 B | +185 B |
| Core base stylesheet | 18,751 / 3,508 B | 19,355 / 3,560 B | +52 B |

Tooltip discovery remains delegated after Snackbar; the benchmark measured a
4.7 ms activation median and one active tooltip at each target count:

| Marked targets | Setup average | Activation median | Active tooltip nodes |
| ---: | ---: | ---: | ---: |
| 320 | 0.0022 ms | 4.70 ms | 1 |
| 1,000 | 0.0025 ms | 4.70 ms | 1 |
| 5,000 | 0.0020 ms | 4.70 ms | 1 |

The Snackbar phase passes all 42 Node unit tests and all 87 configured
Playwright browser tests.

#### Lightbox phase comparison

`createLightbox(content, options)` reuses Dialog's modal lifecycle for media
presentation. It provides a close button, Escape dismissal, and backdrop
dismissal by default. Images, videos, and iframes are constrained to the
viewport; the entrance animation respects reduced-motion preferences.

| Artifact | Before Lightbox raw / gzip | After raw / gzip | Gzip change |
| --- | ---: | ---: | ---: |
| Core browser bundle | 64,601 / 18,771 B | 65,354 / 18,953 B | +182 B |
| Core ESM bundle | 64,121 / 18,557 B | 64,874 / 18,733 B | +176 B |
| Core base stylesheet | 19,355 / 3,560 B | 21,081 / 3,849 B | +289 B |

Tooltip discovery remains delegated after Lightbox, with one active tooltip
at each target count and a 4.7–4.8 ms activation median:

| Marked targets | Setup average | Activation median | Active tooltip nodes |
| ---: | ---: | ---: | ---: |
| 320 | 0.0024 ms | 4.70 ms | 1 |
| 1,000 | 0.0020 ms | 4.70 ms | 1 |
| 5,000 | 0.0028 ms | 4.80 ms | 1 |

The Lightbox phase passes all 42 Node unit tests and all 92 configured
Playwright browser tests.

#### HoverCard phase comparison

`createHoverCard(trigger, content, options)` reuses Popover's shared anchored
dialog, positioning, Escape, and outside-dismissal behavior. Pointer opening
is delayed by 300 ms by default; focus opens immediately without moving focus
from the trigger. A 150 ms close delay allows pointer movement between trigger
and card. Destroying the card cancels pending timers and restores the content.

| Artifact | Before HoverCard raw / gzip | After raw / gzip | Gzip change |
| --- | ---: | ---: | ---: |
| Core browser bundle | 65,354 / 18,953 B | 67,411 / 19,405 B | +452 B |
| Core ESM bundle | 64,874 / 18,733 B | 66,930 / 19,177 B | +444 B |
| Core base stylesheet | 21,081 / 3,849 B | 21,081 / 3,849 B | 0 B |

Tooltip discovery remains delegated after HoverCard, with one active tooltip
at each target count and a 4.7–4.8 ms activation median:

| Marked targets | Setup average | Activation median | Active tooltip nodes |
| ---: | ---: | ---: | ---: |
| 320 | 0.0023 ms | 4.70 ms | 1 |
| 1,000 | 0.0017 ms | 4.80 ms | 1 |
| 5,000 | 0.0014 ms | 4.80 ms | 1 |

The HoverCard phase passes all 42 Node unit tests and all 99 configured
Playwright browser tests.

1. **Establish a baseline.** The pre-movement public API, test inventory,
   bundle sizes, and large-grid tooltip-discovery timings are recorded above.
   Re-run the measurements before changing discovery, placement, or dismissal
   paths; add focused tests before refactoring those behaviors.
2. **Stabilize shared contracts.** Preserve `createContextMenu`,
   `createTooltip`, both discovery APIs, their CSS imports, and the React, Vue,
   and Web Component integrations. Introduce generic appearance types for
   theme, size, color scheme, and radius while keeping `MenuTheme`,
   `MenuSize`, and `ColorScheme` as aliases. New capabilities should be
   additive; old entry points remain compatibility facades if internals move.
3. **Consolidate existing shared behavior.** Treat `positioning.ts`,
   `appearance.ts`, and the current shared resolver as the canonical
   implementations. Connect or extract code only where it removes real
   duplication. Do not introduce a general plugin system or a large
   configuration object just to make primitives look uniform.
4. **Add shared layout composition.** Define `Row` and `Block` for overlay
   content, with `Row` using flex by default and an optional `columns` grid
   mode. Coordinate the columns behavior with `Columns` in
   `@octolo/js-dynamic-form`; keep both libraries independently usable.
5. **Add lifecycle coordination only when needed.** The internal
   `overlay-manager.ts` registers active menus, tooltips, and popovers in
   opening order, dismisses only the topmost overlay on Escape or the
   topmost outside-dismissible overlay on pointerdown, and removes each
   document listener when no active overlay needs it. Keep the existing
   `overlay.ts` resolver focused.
6. **Add movement as an optional capability.** `createMoveInteraction` now
   provides bounded pointer dragging and keyboard movement, and restores
   installed listeners, styles, and accessibility attributes on destroy. It
   remains opt-in; menus and tooltips do not enable it by default.
7. **Expand primitives incrementally.** The non-modal `createPopover` uses
   existing positioning, appearance, and lifecycle systems. The
   `createDropdownMenu` facade and built-in Submenu reuse context-menu
   rendering and keyboard behavior. The first modal `createDialog` now adds
   focus trapping, inert background management, and document scroll locking;
   `createAlertDialog` reuses it for confirm/cancel actions. Add other modal
   and notification primitives as separate, tested increments. The `Drawer`
   facade now reuses the Dialog lifecycle for edge-aligned panels. The
   `createToast` primitive provides accessible, non-blocking notifications;
   `createSnackbar` reuses it with an optional action and a presentation preset.
   The `createLightbox` primitive reuses Dialog for accessible, viewport-sized
   media presentation. `createHoverCard` reuses Popover for delayed pointer
   previews while retaining keyboard focus on the trigger.
8. **Restructure only after responsibilities settle.** Move a module into a
   subdirectory when it has multiple cohesive implementation files or a clear
   internal boundary. Preserve public exports during file moves. Decide later
   whether a new `@octolo/js-overlay` package is justified; avoid shipping two
   copies of the runtime.

### Performance invariants

- Shared discovery remains delegated: one listener set per discovery root,
  not one listener or overlay instance per target.
- Create overlay DOM and active lifecycle state only when an overlay is used;
  clean them up on close, detach, or destroy.
- Keep at most one Escape listener per document, and only while an overlay
  registered with the shared manager is active.
- Add movement listeners and geometry reads only when
  `createMoveInteraction` is explicitly used; attach document pointer
  listeners only during an active drag.
- Do not add polling or a `MutationObserver` for ordinary target discovery.
- Avoid repeated layout reads and writes while positioning; measure only when
  opening or when an active overlay needs repositioning.
- Implement `Row` and `Block` with CSS flex/grid. Responsive layout should not
  require JavaScript measurements or resize listeners.
- Keep CSS opt-in and tree-shakeable where possible; do not inject global
  styles as a side effect of importing the core.
- Compare bundle size and the large-grid example against the baseline at each
  phase. Investigate regressions rather than imposing arbitrary size targets
  before measurements exist.

Each phase should land independently with the existing test suite passing.
Do not combine a package rename, source-tree move, API redesign, and new
primitive in one migration step.

## License

MIT
