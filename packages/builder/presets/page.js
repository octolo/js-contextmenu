const pageScriptUrl = document.currentScript?.src;
if (!pageScriptUrl) throw new TypeError("Missing demo page script URL");

const demoScriptLoads = new Map();
const demoStyleLoads = new Map();

function loadStyleSheet(url) {
  const existing = demoStyleLoads.get(url);
  if (existing) return existing;
  const pending = new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = url;
    link.addEventListener("load", resolve, { once: true });
    link.addEventListener(
      "error",
      () => reject(new Error(`Unable to load ${url}`)),
      { once: true }
    );
    document.head.append(link);
  });
  demoStyleLoads.set(url, pending);
  pending.catch(() => demoStyleLoads.delete(url));
  return pending;
}

function loadDemoScript(url) {
  const existing = demoScriptLoads.get(url);
  if (existing) return existing;
  const pending = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = url;
    script.addEventListener("load", resolve, { once: true });
    script.addEventListener(
      "error",
      () => reject(new Error(`Unable to load ${url}`)),
      { once: true }
    );
    document.head.append(script);
  });
  demoScriptLoads.set(url, pending);
  pending.catch(() => demoScriptLoads.delete(url));
  return pending;
}

function showInitializationError(error) {
  const message = document.createElement("pre");
  message.className = "demo-error";
  message.textContent =
    `Demo initialization failed: ${error instanceof Error ? error.message : String(error)}`;
  document.body.prepend(message);
  document.documentElement.dataset.demoError = "true";
  console.error(error);
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const componentCatalog = [
  ["menu", "Menu", "Context menus and anchored dropdowns."],
  ["tooltip", "Tooltip", "Text or a content row with optional icon actions."],
  ["tooltip-discovery", "Tooltip discovery", "Delegated tooltips for dynamic targets."],
  ["toast", "Toast", "Status notifications with levels and timed progress."],
  ["snackbar", "Snackbar", "Notifications with a contextual action."],
  ["popover", "Popover", "Interactive panels anchored to a trigger."],
  ["hover-card", "Hover card", "Delayed previews with keyboard support."],
  ["dialog", "Dialog", "Modal compositions with headers, content and actions."],
  ["alert-dialog", "Alert dialog", "Confirmation prompts with safe dismissal."],
  ["drawer", "Drawer", "Panels attached to a viewport edge."],
  ["lightbox", "Lightbox", "Media previews with editable captions and actions."]
].map(([id, title, description]) => ({ id, title, description, category: "Component" }));

function validatePresets(value) {
  if (!Array.isArray(value)) throw new TypeError("Invalid preset catalog");
  const ids = new Set();
  for (const preset of value) {
    if (
      !isRecord(preset) ||
      typeof preset.id !== "string" ||
      !preset.id ||
      typeof preset.title !== "string" ||
      typeof preset.description !== "string" ||
      typeof preset.category !== "string" ||
      !isRecord(preset.config) ||
      !componentCatalog.some((component) => component.id === preset.config.kind)
    ) {
      throw new TypeError("Invalid preset record");
    }
    if (ids.has(preset.id)) throw new TypeError(`Duplicate preset id: ${preset.id}`);
    ids.add(preset.id);
  }
  return value;
}

function expandConfig(value) {
  if (Array.isArray(value)) return value.map(expandConfig);
  if (!isRecord(value)) return value;
  if (value.$generator === "numbered-menu") {
    if (!Number.isSafeInteger(value.count) || value.count < 1) {
      throw new TypeError("Invalid generated menu count");
    }
    const start = Number.isSafeInteger(value.start) ? value.start : 1;
    const width = Number.isSafeInteger(value.width) ? value.width : 0;
    return Array.from({ length: value.count }, (_, index) => ({
      label: `${value.prefix}${String(start + index).padStart(width, "0")}`,
      ...(value.icon === undefined ? {} : { icon: value.icon })
    }));
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, expandConfig(child)])
  );
}

