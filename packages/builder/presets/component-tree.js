function mountComponentPlayground(
  host, initialComponents, api, transformMenuItems = (_entry, items) => items
) {
  let components = initialComponents;
  const cursors = new Map();
  const active = new Map();
  const feedback = document.createElement("p");
  feedback.className = "demo-workspace-feedback";
  feedback.setAttribute("role", "status");
  const errorOutput = document.createElement("p");
  errorOutput.setAttribute("role", "alert");
  const triggers = document.createElement("div");
  triggers.className = "demo-workspace-triggers";
  const layouts = document.createElement("div");
  layouts.className = "demo-workspace-layouts";
  host.append(layouts, triggers, feedback, errorOutput);

  function disposeActive() {
    for (const dispose of active.values()) dispose();
    active.clear();
  }

  function createComponent(entry, trigger, clicked) {
    const options = { ...entry.options };
    switch (entry.kind) {
      case "menu":
        return createMenu(entry, trigger, options);
      case "tooltip":
        if (clicked) trigger.focus({ preventScroll: true });
        return api.createTooltip(trigger, entry.items[0], options);
      case "tooltip-discovery": {
        trigger.dataset.jscmTooltip = entry.items[0].label;
        trigger.dataset.jscmTooltipMode = entry.mode ?? "shared";
        const discovery = api.createTooltipDiscovery(host, {
          ...options, getContent: () => entry.items[0]
        });
        // Discovery exposes delegated focus activation, not an imperative open.
        if (clicked) {
          trigger.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
        }
        return {
          destroy() {
            discovery.destroy();
            delete trigger.dataset.jscmTooltip;
            delete trigger.dataset.jscmTooltipMode;
          }
        };
      }
      case "toast":
        return api.createToast(entry.items[0], options);
      case "snackbar":
        if (options.action) {
          options.action = {
            ...options.action,
            onAction: () => { feedback.textContent = `Action: ${entry.title}`; }
          };
        }
        return api.createSnackbar(entry.items[0], options);
      default:
        return createComposedComponent(entry, trigger, options);
    }
  }

  function createMenu(entry, trigger, options) {
    const menu = api.createContextMenu(options);
    menu.element.dir = entry.direction ?? "ltr";
    const detach = menu.attach(
      trigger, () => transformMenuItems(entry, entry.items, menu),
      { openEvents: ["click"], position: "anchor", offset: options.offset ?? 0 }
    );
    return {
      element: menu.element,
      close: () => menu.close(),
      destroy() { detach(); menu.destroy(); }
    };
  }

  function createComposedComponent(entry, trigger, options) {
    const content = api.createContentBlock(entry.items);
    const factories = {
      popover: () => api.createPopover(trigger, content, options),
      "hover-card": () => api.createHoverCard(trigger, content, options),
      dialog: () => api.createDialog(content, options),
      drawer: () => api.createDrawer(content, options),
      lightbox: () => api.createLightbox(content, options),
      "alert-dialog": () => api.createAlertDialog(trigger, {
        ...options, layout: content,
        onConfirm: () => { feedback.textContent = `Confirmed: ${entry.title}`; }
      })
    };
    let instance;
    try {
      const factory = factories[entry.kind];
      if (!factory) throw new TypeError(`Unknown component: ${entry.kind}`);
      instance = factory();
      if (["dialog", "drawer", "lightbox"].includes(entry.kind)) instance.open();
    } catch (error) {
      instance?.destroy();
      content.destroy();
      throw error;
    }
    return {
      element: instance.element,
      close: () => instance.close(),
      destroy() {
        instance.destroy();
        content.destroy();
      }
    };
  }

  function activate(event) {
    const trigger = event.target.closest("[data-workspace-kind]");
    if (!trigger || !triggers.contains(trigger)) return;
    const kind = trigger.dataset.workspaceKind;
    const matches = components.filter((entry) => entry.kind === kind);
    const index = (cursors.get(kind) ?? 0) % matches.length;
    const entry = matches[index];
    if (event.type === "click") cursors.set(kind, (index + 1) % matches.length);
    active.get(kind)?.();
    active.delete(kind);
    try {
      const instance = createComponent(entry, trigger, event.type === "click");
      if (instance.element) {
        instance.element.dataset.workspaceInstance = entry.id;
        instance.element.addEventListener("jscm:row-action", ({ detail }) => {
          if (detail.name === "close" || detail.action.closeOnActivate) {
            instance.close?.();
          }
        });
      }
      active.set(kind, () => instance.destroy());
      trigger.dataset.workspaceCurrent = entry.id;
      feedback.textContent = `${entry.title} (${index + 1}/${matches.length})`;
      errorOutput.textContent = "";
    } catch (error) {
      errorOutput.textContent = error instanceof Error ? error.message : String(error);
      console.error(error);
    }
  }

  function prepareHover(event) {
    const trigger = event.target.closest("[data-workspace-kind]");
    const kind = trigger?.dataset.workspaceKind;
    if (!["tooltip", "tooltip-discovery", "hover-card"].includes(kind) ||
      active.has(kind)) return;
    activate(event);
  }

  function renderLayoutsAndGroupComponents() {
    const groups = new Map();
    for (const entry of components) {
      if (entry.kind === "row" || entry.kind === "block") {
        const content = entry.kind === "row"
          ? api.createContentRow({ ...entry.items[0], ...entry.options })
          : api.createContentBlock({
            ...entry.options, type: "block", items: entry.items
          });
        content.dataset.workspaceLayout = entry.id;
        layouts.append(content);
        active.set(`layout:${entry.id}`, () => content.destroy());
        continue;
      }
      const group = groups.get(entry.kind) ?? [];
      group.push(entry);
      groups.set(entry.kind, group);
    }
    return groups;
  }

  function update(next) {
    disposeActive();
    components = next;
    layouts.replaceChildren();
    const groups = renderLayoutsAndGroupComponents();
    triggers.replaceChildren();
    for (const [kind, entries] of groups) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.workspaceKind = kind;
      button.textContent = `Show ${entries[0].componentTitle} (${entries.length})`;
      triggers.append(button);
    }
    for (const kind of cursors.keys()) {
      if (!groups.has(kind)) cursors.delete(kind);
    }
    feedback.textContent = groups.size
      ? "One trigger per type. Each click opens the next instance."
      : components.length ? "" : "Add a component or layout in Builder to begin.";
    errorOutput.textContent = "";
  }

  // Prepare native trigger listeners before the click reaches its target.
  host.addEventListener("click", activate, true);
  host.addEventListener("pointerover", prepareHover, true);
  update(components);
  return {
    update,
    destroy() {
      host.removeEventListener("click", activate, true);
      host.removeEventListener("pointerover", prepareHover, true);
      disposeActive();
      host.replaceChildren();
    }
  };
}

