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

## Tooltip discovery

Install `createTooltipPlugin` once on the app to register the native
`v-jscm-tooltip` directive. The directive writes the shared core's
`data-jscm-tooltip` attributes; the core keeps one delegated discovery manager
for the app and cleans up targets when Vue unmounts them:

```js
import { createApp } from "vue";
import { createTooltipPlugin } from "@octolo/js-contextmenu-vue";
import App from "./App.vue";

createApp(App)
  .use(createTooltipPlugin({
    getActions: (target) => target.hasAttribute("data-actions")
      ? [{ name: "edit", label: "Edit", icon: "✎" }]
      : []
  }))
  .mount("#app");
```

```vue
<button v-jscm-tooltip="'A shared hint'">Help</button>
<button
  v-jscm-tooltip="{
    text: 'An independent hint',
    mode: 'instance',
    position: ['top', 'bottom-left']
  }"
  data-actions
>
  Details
</button>
```

The directive accepts a text string or an object with `text`, optional
`mode` (`"shared"` or `"instance"`) and optional ordered `position` values.
Tooltip action events bubble from the target as `jscm:tooltip-action`.

## Context menu discovery

Install `createContextMenuPlugin` to register the native `v-jscm-menu`
directive. Configure menu values through the core registry or `getMenu`; the
directive adds the key and optional mode and placement attributes, while one
delegated core manager handles the app's targets:

```js
import { createApp } from "vue";
import { createContextMenuPlugin } from "@octolo/js-contextmenu-vue";
import App from "./App.vue";

createApp(App)
  .use(createContextMenuPlugin({
    menus: {
      files: {
        items: [{ label: "Select file" }],
        data: { source: "file-list" }
      }
    }
  }))
  .mount("#app");
```

```vue
<button v-jscm-menu="'files'">Shared menu</button>
<button v-jscm-menu="{ key: 'files', mode: 'instance', position: 'top' }">
  Independent menu
</button>
```

Actionless items emit a bubbling `jscm:menu-select` event with the selected
menu, item, data and trigger in `event.detail`. Targets added by Vue are
discovered automatically, and their instance menus are cleaned up on unmount.