function createClassicDocument(script, title) {
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    `  <title>${globalThis.JSContextMenu.escapeText(title)}</title>`,
    '  <link rel="stylesheet"',
    '    href="./node_modules/@octolo/js-contextmenu/src/style.css">',
    "</head>",
    "<body>",
    '  <div id="app"></div>',
    "  <script",
    '    src="./node_modules/@octolo/js-contextmenu/browser/js-contextmenu.js">',
    "  </script>",
    "  <script>",
    ...script.replaceAll("<", "\\u003c").split("\n")
      .map((line) => line ? `    ${line}` : ""),
    "  </script>",
    "</body>",
    "</html>"
  ].join("\n");
}

function frameworkComponentMount(framework) {
  if (framework === "react") {
    return [
      "function Example() {",
      "  const host = useRef(null);",
      "  useEffect(() => mountExample(host.current), []);",
      '  return h("div", { ref: host });',
      "}",
      'const root = createRoot(document.querySelector("#app"));',
      "root.render(h(Example));",
      "export const unmount = () => root.unmount();"
    ];
  }
  if (framework === "vue") {
    return [
      "const app = createApp({",
      "  setup() {",
      "    const host = ref(null);",
      "    let dispose;",
      "    onMounted(() => { dispose = mountExample(host.value); });",
      "    onBeforeUnmount(() => dispose?.());",
      '    return () => h("div", { ref: host });',
      "  }",
      "});",
      'app.mount("#app");',
      "export const unmount = () => app.unmount();"
    ];
  }
  return [
    'const host = document.createElement("div");',
    "document.body.append(host);",
    "const dispose = mountExample(host);",
    "export function unmount() {",
    "  dispose();",
    "  host.remove();",
    "}"
  ];
}

function createFrameworkComponentCode(framework, title, label, example) {
  const mount = [
    "function mountExample(host) {",
    ...(example.trigger === false ? [] : [
      '  const trigger = document.createElement("button");',
      '  trigger.type = "button";',
      `  trigger.textContent = ${JSON.stringify(label)};`,
      "  host.append(trigger);"
    ]),
    ...example.setup.split("\n").map((line) => `  ${line}`),
    "  return () => {",
    ...example.cleanup.map((line) => `    ${line}`),
    "    host.replaceChildren();",
    "  };",
    "}"
  ];
  if (framework === "vanilla-classic") {
    return createClassicDocument([
      ...mount,
      'const dispose = mountExample(document.querySelector("#app"));'
    ].join("\n"), title);
  }
  const imports = [
    'import * as JSContextMenu from "@octolo/js-contextmenu";',
    'import "@octolo/js-contextmenu/style.css";'
  ];
  if (framework === "react") {
    imports.unshift(
      'import { createElement as h, useEffect, useRef } from "react";',
      'import { createRoot } from "react-dom/client";'
    );
  } else if (framework === "vue") {
    imports.unshift(
      'import { createApp, h, ref, onMounted, onBeforeUnmount } from "vue";'
    );
  }
  return [...imports, "", ...mount, "", ...frameworkComponentMount(framework)]
    .join("\n");
}

function createWorkspaceTitle(text) {
  const heading = document.createElement("h2");
  heading.className = "demo-workspace-panel-title";
  heading.textContent = text;
  return heading;
}

function wrapWorkspacePanel(panel, className, title) {
  const wrapper = document.createElement("section");
  wrapper.className = `demo-workspace-panel ${className}`;
  panel.replaceWith(wrapper);
  wrapper.append(
    typeof title === "string" ? createWorkspaceTitle(title) : title,
    panel
  );
}

function renderedComponentHTML(snapshots) {
  const elements = Array.from(
    document.querySelectorAll("[data-jscm-theme]")
  ).filter((element) =>
    !element.closest(".demo-header, .demo-settings-drawer, .jscmb-action-menu, [data-demo-control]") &&
    !element.parentElement?.closest("[data-jscm-theme]")
  );
  const roots = new Set(elements.map((element) =>
    element.closest(".jscm-dialog-layer, .jscm-toast-region") ?? element
  ));
  return Array.from(roots, (element) => {
    if (!element.hidden || element.hasChildNodes()) {
      snapshots.set(element, element.outerHTML);
    }
    return snapshots.get(element) ?? element.outerHTML;
  }).join("\n\n");
}

