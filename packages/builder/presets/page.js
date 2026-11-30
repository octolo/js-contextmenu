const presetName = document.body.dataset.preset;
const presets = globalThis.JSContextMenuPresets;
const preset = presets ? Object.getOwnPropertyDescriptor(presets, presetName)?.value : undefined;
if (!preset) {
  throw new Error(`Unknown menu preset: ${presetName}`);
}

const titles = {
  file: "File",
  editor: "Editor",
  complete: "Complete",
  long: "Long menu",
  simple: "Action",
  submenu: "Submenu",
  nested: "Deep tree",
  headings: "Headings",
  separators: "Separators",
  checkbox: "Checkbox",
  radio: "Radio",
  badges: "Badges",
  shortcuts: "Shortcuts",
  disabled: "Disabled",
  "inline-actions": "Inline icon actions",
  sections: "Sections and custom content",
  styled: "Styled menu",
  icons: "Icons"
};

document.title = `${titles[presetName] || presetName} — js-contextmenu`;

const builderRoot = document.querySelector("#builder");
builderRoot.addEventListener("contextmenubuilder:colorschemechange", (event) => {
  document.documentElement.dataset.jscmColorScheme = event.detail;
});

globalThis.JSContextMenuBuilder.createContextMenuBuilder(builderRoot, preset, {
  structureTitle: titles[presetName] || presetName,
  structureTitleHref: "./index.html",
  previewHint:
    presetName === "complete"
      ? "Right-click to open. Every item kind is in this menu: headings, separators, icon actions, badges, shortcuts, checkbox, radio, a file action, a disabled action and a long submenu. Open Level 1 near the right or bottom edge: deeper menus move left, up or down to stay on screen."
      : presetName === "nested"
      ? "Right-click near the right edge, then open Level 1 through Level 5. Submenus open to the left when they would leave the screen, and move up when they would leave the bottom. Tall branch is the vertical case."
      : presetName === "long"
      ? "Right-click to open. Scroll the menu or navigate with the arrow keys, Home and End."
      : presetName === "inline-actions"
      ? "Right-click to open, then click the icons before or after Document. Use the edit button in the structure panel to configure them."
      : presetName === "sections"
      ? "Right-click or use the button to see headings and HTML controls in the same menu. Edit headings in the structure panel."
      : presetName === "icons"
      ? "Right-click here. Unicode needs no CSS; Material and Font Awesome are loaded by this page."
      : presetName === "shortcuts"
      ? "Right-click to open. Shortcuts are shown beside the labels."
      : undefined,
  showShortcuts: presetName === "complete" || presetName === "shortcuts",
  wrapLabels: presetName === "complete",
  ...(presetName === "inline-actions" || presetName === "complete" || presetName === "nested" ? { closeOnMouseLeave: false } : {}),
  ...(presetName === "complete" ? {
    transformPreviewItems(items) {
      return [
        ...items,
        { type: "separator" },
        { type: "heading", label: "Custom content" },
        {
          type: "custom",
          render(container) {
            const note = document.createElement("div");
            note.textContent = "Preview-only HTML. It is not part of the menu JSON.";
            container.append(note);
          }
        }
      ];
    }
  } : {}),
  ...(presetName === "sections" ? {
    closeOnMouseLeave: false,
    transformPreviewItems: globalThis.JSContextMenuSections.sectionPreviewItems
  } : {}),
  ...(presetName === "styled" ? {
    colorScheme: "light",
    itemStyle: {
      bold: true,
      color: "#8a3600",
      hoverBackground: "#ffe3c2",
      hoverColor: "#8a3600"
    }
  } : {})
});

if (presetName === "sections") globalThis.JSContextMenuSections.setupSectionsPreview();
