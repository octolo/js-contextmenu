const presetName = document.body.dataset.preset;
const presets = globalThis.JSContextMenuPresets;
const preset = presets ? Object.getOwnPropertyDescriptor(presets, presetName)?.value : undefined;
const themes = [
  { value: "default", label: "Default" },
  { value: "line", label: "Line" }
];
const selectedTheme = new URLSearchParams(location.search).get("theme") || "default";
const themeLink = document.querySelector("#menu-theme");

if (!preset) {
  throw new Error(`Unknown menu preset: ${presetName}`);
}

function applyTheme(theme) {
  const selected = themes.some((candidate) => candidate.value === theme) ? theme : "default";
  if (themeLink) themeLink.href = `../../core/src/themes/${selected}.css`;
}

const titles = {
  file: "File",
  editor: "Editor",
  complete: "Complete",
  long: "Long menu",
  simple: "Simple",
  icons: "Icons"
};

applyTheme(selectedTheme);
document.title = `${titles[presetName] || presetName} — js-contextmenu`;

const builderRoot = document.querySelector("#builder");
builderRoot.addEventListener("contextmenubuilder:colorschemechange", (event) => {
  document.documentElement.dataset.jscmColorScheme = event.detail;
});
builderRoot.addEventListener("contextmenubuilder:themechange", (event) => {
  applyTheme(event.detail);
  const url = new URL(location.href);
  url.searchParams.set("theme", event.detail);
  history.replaceState(null, "", url);
});

globalThis.JSContextMenuBuilder.createContextMenuBuilder(builderRoot, preset, {
  structureTitle: titles[presetName] || presetName,
  structureTitleHref: "./index.html",
  previewHint:
    presetName === "complete"
      ? "Right-click to open. Use the arrow keys, Enter and Escape. “All actions” shows a scrollable submenu."
      : presetName === "long"
      ? "Right-click to open. Scroll the menu or navigate with the arrow keys, Home and End."
      : presetName === "icons"
      ? "Right-click here. Unicode needs no CSS; Material and Font Awesome are loaded by this page."
      : undefined,
  showShortcuts: presetName === "complete",
  themes,
  theme: selectedTheme,
  onThemeChange: applyTheme
});