function initializeSourceSwitch(panel) {
  const html = panel.querySelector("#demo-html");
  const jsPanel = panel.querySelector("#demo-js-panel");
  const htmlPanel = panel.querySelector("#demo-html-panel");
  if (!(html instanceof HTMLElement) ||
    !(jsPanel instanceof HTMLElement) ||
    !(htmlPanel instanceof HTMLElement)) {
    throw new TypeError("Missing code source panels");
  }
  const snapshots = new WeakMap();
  const updateHTML = () => {
    const markup = renderedComponentHTML(snapshots);
    if (htmlPanel.hidden) return;
    const source = [
      "<!-- Last rendered DOM: open or interact with the preview to update it. -->",
      markup
    ].filter(Boolean).join("\n\n");
    if (html.textContent !== source) html.textContent = source;
  };
  const observer = new MutationObserver((records) => {
    if (records.some((record) => !panel.contains(record.target))) updateHTML();
  });
  const buttons = panel.querySelectorAll("[data-demo-source]");
  for (const button of buttons) {
    button.addEventListener("click", () => {
      const showHTML = button.getAttribute("data-demo-source") === "html";
      for (const candidate of buttons) {
        candidate.setAttribute("aria-pressed", String(candidate === button));
      }
      jsPanel.hidden = showHTML;
      htmlPanel.hidden = !showHTML;
      if (showHTML) updateHTML();
    });
  }
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true
  });
}

