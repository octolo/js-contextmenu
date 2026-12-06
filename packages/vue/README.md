# @octolo/js-contextmenu-vue

Vue integration for `@octolo/js-contextmenu`, providing the `useContextMenu`
composable, a `ContextMenuTrigger` component and the legacy `contextMenuMixin`.

The mixin's `CtxMenuOpen(event, payload)` opens directly from the supplied event
and uses `payload.menu` and `payload.menu_data`. The legacy
`listeners_open` and `listeners_close` payload fields remain accepted for
source compatibility but are ignored. Use `ContextMenuTrigger` with
`openEvents`, or bind events with the core `menu.attach()` API, to configure
event-based opening.

For new Vue code, prefer `ContextMenuTrigger` or `useContextMenu`.
