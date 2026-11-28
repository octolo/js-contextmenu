function sectionPreviewItems(items, menu) {
  return [
    ...items,
    { type: "separator" },
    { type: "heading", label: "Custom HTML controls" },
    {
      type: "custom",
      render(container) {
        const label = document.createElement("label");
        label.textContent = "Name ";
        const input = document.createElement("input");
        input.type = "text";
        input.placeholder = "Enter a name";
        label.appendChild(input);

        const checkLabel = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkLabel.append(checkbox, " Enable notifications");

        const selectLabel = document.createElement("label");
        selectLabel.textContent = "Category ";
        const select = document.createElement("select");
        for (const category of ["Personal", "Work"]) {
          const option = document.createElement("option");
          option.value = category;
          option.textContent = category;
          select.appendChild(option);
        }
        selectLabel.appendChild(select);

        const hint = document.createElement("div");
        hint.textContent = "These are ordinary HTML controls.";

        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "Apply";
        const apply = () => {
          builderRoot.querySelector("[data-log]").textContent =
            `Applied: ${input.value}, ${select.value}, notifications ${checkbox.checked ? "on" : "off"}`;
          menu.close();
        };
        button.addEventListener("click", apply);
        container.append(label, document.createElement("br"), checkLabel, document.createElement("br"), selectLabel, hint, button);
        return () => button.removeEventListener("click", apply);
      }
    }
  ];
}

function setupSectionsPreview() {
  const preview = builderRoot.querySelector("[data-preview]");
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Open menu with HTML controls";
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    const bounds = button.getBoundingClientRect();
    preview.dispatchEvent(new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: bounds.left,
      clientY: bounds.bottom
    }));
  });
  const note = document.createElement("p");
  note.append("HTML controls are added by JavaScript and are not editable or included in builder JSON. See ");
  const link = document.createElement("a");
  link.href = "./sections.js";
  link.textContent = "sections.js";
  note.append(link, ".");
  preview.append(button, note);
}

globalThis.JSContextMenuSections = { sectionPreviewItems, setupSectionsPreview };