function initializePresetPage(demoShell, presets) {
  const componentSelectHost = document.querySelector(
    ".demo-component-select-host"
  );
  const presetSelectHost = document.createElement("div");
  presetSelectHost.className =
    "demo-preset-select-host demo-workspace-panel-title";
  const frameworkSelectHost = document.querySelector(
    ".demo-framework-select-host"
  );
  const controls = document.querySelector("#preset-controls");
  const builderRoot = document.querySelector("#builder");
  const rendererRoot = document.querySelector("#preset-renderer");
  const codePanel = document.querySelector("#demo-code-panel");
  const code = document.querySelector("#demo-code");
  if (
    !(componentSelectHost instanceof HTMLElement) ||
    !(frameworkSelectHost instanceof HTMLElement) ||
    !(controls instanceof HTMLElement) ||
    !(builderRoot instanceof HTMLElement) ||
    !(rendererRoot instanceof HTMLElement) ||
    !(codePanel instanceof HTMLElement) ||
    !(code instanceof HTMLElement)
  ) {
    throw new TypeError("Missing preset browser elements");
  }
  initializeSourceSwitch(codePanel);

  const components = componentCatalog.filter((component) =>
    presets.some((preset) => preset.config.kind === component.id)
  );
  const presetsByComponent = new Map(components.map((component) => [
    component.id,
    presets.filter((preset) => preset.config.kind === component.id)
  ]));
  const selectedPresets = new Map();
  let presetSelector;
  let presetComponent;
  let disposePreset = () => {};
  let selectedId = "";
  let selectedFramework = "vanilla";
  let refreshFrameworkSelection = () => {};

  function clearPreset() {
    refreshFrameworkSelection = () => {};
    disposePreset();
    disposePreset = () => {};
    presetSelectHost.remove();
    const previewWrapper = rendererRoot.closest(".demo-playground-panel");
    if (previewWrapper) previewWrapper.replaceWith(rendererRoot);
    builderRoot.replaceChildren();
    rendererRoot.replaceChildren();
    codePanel.hidden = true;
    code.textContent = "";
    controls.replaceChildren();
    controls.hidden = true;
    document.body.removeAttribute("data-demo-preset-kind");
    demoShell.setWorkspaceEnabled(false);
  }

  function syncSelection(preset) {
    const component = preset.config.kind;
    componentSelector.setValue(component);
    selectedPresets.set(component, preset.id);
    if (!presetSelector || presetComponent !== component) {
      presetSelector?.destroy();
      presetSelector = demoShell.createSelector(
        presetSelectHost,
        "Preset",
        presetsByComponent.get(component),
        preset.id,
        selectPreset,
        () => selectPreset(selectedId, true)
      );
      presetComponent = component;
    } else {
      presetSelector.setValue(preset.id);
    }
    selectedId = preset.id;
    document.title = `${preset.title} — js-contextmenu`;
    document.body.dataset.demoPreset = preset.id;
    code.textContent = JSON.stringify(preset.config, null, 2);
    history.replaceState(null, "", `#${preset.id}`);
  }

  async function renderPreset(preset, reset = false) {
    clearPreset();
    syncSelection(preset);
    document.body.dataset.demoPresetKind = preset.config.kind;
    demoShell.setWorkspaceEnabled(true);
    builderRoot.hidden = false;
    rendererRoot.hidden = false;
    codePanel.hidden = false;
    const editor = document.createElement("div");
    editor.className = "demo-mixed-editor";
    builderRoot.append(editor);
    wrapWorkspacePanel(editor, "demo-builder-panel", presetSelectHost);
    wrapWorkspacePanel(rendererRoot, "demo-playground-panel", "Playground");
    let example;
    refreshFrameworkSelection = () => {
      if (!example) return;
      code.textContent = createFrameworkComponentCode(
        selectedFramework, preset.title, "", example
      );
    };
    disposePreset = globalThis.JSContextMenuComponentTree.renderComponentTree({
      editor, playground: rendererRoot, controls, demoShell,
      presets, catalog: componentCatalog, expandConfig,
      initialPreset: preset, reset,
      writeCode(next) {
        example = next;
        refreshFrameworkSelection();
      }
    });
  }

  function selectPreset(id, reset = false) {
    const resolvedId = id === "overlays" ? "dialog" : id;
    const preset = presets.find((entry) => entry.id === resolvedId);
    if (!preset) throw new TypeError(`Unknown preset: ${id}`);
    void renderPreset(preset, reset).catch(showInitializationError);
  }

  function selectComponent(id) {
    const options = presetsByComponent.get(id);
    if (!options?.length) throw new TypeError(`Unknown component: ${id}`);
    const previousId = selectedPresets.get(id);
    const preset = options.find((entry) => entry.id === previousId) ?? options[0];
    selectPreset(preset.id);
  }

  const requestedId = decodeURIComponent(location.hash.slice(1));
  const initialId = requestedId === "overlays" ? "dialog" : requestedId;
  const initialPreset = presets.find((preset) => preset.id === initialId)
    ?? presets.find((preset) => preset.id === "complete")
    ?? presets[0];
  if (!initialPreset) throw new TypeError("Preset catalog is empty");
  selectedId = initialPreset.id;
  const componentSelector = demoShell.createSelector(
    componentSelectHost,
    "Component",
    components,
    initialPreset.config.kind,
    selectComponent
  );
  demoShell.createFrameworkSelector(
    frameworkSelectHost,
    selectedFramework,
    (framework) => {
      selectedFramework = framework;
      refreshFrameworkSelection();
    }
  );
  window.addEventListener("hashchange", () => {
    const hashId = decodeURIComponent(location.hash.slice(1));
    if (hashId && hashId !== selectedId) {
      selectPreset(hashId);
    }
  });
  const initialization = renderPreset(initialPreset);
  void initialization.then(() => {
    document.documentElement.dataset.demoReady = "true";
  }).catch(showInitializationError);
}

const demoStyles = [
  new URL("./demo-shell.css", pageScriptUrl).href,
  new URL("../browser/js-contextmenu-demo.css", pageScriptUrl).href
];
const demoScriptUrl = new URL("../browser/js-contextmenu-demo.js", pageScriptUrl).href;
const rendererRegistryUrl = new URL("./preset-renderers.js", pageScriptUrl).href;
const componentTreeScriptUrl = new URL("./component-tree.js", pageScriptUrl).href;

void Promise.all([
  ...demoStyles.map(loadStyleSheet),
  loadDemoScript(demoScriptUrl),
  loadDemoScript(rendererRegistryUrl),
  loadDemoScript(componentTreeScriptUrl)
]).then(async () => {
  if (!globalThis.JSContextMenuDemo) {
    throw new TypeError("Demo shell bundle did not expose its API");
  }
  const presets = validatePresets(globalThis.JSContextMenuPresetCatalog);
  const demoShell = globalThis.JSContextMenuDemo.initializeDemoShell();
  initializePresetPage(demoShell, presets);
}).catch(showInitializationError);
