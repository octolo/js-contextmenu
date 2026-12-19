import {
  initializePresetPage,
  showInitializationError,
  validatePresets
} from "./page.js";

try {
  if (!globalThis.JSOverlayDemo) {
    throw new TypeError(
      "Missing demo shell bundle. Run `npm run build` before opening index.html via file://."
    );
  }
  const presets = validatePresets(globalThis.JSOverlayPresetCatalog);
  initializePresetPage(
    globalThis.JSOverlayDemo.initializeDemoShell(),
    presets
  );
} catch (error) {
  showInitializationError(error);
}
