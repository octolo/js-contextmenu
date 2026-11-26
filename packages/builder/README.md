# js-contextmenu-builder

Visual builder for editing a JSON menu with a live preview, modeled after
`js-dynamic-form-builder`: nested tree, theme controls (Default / Line),
light / dark mode and Small / Normal / Large sizes.
The "Add separator" button inserts a `{ type: "separator" }` item at the root
or in a submenu. The form also supports checkboxes, radio groups, initial
states and displayed shortcuts.
Shortcuts are hidden by default in the preview; pass `showShortcuts: true`
to display them. The `complete.html` preset brings these options together with
keyboard navigation and a long submenu. The `long.html` preset tests scrolling
in a long root menu.

```js
import { createContextMenuBuilder } from "js-contextmenu-builder";
import "js-contextmenu/base.css";
import "js-contextmenu/themes/default.css";
import "js-contextmenu-builder/style.css";

const builder = createContextMenuBuilder(document.querySelector("#app"), [
  { label: "Copy", icon: "content_copy" }
], {
  themes: [
    { value: "default", label: "Default" },
    { value: "line", label: "Line" }
  ],
  theme: "default",
  onThemeChange: (theme) => {
    document.querySelector("#menu-theme").href = `…/themes/${theme}.css`;
  }
});
```

Preset pages: `presets/index.html`.
