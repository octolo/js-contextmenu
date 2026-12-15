function delayedFiles() {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve([
        { label: "Report.pdf", icon: "📄" },
        { label: "Notes.txt", icon: "📄" }
      ]);
    }, 400);
  });
}

function withLoadedSubmenu(items, label) {
  return items.map((item) =>
    item.label === label ? { ...item, subMenu: delayedFiles } : item
  );
}

function createSectionControls(menu) {
  const control = document.createElement("div");
  control.className = "demo-custom-menu-controls";

  const nameLabel = document.createElement("label");
  nameLabel.append("Name ");
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.placeholder = "Enter a name";
  nameLabel.append(nameInput);

  const checkLabel = document.createElement("label");
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkLabel.append(checkbox, " Enable notifications");

  const selectLabel = document.createElement("label");
  selectLabel.append("Category ");
  const select = document.createElement("select");
  for (const category of ["Personal", "Work"]) {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    select.append(option);
  }
  selectLabel.append(select);

  const applyButton = document.createElement("button");
  applyButton.type = "button";
  applyButton.textContent = "Apply";
  const log = document.createElement("span");
  log.setAttribute("aria-live", "polite");
  const apply = () => {
    log.textContent =
      `Applied: ${nameInput.value}, ${select.value}, notifications ${checkbox.checked ? "on" : "off"}`;
    menu.close();
  };
  applyButton.addEventListener("click", apply);
  control.append(nameLabel, checkLabel, selectLabel, applyButton, log);
  return {
    type: "custom",
    render(container) {
      container.append(control);
      return () => applyButton.removeEventListener("click", apply);
    }
  };
}

function createMenuBehavior(config) {
  if (config.behavior === "lazy") {
    return {
      transformPreviewItems: (items) => withLoadedSubmenu(items, "Recent")
    };
  }
  if (config.behavior === "complete") {
    return {
      transformPreviewItems(items) {
        return [
          ...withLoadedSubmenu(items, "Recent files"),
          { type: "separator" },
          { type: "heading", label: "Custom content" },
          {
            type: "custom",
            render(container) {
              const note = document.createElement("div");
              note.textContent =
                "Preview-only HTML. It is not part of the menu JSON.";
              container.append(note);
            }
          }
        ];
      }
    };
  }
  if (config.behavior === "sections") {
    return {
      closeOnMouseLeave: false,
      transformPreviewItems: (items, menu) => [
        ...items,
        { type: "separator" },
        { type: "heading", label: "Custom HTML controls" },
        createSectionControls(menu)
      ]
    };
  }
  return {};
}

globalThis.JSContextMenuPresetRenderers = { createMenuBehavior };
