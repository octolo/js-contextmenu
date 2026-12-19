import {
  initializePresetPage,
  showInitializationError,
  validatePresets
} from "./page.js";

try {
  if (!globalThis.JSContextMenuDemo) {
    throw new TypeError(
      "Missing demo shell bundle. Run `npm run build` before opening index.html via file://."
    );
  }
  const presets = validatePresets(globalThis.JSContextMenuPresetCatalog);
  initializePresetPage(
    globalThis.JSContextMenuDemo.initializeDemoShell(),
    presets
  );
} catch (error) {
  showInitializationError(error);
}