function workspaceTooltipOptions(config) {
  const options = { delay: config.delay ?? 0, offset: config.offset ?? 8 };
  if (config.position) {
    options.position = config.position.includes(",")
      ? config.position.split(",") : config.position;
  }
  return options;
}

function renderComponentTree({
  editor, playground, controls, demoShell, presets, catalog, expandConfig,
  writeCode, initialPreset, reset = false
}) {
  const layoutCatalog = [
    { id: "row", title: "Row", description: "Horizontal content layout." },
    { id: "block", title: "Block", description: "Vertical content layout." }
  ].map((layout) => ({ ...layout, category: "Layout" }));
  const rootCatalog = [...catalog, ...layoutCatalog];
  const rootPresets = [
    ...layoutCatalog.map((layout) => ({
      id: `layout-${layout.id}`, title: layout.title,
      description: layout.description,
      config: {
        kind: layout.id,
        items: layout.id === "row" ? [{ label: "Row", items: [] }] : [],
        options: {}
      }
    })),
    ...presets
  ];
  const storageKey = `jscm-demo-preset:${initialPreset.id}`;
  const saved = reset ? null : localStorage.getItem(storageKey);
  const entries = saved === null ? [createEntry(initialPreset)] : JSON.parse(saved);
  const kinds = new Set(rootCatalog.map(({ id }) => id));
  if (!Array.isArray(entries) || entries.some((entry) =>
    !entry || typeof entry.id !== "string" ||
    typeof entry.title !== "string" || typeof entry.componentTitle !== "string" ||
    !kinds.has(entry.kind) ||
    !Array.isArray(entry.items) || !entry.options ||
    typeof entry.options !== "object" || Array.isArray(entry.options)
  ) || new Set(entries.map(({ id }) => id)).size !== entries.length) {
    throw new TypeError("Invalid saved preset tree");
  }
  const builders = new Map();
  const api = globalThis.JSContextMenu;
  const preview = mountComponentPlayground(
    playground, [], api, (entry, items, menu) => {
      const behavior = globalThis.JSContextMenuPresetRenderers
        .createMenuBehavior({ behavior: entry.behavior });
      return behavior.transformPreviewItems
        ? behavior.transformPreviewItems(items, menu) : items;
    }
  );
  editor.innerHTML = `
    <div class="demo-workspace-toolbar">
      <div class="demo-workspace-actions">
        <button type="button" class="demo-control"
          data-add-component aria-label="Add root component or layout"
          title="Add root component or layout"
          aria-haspopup="dialog" aria-expanded="false">＋ Add root item</button>
      </div>
    </div>
    <p data-workspace-empty>Your Builder is empty. Use + to add a component or layout.</p>
    <div class="demo-workspace-components"></div>`;
  const list = editor.querySelector(".demo-workspace-components");
  const addButton = editor.querySelector("[data-add-component]");
  const toolbar = editor.querySelector(".demo-workspace-toolbar");
  const heading = editor.parentElement.querySelector(
    ":scope > .demo-workspace-panel-title"
  );
  if (!heading) throw new TypeError("Missing workspace toolbar host");
  toolbar.prepend(heading);
  toolbar.querySelector(".demo-workspace-actions").prepend(demoShell.settingsButton);
  const picker = document.createElement("div");
  picker.className = "demo-component-catalog";
  picker.innerHTML = `
    <label>Find a component, layout or preset
      <input type="search" placeholder="Row, block, menu, toast…"
        aria-label="Find a component, layout or preset" autofocus>
    </label>
    <div class="demo-component-catalog-grid"></div>
    <p data-no-results hidden>No matching components.</p>`;
  const catalogHeader = api.createContentRow({
    label: "Add component or layout",
    padding: "0.75rem 1rem",
    border: "bottom",
    inlineActions: [{
      name: "close", label: "Close component catalogue", icon: "×"
    }]
  });
  catalogHeader.classList.add("demo-component-catalog-heading");
  catalogHeader.querySelector(".jscm-label").setAttribute("role", "heading");
  catalogHeader.querySelector(".jscm-label").setAttribute("aria-level", "2");
  picker.prepend(catalogHeader);
  const search = picker.querySelector("input");
  const grid = picker.querySelector(".demo-component-catalog-grid");
  const catalogDialog = api.createDialog(picker, {
    label: "Add component or layout", closeOnBackdrop: true, closeOnEscape: true,
    onOpenChange(open) {
      addButton.setAttribute("aria-expanded", String(open));
    }
  });
  catalogDialog.element.classList.add("demo-component-picker");
  catalogDialog.element.parentElement.dataset.demoControl = "";
  addButton.addEventListener("click", () => {
    search.value = "";
    filterCatalog();
    catalogDialog.open();
  });
  catalogHeader.addEventListener("jscm:row-action", () => catalogDialog.close());
  let selectedEntry;

  function definitions() {
    const defaults = demoShell.getBuilderOptions();
    return entries.map((entry) => ({
      ...entry,
      options: {
        theme: defaults.theme, size: defaults.size, radius: defaults.radius,
        ...(["menu", "tooltip", "tooltip-discovery"].includes(entry.kind)
          ? { wrapLabels: defaults.wrapLabels } : {}),
        ...entry.options,
        itemStyle: { ...defaults.itemStyle, ...entry.options.itemStyle },
        colorScheme: defaults.colorScheme
      }
    }));
  }

  function refresh() {
    localStorage.setItem(storageKey, JSON.stringify(entries));
    const next = definitions();
    preview.update(next);
    editor.querySelector("[data-workspace-empty]").hidden = entries.length > 0;
    writeCode({
      trigger: false,
      setup: [
        `const components = ${JSON.stringify(next, null, 2)};`,
        `const playground = (${mountComponentPlayground.toString()})(host, components, JSContextMenu);`
      ].join("\n"),
      cleanup: ["playground.destroy();"]
    });
  }

  function showSettings(entry) {
    selectedEntry = entry;
    controls.hidden = false;
    controls.innerHTML = `
      <section class="demo-preset-settings demo-overlay-settings">
        <h2></h2>
        <label>Appearance and behavior
          <textarea rows="10" aria-label="Component options JSON"></textarea>
        </label>
        <p role="alert"></p>
        <button type="button">Apply component settings</button>
      </section>`;
    controls.querySelector("h2").textContent = `${entry.title} options`;
    const textarea = controls.querySelector("textarea");
    textarea.value = JSON.stringify(entry.options, null, 2);
    controls.querySelector("button").addEventListener("click", () => {
      try {
        const options = JSON.parse(textarea.value);
        if (!options || typeof options !== "object" || Array.isArray(options)) {
          throw new TypeError("Component options must be a JSON object.");
        }
        if (Object.hasOwn(options, "colorScheme")) {
          throw new TypeError("Use the header to change interface color mode.");
        }
        entry.options = options;
        refresh();
        controls.querySelector('[role="alert"]').textContent = "";
      } catch (error) {
        controls.querySelector('[role="alert"]').textContent =
          error instanceof Error ? error.message : String(error);
      }
    });
    const settingsButton = demoShell.settingsButton;
    if (settingsButton.getAttribute("aria-expanded") !== "true") settingsButton.click();
  }

  function addEditor(entry) {
    const host = document.createElement("div");
    host.className = "demo-workspace-component";
    host.dataset.workspaceId = entry.id;
    host.dataset.workspaceNodeKind = entry.kind;
    list.append(host);
    const row = ["row", "tooltip", "tooltip-discovery", "toast", "snackbar"]
      .includes(entry.kind);
    const builder = globalThis.JSContextMenuBuilder.createContextMenuBuilder(
      host, entry.items, {
        ...demoShell.getBuilderOptions(), structureTitle: entry.title,
        preview: false,
        ...(entry.kind === "menu" ? {} : { contentMode: row ? "row" : "block" })
      }
    );
    builders.set(entry.id, builder);
    function decorateRoot() {
      const root = host.querySelector(".jscmb-root");
      const header = row
        ? root.querySelector(":scope > .jscmb-list > .jscmb-item, :scope > .jscmb-list > .jscmb-nested > .jscmb-nested-header")
        : root.querySelector(":scope > .jscmb-nested-header");
      const kind = header.querySelector(".jscmb-name small");
      kind.textContent = row
        ? `${entry.componentTitle} · ${kind.textContent}` : entry.componentTitle;
      const actions = row
        ? document.createElement("span")
        : header.querySelector(":scope > .jscmb-actions");
      if (row) {
        actions.className = "demo-component-actions";
        header.append(actions);
      }
      const options = document.createElement("button");
      options.type = "button";
      options.className = "jscmb-icon";
      options.dataset.componentOptions = "";
      options.title = options.ariaLabel = "Component options";
      options.textContent = "⚙";
      options.addEventListener("click", () => showSettings(entry));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "jscmb-icon";
      remove.dataset.deleteComponent = "";
      remove.title = remove.ariaLabel = "Delete component";
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        builder.destroy();
        builders.delete(entry.id);
        host.remove();
        entries.splice(entries.indexOf(entry), 1);
        if (selectedEntry === entry) {
          selectedEntry = undefined;
          controls.replaceChildren();
          controls.hidden = true;
        }
        refresh();
      });
      actions.append(options, remove);
    }
    host.addEventListener("contextmenubuilder:change", () => {
      entry.items = builder.getItems();
      decorateRoot();
      refresh();
    });
    decorateRoot();
  }

  function createEntry(preset) {
    const config = expandConfig(preset.config);
    const component = rootCatalog.find(({ id }) => id === config.kind);
    const tooltip = ["tooltip", "tooltip-discovery"].includes(config.kind);
    const items = tooltip ? [config.content ?? { label: config.text }] : config.items;
    const options = tooltip
      ? workspaceTooltipOptions(config) : { ...config.options };
    if (options.previewDropdown) {
      options.offset = options.previewDropdown.offset ?? 0;
      delete options.previewDropdown;
    }
    return {
      id: crypto.randomUUID(), kind: config.kind, componentTitle: component.title,
      title: preset.title, items, options,
      behavior: config.behavior, direction: config.direction, mode: config.mode
    };
  }

  function addComponent(preset) {
    const entry = createEntry(preset);
    entries.push(entry);
    addEditor(entry);
    catalogDialog.close();
    demoShell.showWorkspacePanel("builder");
    demoShell.showWorkspacePanel("playground");
    refresh();
  }

  function filterCatalog() {
    const query = search.value.trim().toLowerCase();
    const defaults = new Set(rootCatalog.map(({ id }) =>
      rootPresets.find(({ config }) => config.kind === id)?.id
    ));
    const ordered = [
      ...rootPresets.filter(({ id }) => defaults.has(id)),
      ...rootPresets.filter(({ id }) => !defaults.has(id))
    ];
    const matching = ordered.filter((preset) =>
      `${preset.title} ${preset.description} ${preset.config.kind}`
        .toLowerCase().includes(query)
    );
    grid.replaceChildren();
    for (const preset of matching) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.addPreset = preset.id;
      const kind = document.createElement("small");
      const component = rootCatalog.find(({ id }) => id === preset.config.kind);
      kind.textContent = `${component.category} · ${component.title}`;
      const title = document.createElement("strong");
      title.textContent = preset.title;
      const description = document.createElement("span");
      description.textContent = preset.description;
      button.append(kind, title, description);
      button.addEventListener("click", () => addComponent(preset));
      grid.append(button);
    }
    picker.querySelector("[data-no-results]").hidden = matching.length > 0;
  }

  function applyDefaults() {
    for (const builder of builders.values()) {
      builder.setColorScheme(demoShell.getBuilderOptions().colorScheme ?? "auto");
    }
    refresh();
  }

  search.addEventListener("input", filterCatalog);
  document.addEventListener("jscm-demo:defaultschange", applyDefaults);
  document.addEventListener("jscm-demo:schemechange", applyDefaults);
  filterCatalog();
  for (const entry of entries) addEditor(entry);
  refresh();
  return () => {
    document.removeEventListener("jscm-demo:defaultschange", applyDefaults);
    document.removeEventListener("jscm-demo:schemechange", applyDefaults);
    for (const builder of builders.values()) builder.destroy();
    catalogDialog.destroy();
    catalogHeader.destroy();
    picker.remove();
    preview.destroy();
    toolbar.remove();
    editor.replaceChildren();
  };
}

globalThis.JSContextMenuComponentTree = { renderComponentTree };
