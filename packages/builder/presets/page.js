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
  scroll: "Block",
  simple: "Action",
  dropdown: "Dropdown",
  submenu: "Submenu",
  nested: "Deep tree",
  headings: "Headings",
  separators: "Separators",
  checkbox: "Checkbox",
  radio: "Radio",
  badges: "Badges",
  shortcuts: "Shortcuts",
  disabled: "Disabled",
  danger: "Destructive",
  links: "Link",
  details: "Detail",
  lazy: "Loaded submenu",
  corridor: "Submenu corridor",
  rtl: "Right to left",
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
      ? "Right-click to open. This menu contains every kind: action, submenu, deep tree, headings, separators, checkbox, radio, badges, shortcuts, disabled, destructive, link, detail, file, inline actions, a long branch and Recent files, which loads when opened. Move diagonally into a submenu: the row underneath does not take over. Use Right to left to open submenus toward the left. Open Level 1 near a screen edge to see menus move left, up or down."
      : presetName === "nested"
      ? "Right-click near the right edge, then open Level 1 through Level 5. Submenus open to the left when they would leave the screen, and move up when they would leave the bottom. Tall branch is the vertical case."
      : presetName === "long"
      ? "Right-click to open. Scroll the menu or navigate with the arrow keys, Home and End."
      : presetName === "dropdown"
      ? "Click the button to open the menu below it, with an 8px gap. Near a screen edge it aligns right or opens above. Right-click still opens at the pointer."
      : presetName === "scroll"
      ? "Right-click to open. The block shows four rows and scrolls. New and Properties stay outside it."
      : presetName === "inline-actions"
      ? "Right-click to open, then click the icons before or after Document. Use the edit button in the structure panel to configure them."
      : presetName === "sections"
      ? "Right-click or use the button to see headings and HTML controls in the same menu. Edit headings in the structure panel."
      : presetName === "icons"
      ? "Right-click here. Unicode needs no CSS; Material and Font Awesome are loaded by this page."
      : presetName === "shortcuts"
      ? "Right-click to open. Shortcuts are shown beside the labels."
      : presetName === "danger"
      ? "Right-click to open. Delete is drawn as a destructive action."
      : presetName === "links"
      ? "Right-click to open. Documentation opens in a new tab. Project opens in this tab."
      : presetName === "details"
      ? "Right-click to open. Each row has a second line under the label."
      : presetName === "lazy"
      ? "Right-click, then open Recent. Its items appear after a short wait."
      : presetName === "corridor"
      ? "Right-click, open Share, then move diagonally into its submenu. The pointer crosses Send, and Share stays open while the pointer aims at its submenu."
      : presetName === "rtl"
      ? "The page is right to left. Right-click, then open Share: the submenu opens to the left and the arrow points that way. Uncheck Right to left to compare."
      : presetName === "checkbox"
      ? "Right-click to open. Checking an option leaves the menu open."
      : presetName === "radio"
      ? "Right-click to open. Choosing an option leaves the menu open, so another group can be changed too."
      : undefined,
  showShortcuts: presetName === "complete" || presetName === "shortcuts",
  ...(presetName === "dropdown" ? { previewDropdown: { offset: 8 }, closeOnMouseLeave: false } : {}),
  wrapLabels: presetName === "complete",
  ...(presetName === "inline-actions" || presetName === "complete" || presetName === "nested" || presetName === "lazy" || presetName === "corridor" || presetName === "rtl" ? { closeOnMouseLeave: false } : {}),
  ...(presetName === "complete" ? {
    transformPreviewItems(items) {
      const withRecent = items.map((item) => item.label === "Recent files"
        ? {
            ...item,
            subMenu: () => new Promise((resolve) => {
              setTimeout(() => resolve([
                { label: "Report.pdf", icon: "📄" },
                { label: "Notes.txt", icon: "📄" }
              ]), 400);
            })
          }
        : item);
      return [
        ...withRecent,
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
  ...(presetName === "lazy" ? {
    transformPreviewItems(items) {
      return items.map((item) => item.label === "Recent"
        ? {
            ...item,
            subMenu: () => new Promise((resolve) => {
              setTimeout(() => resolve([
                { label: "Report.pdf", icon: "📄" },
                { label: "Notes.txt", icon: "📄" }
              ]), 400);
            })
          }
        : item);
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

if (presetName === "complete" || presetName === "rtl") {
  const flags = builderRoot.querySelector(".jscmb-wrap-control");
  const label = document.createElement("label");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = presetName === "rtl";
  input.addEventListener("change", () => {
    document.documentElement.dir = input.checked ? "rtl" : "ltr";
  });
  label.append(input, document.createTextNode(" Right to left"));
  flags.append(label);
  if (input.checked) document.documentElement.dir = "rtl";
}
