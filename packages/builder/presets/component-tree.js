function appearanceFromOptions(options = {}) {
  const appearance = {};
  if (options.theme) appearance.theme = options.theme;
  if (options.size) appearance.size = options.size;
  if (options.radius) appearance.radius = options.radius;
  if (options.wrapLabels !== undefined) appearance.wrapLabels = options.wrapLabels;
  if (options.closeOnMouseLeave !== undefined) {
    appearance.closeOnMouseLeave = options.closeOnMouseLeave;
  }
  if (options.padding) appearance.padding = options.padding;
  if (options.margin) appearance.margin = options.margin;
  if (options.itemStyle && Object.keys(options.itemStyle).length) {
    appearance.style = { ...options.itemStyle };
  }
  return appearance;
}

function optionsFromAppearance(options = {}, appearance = {}) {
  const next = { ...options };
  for (const key of [
    "theme", "size", "radius", "wrapLabels", "closeOnMouseLeave", "padding", "margin"
  ]) {
    if (appearance[key] === undefined) delete next[key];
    else next[key] = appearance[key];
  }
  if (appearance.style && Object.keys(appearance.style).length) {
    next.itemStyle = { ...appearance.style };
  } else {
    delete next.itemStyle;
  }
  return next;
}

function mountComponentPlayground(
  host, initialComponents, api, transformMenuItems = (_entry, items) => items
) {
  let components = initialComponents;
  let currentFramework = "vanilla";
  let frameworkPreview;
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

  function disposeFrameworkPreview() {
    frameworkPreview?.destroy();
    frameworkPreview = undefined;
  }

  function disposeActive() {
    disposeFrameworkPreview();
    for (const dispose of active.values()) dispose();
    active.clear();
  }

  function mountFrameworkMenu(entries) {
    const previewApi = currentFramework === "react"
      ? globalThis.JSOverlayReactPreview
      : globalThis.JSOverlayVuePreview;
    if (!previewApi || typeof previewApi.mountPreview !== "function") {
      throw new TypeError(
        `${currentFramework} preview bundle is unavailable`
      );
    }
    const entry = entries[0];
    const previewHost = document.createElement("div");
    previewHost.className = "demo-framework-preview";
    try {
      frameworkPreview = previewApi.mountPreview(previewHost, {
        items: entry.items,
        options: entry.options,
        openEvents: ["click"],
        label: `Show ${entry.componentTitle}`
      });
    } catch (error) {
      previewHost.remove();
      throw error;
    }
    triggers.append(previewHost);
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
        trigger.dataset.jsoTooltip = entry.items[0].label;
        trigger.dataset.jsoTooltipMode = entry.mode ?? "shared";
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
            delete trigger.dataset.jsoTooltip;
            delete trigger.dataset.jsoTooltipMode;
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

  function snackbarTriggerOptions(triggerOptions, label) {
    if (!triggerOptions.action) return triggerOptions;
    return {
      ...triggerOptions,
      action: {
        ...triggerOptions.action,
        onAction: () => { feedback.textContent = `Action: ${label}`; }
      }
    };
  }

  function openComposedTrigger(kind, block, triggerOptions, label) {
    const factories = {
      popover: () => api.createPopover(document.body, block, triggerOptions),
      dialog: () => api.createDialog(block, triggerOptions),
      drawer: () => api.createDrawer(block, triggerOptions),
      "alert-dialog": () => api.createAlertDialog(document.body, {
        ...triggerOptions, layout: block,
        onConfirm: () => { feedback.textContent = `Confirmed: ${label}`; }
      })
    };
    const factory = factories[kind];
    if (!factory) throw new TypeError(`Unsupported trigger: ${kind}`);
    const instance = factory();
    if (kind === "dialog" || kind === "drawer") instance.open();
    return {
      element: instance.element,
      close: () => instance.close?.(),
      destroy() {
        instance.destroy();
        block.destroy();
      }
    };
  }

  function openEmbeddedTrigger(triggerConfig, label) {
    const kind = triggerConfig.kind;
    const triggerOptions = { ...(triggerConfig.options ?? {}) };
    const contentItems = triggerConfig.items ?? [];
    const row = contentItems[0] ?? { label };
    if (kind === "toast") return api.createToast(row, triggerOptions);
    if (kind === "snackbar") {
      return api.createSnackbar(row, snackbarTriggerOptions(triggerOptions, label));
    }
    const block = api.createContentBlock(
      contentItems.length ? contentItems : [{ label }]
    );
    return openComposedTrigger(kind, block, triggerOptions, label);
  }

  function activateItemTrigger(item) {
    active.get(`trigger:${item.label}`)?.();
    try {
      const instance = openEmbeddedTrigger(item.trigger, item.label);
      active.set(`trigger:${item.label}`, () => instance.destroy());
      feedback.textContent = `Trigger · ${item.trigger.kind}: ${item.label}`;
      errorOutput.textContent = "";
    } catch (error) {
      errorOutput.textContent =
        error instanceof Error ? error.message : String(error);
      console.error(error);
    }
  }

  function attachItemTrigger(item) {
    if (item.type === "heading" || item.type === "separator") return item;
    if (item.type === "block") {
      return {
        ...item,
        ...(item.items ? { items: attachItemTriggers(item.items) } : {})
      };
    }
    const next = {
      ...item,
      ...(item.subMenu ? { subMenu: attachItemTriggers(item.subMenu) } : {}),
      ...(item.items ? { items: attachItemTriggers(item.items) } : {})
    };
    if (!item.trigger) return next;
    return {
      ...next,
      action: () => activateItemTrigger(item)
    };
  }

  function attachItemTriggers(items) {
    return items.map(attachItemTrigger);
  }

  function createMenu(entry, trigger, options) {
    const menu = api.createContextMenu(options);
    menu.element.dir = entry.direction ?? "ltr";
    const detach = menu.attach(
      trigger,
      () => transformMenuItems(entry, attachItemTriggers(entry.items), menu),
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
    if (event.target.closest(".demo-framework-preview")) return;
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
        instance.element.addEventListener("jso:row-action", ({ detail }) => {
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

  function usesFrameworkMenu() {
    return currentFramework === "react" || currentFramework === "vue";
  }

  function renderWorkspaceTriggers(groups) {
    const useFrameworkMenu = usesFrameworkMenu();
    try {
      for (const [kind, entries] of groups) {
        if (kind === "menu" && useFrameworkMenu) {
          mountFrameworkMenu(entries);
          continue;
        }
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.workspaceKind = kind;
        button.textContent = `Show ${entries[0].componentTitle} (${entries.length})`;
        triggers.append(button);
      }
      errorOutput.textContent = "";
    } catch (error) {
      errorOutput.textContent =
        error instanceof Error ? error.message : String(error);
      console.error(error);
    }
  }

  function pruneWorkspaceCursors(groups) {
    for (const kind of cursors.keys()) {
      if (!groups.has(kind)) cursors.delete(kind);
    }
  }

  function workspaceFeedback(groups) {
    if (!groups.size) {
      return components.length ? "" : "Add a component or layout in Builder to begin.";
    }
    if (usesFrameworkMenu() && groups.has("menu")) {
      return `Live ${currentFramework} menu preview from the compiled package.`;
    }
    return "One trigger per type. Each click opens the next instance.";
  }

  function update(next, framework = currentFramework) {
    disposeActive();
    components = next;
    currentFramework = framework;
    layouts.replaceChildren();
    const groups = renderLayoutsAndGroupComponents();
    triggers.replaceChildren();
    renderWorkspaceTriggers(groups);
    pruneWorkspaceCursors(groups);
    feedback.textContent = workspaceFeedback(groups);
  }

  // Prepare native trigger listeners before the click reaches its target.
  host.addEventListener("click", activate, true);
  host.addEventListener("pointerover", prepareHover, true);
  update(components);
  return {
    update,
    setFramework(framework) {
      update(components, framework);
    },
    destroy() {
      host.removeEventListener("click", activate, true);
      host.removeEventListener("pointerover", prepareHover, true);
      disposeActive();
      host.replaceChildren();
    }
  };
}

function workspaceTooltipOptions(config) {
  const options = { offset: config.offset ?? 8 };
  if (config.delay !== undefined) options.delay = config.delay;
  if (config.position) {
    options.position = config.position.includes(",")
      ? config.position.split(",") : config.position;
  }
  for (const key of [
    "theme", "size", "radius", "colorScheme", "padding", "margin",
    "wrapLabels", "closeOnMouseLeave", "itemStyle"
  ]) {
    if (config[key] !== undefined) options[key] = config[key];
  }
  if (config.options && typeof config.options === "object") {
    Object.assign(options, config.options);
  }
  return options;
}

function renderComponentTree({
  editor, playground, demoShell, presets, catalog, expandConfig,
  writeCode, initialPreset, reset = false, getFramework = () => "vanilla"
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
  const storageKey = `jso-demo-preset:${initialPreset.id}`;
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
  let pendingInsert;
  const caps = globalThis.JSOverlayComponentCapabilities;
  if (!caps) throw new TypeError("Missing component capabilities");
  const api = globalThis.JSOverlay;
  const preview = mountComponentPlayground(
    playground, [], api, (entry, items, menu) => {
      const behavior = globalThis.JSOverlayPresetRenderers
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
    <div class="demo-component-catalog-pane demo-segmented-switch" role="group"
      aria-label="Catalogue section" hidden>
      <button type="button" data-catalog-pane="layouts" aria-pressed="false">
        Layout
      </button>
      <button type="button" data-catalog-pane="components" aria-pressed="true">
        Component
      </button>
      <button type="button" data-catalog-pane="triggers" aria-pressed="false">
        Trigger
      </button>
    </div>
    <label>Find a component or layout
      <input type="search" placeholder="Row, block, menu, toast…"
        aria-label="Find a component or layout" autofocus>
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
  catalogHeader.querySelector(".jso-label").setAttribute("role", "heading");
  catalogHeader.querySelector(".jso-label").setAttribute("aria-level", "2");
  picker.prepend(catalogHeader);
  const search = picker.querySelector("input");
  const searchLabel = picker.querySelector("label");
  const grid = picker.querySelector(".demo-component-catalog-grid");
  const paneSwitch = picker.querySelector(".demo-component-catalog-pane");
  let catalogPane = "components";
  const catalogDialog = api.createDialog(picker, {
    label: "Add component or layout", closeOnBackdrop: true, closeOnEscape: true,
    onOpenChange(open) {
      addButton.setAttribute("aria-expanded", String(open));
    }
  });
  catalogDialog.element.classList.add("demo-component-picker");
  catalogDialog.element.parentElement.dataset.demoControl = "";

  function setCatalogPane(pane) {
    catalogPane = pane;
    for (const button of paneSwitch.querySelectorAll("[data-catalog-pane]")) {
      button.setAttribute("aria-pressed", String(button.dataset.catalogPane === pane));
    }
    filterCatalog();
  }

  paneSwitch.addEventListener("click", (event) => {
    const button = event.target.closest("[data-catalog-pane]");
    if (!(button instanceof HTMLElement) || !button.dataset.catalogPane) return;
    setCatalogPane(button.dataset.catalogPane);
  });

  function openCatalog(insert) {
    pendingInsert = insert;
    // Content surfaces default to Layout (Row / Block); menus keep Component.
    catalogPane = insert && contentInsertMode(insert.capabilityKind)
      ? "layouts"
      : "components";
    search.value = "";
    filterCatalog();
    catalogDialog.open();
  }

  addButton.addEventListener("click", () => {
    openCatalog(undefined);
  });
  catalogHeader.addEventListener("jso:row-action", () => catalogDialog.close());
  let selectedEntry;

  function definitions() {
    const defaults = demoShell.getBuilderOptions();
    return entries.map((entry) => ({
      ...entry,
      options: {
        theme: defaults.theme, size: defaults.size, radius: defaults.radius,
        ...entry.options,
        itemStyle: { ...defaults.itemStyle, ...entry.options.itemStyle },
        colorScheme: entry.options.colorScheme ?? defaults.colorScheme
      }
    }));
  }

  function refresh() {
    localStorage.setItem(storageKey, JSON.stringify(entries));
    const next = definitions();
    preview.update(next, getFramework());
    editor.querySelector("[data-workspace-empty]").hidden = entries.length > 0;
    writeCode({
      trigger: false,
      setup: [
        `const components = ${JSON.stringify(next, null, 2)};`,
        `const playground = (${mountComponentPlayground.toString()})(host, components, JSOverlay);`
      ].join("\n"),
      cleanup: ["playground.destroy();"]
    });
  }

  function addEditor(entry) {
    const host = document.createElement("div");
    host.className = "demo-workspace-component";
    host.dataset.workspaceId = entry.id;
    host.dataset.workspaceNodeKind = entry.kind;
    list.append(host);
    const row = ["row", "tooltip", "tooltip-discovery", "toast", "snackbar"]
      .includes(entry.kind);
    const builder = globalThis.JSOverlayBuilder.createOverlayBuilder(
      host, entry.items, {
        ...demoShell.getBuilderOptions(), structureTitle: entry.title,
        rootAppearance: appearanceFromOptions(entry.options),
        preview: false,
        ...(entry.kind === "menu" ? {} : { contentMode: row ? "row" : "block" }),
        onAdd(owner) {
          const root = host.querySelector(".jsob-root");
          const node = owner === "root"
            ? root
            : host.querySelector(`[data-node-id="${CSS.escape(owner)}"]`);
          openCatalog({
            entryId: entry.id,
            owner,
            capabilityKind: node?.dataset.capabilityKind
              ?? (entry.kind === "menu" ? "menu" : "action")
          });
        }
      }
    );
    builders.set(entry.id, builder);
    function decorateRoot() {
      const root = host.querySelector(".jsob-root");
      const header = row
        ? root.querySelector(":scope > .jsob-list > .jsob-item, :scope > .jsob-list > .jsob-nested > .jsob-nested-header")
        : root.querySelector(":scope > .jsob-nested-header");
      const kind = header.querySelector(".jsob-name small");
      kind.textContent = row
        ? `${entry.componentTitle} · ${kind.textContent}` : entry.componentTitle;
      const actions = row
        ? document.createElement("span")
        : header.querySelector(":scope > .jsob-actions");
      if (row) {
        actions.className = "demo-component-actions";
        header.append(actions);
      }
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "jsob-icon";
      remove.dataset.deleteComponent = "";
      remove.title = remove.ariaLabel = "Delete component";
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        builder.destroy();
        builders.delete(entry.id);
        host.remove();
        entries.splice(entries.indexOf(entry), 1);
        if (selectedEntry === entry) selectedEntry = entries[0];
        refresh();
      });
      actions.append(remove);
    }
    host.addEventListener("pointerdown", () => {
      selectedEntry = entry;
    });
    host.addEventListener("contextmenubuilder:change", () => {
      entry.items = builder.getItems();
      entry.options = optionsFromAppearance(entry.options, builder.getRootAppearance());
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
    pendingInsert = undefined;
    const entry = createEntry(preset);
    entries.push(entry);
    addEditor(entry);
    selectedEntry = entry;
    catalogDialog.close();
    demoShell.showWorkspacePanel("builder");
    demoShell.showWorkspacePanel("playground");
    refresh();
  }

  function targetEntryForInsert() {
    if (pendingInsert) {
      return entries.find((entry) => entry.id === pendingInsert.entryId);
    }
    return selectedEntry ?? entries[0];
  }

  function addItemType(kind) {
    const entry = targetEntryForInsert();
    const builder = entry && builders.get(entry.id);
    if (!builder || !pendingInsert) return;
    const owner = pendingInsert.owner;
    pendingInsert = undefined;
    catalogDialog.close();
    builder.insertUnder(owner, kind);
    entry.items = builder.getItems();
    selectedEntry = entry;
    refresh();
  }

  function addTriggerType(kind) {
    const entry = targetEntryForInsert();
    const builder = entry && builders.get(entry.id);
    if (!builder || !pendingInsert) return;
    const owner = pendingInsert.owner;
    pendingInsert = undefined;
    catalogDialog.close();
    builder.setTrigger(owner, kind);
    entry.items = builder.getItems();
    selectedEntry = entry;
    refresh();
  }

  function appendCatalogButton({ dataset, category, title, description, onClick }) {
    const button = document.createElement("button");
    button.type = "button";
    Object.assign(button.dataset, dataset);
    const kind = document.createElement("small");
    kind.textContent = `${category} · ${title}`;
    const heading = document.createElement("strong");
    heading.textContent = title;
    const detail = document.createElement("span");
    detail.textContent = description;
    button.append(kind, heading, detail);
    button.addEventListener("click", onClick);
    grid.append(button);
  }

  function workspacePresetFor(component) {
    if (component.id === "row" || component.id === "block") {
      const layout = rootPresets.find((preset) => preset.id === `layout-${component.id}`);
      if (!layout) throw new TypeError(`Missing layout preset for ${component.id}`);
      return {
        ...layout,
        title: component.title,
        description: component.description
      };
    }
    const exact = rootPresets.find((preset) => preset.id === component.id);
    if (exact) {
      return {
        id: component.id,
        title: component.title,
        description: component.description,
        config: exact.config
      };
    }
    return {
      id: component.id,
      title: component.title,
      description: component.description,
      config: {
        kind: component.id,
        // Menus start empty — add actions/submenus via +. Other kinds need a row.
        items: component.id === "menu" ? [] : [{ label: "Action", icon: "●" }],
        options: {}
      }
    };
  }

  function contentInsertMode(kind) {
    return kind !== "menu"
      && kind !== "action"
      && kind !== "checkbox"
      && kind !== "radio";
  }

  // Row/block are layouts. In content surfaces, "action" is the Row primitive.
  function isLayoutKind(id, contentMode) {
    if (id === "block" || id === "row") return true;
    return Boolean(contentMode && id === "action");
  }

  function syncCatalogPane(available) {
    for (const button of paneSwitch.querySelectorAll("[data-catalog-pane]")) {
      const pane = button.dataset.catalogPane;
      const enabled = Boolean(available[pane]);
      button.hidden = !enabled;
      button.setAttribute("aria-pressed", String(enabled && pane === catalogPane));
    }
    if (!available[catalogPane]) {
      catalogPane = ["components", "layouts", "triggers"].find((pane) => available[pane])
        ?? "components";
      for (const button of paneSwitch.querySelectorAll("[data-catalog-pane]")) {
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.catalogPane === catalogPane)
        );
      }
    }
    const paneCount = Object.values(available).filter(Boolean).length;
    paneSwitch.hidden = paneCount < 2;
  }

  function catalogMatches(query, haystack) {
    return !query || haystack.toLowerCase().includes(query);
  }

  function appendInsertCatalog(query) {
    const capability = caps.capabilitiesFor(pendingInsert.capabilityKind);
    const contentMode = contentInsertMode(pendingInsert.capabilityKind);
    const layoutIds = capability.contains.filter((id) =>
      isLayoutKind(id, contentMode) && caps.itemKindMeta[id]
    );
    const componentIds = capability.contains.filter((id) =>
      !isLayoutKind(id, contentMode) && caps.itemKindMeta[id]
    );
    const triggerIds = capability.triggers.filter((id) => caps.triggerKindMeta[id]);
    syncCatalogPane({
      layouts: layoutIds.length > 0,
      components: componentIds.length > 0,
      triggers: triggerIds.length > 0
    });
    if (catalogPane === "layouts") {
      return appendKindCatalog(query, layoutIds, contentMode, "Layout");
    }
    if (catalogPane === "components") {
      return appendKindCatalog(query, componentIds, false, "Component");
    }
    return appendTriggerCatalog(query, triggerIds);
  }

  function appendKindCatalog(query, ids, contentMode, category) {
    let matches = 0;
    for (const id of ids) {
      const meta = caps.itemKindMeta[id];
      const title = contentMode && id === "action" ? meta.contentTitle : meta.title;
      if (!catalogMatches(query, `${title} ${meta.description} ${id}`)) continue;
      matches += 1;
      appendCatalogButton({
        dataset: { addItemType: id },
        category,
        title,
        description: meta.description,
        onClick: () => addItemType(id)
      });
    }
    return matches;
  }

  function appendTriggerCatalog(query, ids) {
    let matches = 0;
    for (const id of ids) {
      const meta = caps.triggerKindMeta[id];
      if (!catalogMatches(query, `${meta.title} ${meta.description} ${id}`)) continue;
      matches += 1;
      appendCatalogButton({
        dataset: { addTriggerType: id },
        category: "Trigger",
        title: meta.title,
        description: meta.description,
        onClick: () => addTriggerType(id)
      });
    }
    return matches;
  }

  function appendRootCatalog(query) {
    // One card per component/layout — not named presets (File, Long menu, …).
    syncCatalogPane({
      layouts: layoutCatalog.length > 0,
      components: catalog.length > 0,
      triggers: false
    });
    const source = catalogPane === "layouts" ? layoutCatalog : catalog;
    let matches = 0;
    for (const component of source) {
      if (!catalogMatches(
        query,
        `${component.title} ${component.description} ${component.id}`
      )) continue;
      const preset = workspacePresetFor(component);
      matches += 1;
      appendCatalogButton({
        dataset: { addPreset: preset.id },
        category: component.category,
        title: component.title,
        description: component.description,
        onClick: () => addComponent(preset)
      });
    }
    return matches;
  }

  function updateCatalogSearchCopy() {
    const searchCopy = {
      layouts: { label: "Find a layout", placeholder: "Row, block…" },
      components: {
        label: "Find a component",
        placeholder: pendingInsert
          ? "Action, submenu, heading…"
          : "Menu, toast, dialog…"
      },
      triggers: {
        label: "Find a trigger",
        placeholder: "Toast, snackbar, dialog…"
      }
    }[catalogPane];
    searchLabel.firstChild.textContent = searchCopy.label;
    search.placeholder = searchCopy.placeholder;
    search.setAttribute("aria-label", searchCopy.label);
  }

  function filterCatalog() {
    const query = search.value.trim().toLowerCase();
    grid.replaceChildren();
    const matches = pendingInsert
      ? appendInsertCatalog(query)
      : appendRootCatalog(query);
    updateCatalogSearchCopy();
    picker.querySelector("[data-no-results]").hidden = matches > 0;
  }

  function applyDefaults() {
    for (const builder of builders.values()) {
      builder.setColorScheme(demoShell.getBuilderOptions().colorScheme ?? "auto");
    }
    refresh();
  }

  search.addEventListener("input", filterCatalog);
  document.addEventListener("jso-demo:defaultschange", applyDefaults);
  document.addEventListener("jso-demo:schemechange", applyDefaults);
  filterCatalog();
  for (const entry of entries) addEditor(entry);
  refresh();
  return {
    setFramework(framework) {
      preview.setFramework(framework);
    },
    destroy() {
      document.removeEventListener("jso-demo:defaultschange", applyDefaults);
      document.removeEventListener("jso-demo:schemechange", applyDefaults);
      for (const builder of builders.values()) builder.destroy();
      catalogDialog.destroy();
      catalogHeader.destroy();
      picker.remove();
      preview.destroy();
      toolbar.remove();
      editor.replaceChildren();
    }
  };
}

globalThis.JSOverlayComponentTree = { renderComponentTree };
