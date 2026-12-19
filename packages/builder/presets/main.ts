import * as JSContextMenu from "../../core/src/index.ts";
import * as JSContextMenuBuilder from "../src/index.ts";
import { initializeDemoShell } from "./demo-shell.ts";
import * as JSContextMenuReactPreview from "./framework-preview-react.tsx";
import * as JSContextMenuVuePreview from "./framework-preview-vue.ts";
import {
  initializePresetPage,
  showInitializationError,
  validatePresets
} from "./page.js";

import "../../core/src/style.css";
import "../../core/src/themes/default.css";
import "../../core/src/themes/glass.css";
import "../src/style.css";
import "./demo-shell.css";
import "@octolo/js-dynamic-form/style.css";

// Classic helpers (component-tree / preset-renderers) still read globals.
// Dev registers compiled-package previews from source; static loads IIFE bundles.
Object.assign(globalThis, {
  JSContextMenu,
  JSContextMenuBuilder,
  JSContextMenuDemo: { initializeDemoShell },
  JSContextMenuReactPreview,
  JSContextMenuVuePreview
});

await import("./presets-data.js");
await import("./preset-renderers.js");
await import("./component-capabilities.js");
await import("./component-tree.js");

try {
  const presets = validatePresets(
    (globalThis as { JSContextMenuPresetCatalog?: unknown }).JSContextMenuPresetCatalog
  );
  initializePresetPage(initializeDemoShell(), presets);
} catch (error) {
  showInitializationError(error);
}
