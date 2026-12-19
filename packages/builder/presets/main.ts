import * as JSOverlay from "../../core/src/index.ts";
import * as JSOverlayBuilder from "../src/index.ts";
import { initializeDemoShell } from "./demo-shell.ts";
import * as JSOverlayReactPreview from "./framework-preview-react.tsx";
import * as JSOverlayVuePreview from "./framework-preview-vue.ts";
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
  JSOverlay,
  JSOverlayBuilder,
  JSOverlayDemo: { initializeDemoShell },
  JSOverlayReactPreview,
  JSOverlayVuePreview
});

await import("./presets-data.js");
await import("./preset-renderers.js");
await import("./component-capabilities.js");
await import("./component-tree.js");

try {
  const presets = validatePresets(
    (globalThis as { JSOverlayPresetCatalog?: unknown }).JSOverlayPresetCatalog
  );
  initializePresetPage(initializeDemoShell(), presets);
} catch (error) {
  showInitializationError(error);
}
