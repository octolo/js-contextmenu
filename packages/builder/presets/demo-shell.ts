import {
  destroyForm,
  readForm,
  renderForm
} from "@octolo/js-dynamic-form";
import "@octolo/js-dynamic-form/style.css";
import type {
  FormConfig,
  FormValues
} from "@octolo/js-dynamic-form";
import type { ContextMenuBuilderOptions } from "../src/types.ts";
import type {
  MenuItemStyle,
  MenuSize,
  MenuTheme
} from "@octolo/js-contextmenu";
import {
  contrastRatio,
  createPaletteItemStyle,
  parseHexColor,
  toHex
} from "../src/palette.ts";
import type { RGB } from "../src/palette.ts";
import {
  createSettingsFormConfig
} from "./settings-config.ts";

type DemoScheme = "auto" | "light" | "dark";
type DemoFramework = "vanilla" | "vanilla-classic" | "react" | "vue";
type DemoView =
  | "builder"
  | "playground"
  | "code"
  | "builder-playground"
  | "builder-code"
  | "playground-code"
  | "all"
  | "none";
type WorkspacePanel = "builder" | "playground" | "code";
type LegacyRadiusPreset = "default" | "soft" | "rounded";

interface DemoPreferences {
  demoScheme?: DemoScheme;
  menuTheme?: MenuTheme;
  menuSize?: MenuSize;
  menuRadius?: number;
  primaryColor?: string;
  secondaryColor?: string;
  itemStyle?: MenuItemStyle;
  wrapLabels?: boolean;
  closeOnMouseLeave?: boolean;
  view?: DemoView;
}

interface SettingsFormHandle {
  readonly form: HTMLFormElement;
  setValues(values: FormValues): void;
  destroy(): void;
}

interface PresetSummary {
  id: string;
  title: string;
  description: string;
  category: string;
}

interface PresetSelectorHandle {
  setValue(value: string): void;
  destroy(): void;
}

const preferencesKey = "jscm-demo-preferences";
const workspaceLabels: Record<WorkspacePanel, string> = {
  builder: "Builder",
  playground: "Playground",
  code: "Code | Source"
};
const legacyRadiusValues: Record<LegacyRadiusPreset, number | undefined> = {
  default: undefined,
  soft: 0.5,
  rounded: 0.75
};
const iconMarkup = {
  lockClosed: '<span class="demo-symbol" aria-hidden="true">🔒</span>',
  lockOpen: '<span class="demo-symbol" aria-hidden="true">🔓</span>',
  settings: '<span class="demo-symbol" aria-hidden="true">⚙</span>',
  moon: '<span class="demo-symbol" aria-hidden="true">☾</span>',
  sun: '<span class="demo-symbol" aria-hidden="true">☀</span>',
  auto: '<span class="demo-symbol" aria-hidden="true">◐</span>'
};
const frameworks: PresetSummary[] = [
  {
    id: "vanilla",
    title: "Vanilla (ES modules)",
    category: "Framework",
    description: "JavaScript imports for a module-based project."
  },
  {
    id: "vanilla-classic",
    title: "Vanilla (classic)",
    category: "Framework",
    description: "HTML script tags and the global JSContextMenu API."
  },
  {
    id: "react",
    title: "React",
    category: "Framework",
    description: "React context-menu integration."
  },
  {
    id: "vue",
    title: "Vue",
    category: "Framework",
    description: "Vue context-menu integration."
  }
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHexColor(value: unknown): value is string {
  return typeof value === "string" && parseHexColor(value) !== undefined;
}

function requireElement<Element extends HTMLElement>(
  element: Element | null
): Element {
  if (!element) throw new TypeError("Missing demo shell control");
  return element;
}

function isOneOf<Value extends string>(
  value: unknown,
  values: readonly Value[]
): value is Value {
  return typeof value === "string" && values.includes(value as Value);
}

function readPreferences(): DemoPreferences {
  const stored = localStorage.getItem(preferencesKey);
  if (stored === null) return {};
  const parsed: unknown = JSON.parse(stored);
  if (!isRecord(parsed)) throw new TypeError("Invalid demo preferences");

  const preferences: DemoPreferences = {
    demoScheme: readPreferenceChoice(
      parsed.demoScheme, ["auto", "light", "dark"],
      "Invalid demo interface color mode"
    ),
    menuTheme: readPreferenceChoice(
      parsed.menuTheme, ["none", "default", "glass"], "Invalid menu theme preference"
    ),
    menuSize: readPreferenceChoice(
      parsed.menuSize, ["small", "normal", "large"],
      "Invalid menu size preference"
    ),
    menuRadius: readStoredRadius(parsed.menuRadius),
    ...readPreferenceColors(parsed)
  };
  if (parsed.itemStyle !== undefined) {
    const style = readStoredItemStyle(parsed.itemStyle);
    if (Object.keys(style).length) preferences.itemStyle = style;
  }
  for (const key of ["wrapLabels", "closeOnMouseLeave"] as const) {
    if (parsed[key] !== undefined) {
      if (typeof parsed[key] !== "boolean") {
        throw new TypeError(`Invalid ${key} preference`);
      }
      preferences[key] = parsed[key];
    }
  }
  if (parsed.view !== undefined) {
    if (!isOneOf(parsed.view, [
      "builder",
      "playground",
      "code",
      "builder-playground",
      "builder-code",
      "playground-code",
      "all",
      "none"
    ])) {
      throw new TypeError("Invalid workspace view preference");
    }
    preferences.view = parsed.view;
  }
  return preferences;
}

function readPreferenceColors(
  parsed: Record<string, unknown>
): Pick<DemoPreferences, "primaryColor" | "secondaryColor"> {
  const colors: Pick<DemoPreferences, "primaryColor" | "secondaryColor"> = {};
  for (const key of ["primaryColor", "secondaryColor"] as const) {
    const color = parsed[key];
    if (color === undefined) continue;
    if (!isHexColor(color)) throw new TypeError(`Invalid ${key} preference`);
    colors[key] = color;
  }
  return colors;
}

function readPreferenceChoice<Value extends string>(
  value: unknown,
  choices: readonly Value[],
  message: string
): Value | undefined {
  if (value === undefined) return undefined;
  if (!isOneOf(value, choices)) throw new TypeError(message);
  return value;
}

function readStoredRadius(value: unknown): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return value;
  }
  if (isOneOf(value, ["default", "soft", "rounded"])) {
    return legacyRadiusValues[value];
  }
  throw new TypeError("Invalid menu radius preference");
}

const styleColorKeys = [
  "background", "borderColor", "color", "hoverBackground", "hoverColor"
] as const;

function readStoredItemStyle(value: unknown): MenuItemStyle {
  if (!isRecord(value)) {
    throw new TypeError("Invalid menu item style preference");
  }
  const style: MenuItemStyle = {};
  readStoredBorderWidth(value, style);
  readStoredTextStyles(value, style);
  readStoredStyleColors(value, style);
  return style;
}

function readStoredBorderWidth(
  value: Record<string, unknown>,
  style: MenuItemStyle
): void {
  if (value.borderWidth !== undefined) {
    if (typeof value.borderWidth !== "number") {
      throw new TypeError("Invalid border width preference");
    }
    const borderWidth = readDimension(value.borderWidth, "border width");
    if (borderWidth !== undefined) style.borderWidth = borderWidth;
  }
}

function readStoredTextStyles(
  value: Record<string, unknown>,
  style: MenuItemStyle
): void {
  for (const key of ["bold", "italic", "underline"] as const) {
    if (value[key] === undefined) continue;
    if (typeof value[key] !== "boolean") {
      throw new TypeError(`Invalid ${key} menu style preference`);
    }
    if (value[key] === true) style[key] = true;
  }
}

function readStoredStyleColors(
  value: Record<string, unknown>,
  style: MenuItemStyle
): void {
  for (const key of styleColorKeys) {
    const color = value[key];
    if (color === undefined) continue;
    if (!isHexColor(color)) {
      throw new TypeError(`Invalid ${key} menu style preference`);
    }
    style[key] = color;
  }
}

function savePreferences(preferences: DemoPreferences): void {
  localStorage.setItem(preferencesKey, JSON.stringify(preferences));
}

function viewPanels(view: DemoView): Set<WorkspacePanel> {
  if (view === "none") return new Set();
  if (view === "all") return new Set(["builder", "playground", "code"]);
  if (view === "builder-playground") {
    return new Set(["builder", "playground"]);
  }
  if (view === "builder-code") {
    return new Set(["builder", "code"]);
  }
  if (view === "playground-code") {
    return new Set(["playground", "code"]);
  }
  return new Set([view]);
}

function workspaceView(panels: Set<WorkspacePanel>): DemoView {
  if (panels.size === 0) return "none";
  if (panels.size === 3) return "all";
  const builder = panels.has("builder");
  const playground = panels.has("playground");
  const code = panels.has("code");
  if (builder && playground) return "builder-playground";
  if (builder && code) return "builder-code";
  if (playground && code) return "playground-code";
  if (builder) return "builder";
  if (playground) return "playground";
  return "code";
}

function isMenuSize(value: unknown): value is MenuSize {
  return isOneOf(value, ["small", "normal", "large"]);
}

function readRadius(value: unknown): number | undefined {
  return readDimension(value, "radius");
}

function readDimension(value: unknown, name: string): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const dimension = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(dimension) || dimension < 0) {
    throw new TypeError(`Invalid menu ${name} setting`);
  }
  return dimension;
}

function getSettingsFormValues(
  preferences: DemoPreferences
): FormValues {
  const style = preferences.itemStyle ?? {};
  const values: FormValues = {
    theme: preferences.menuTheme ?? "default",
    colorScheme: preferences.demoScheme ?? "auto",
    size: preferences.menuSize ?? "normal",
    radius: preferences.menuRadius ?? "",
    borderWidth: style.borderWidth ?? "",
    truncateLabels: !(preferences.wrapLabels ?? false),
    closeOnMouseLeave: preferences.closeOnMouseLeave ?? true,
    bold: style.bold ?? false,
    italic: style.italic ?? false,
    underline: style.underline ?? false,
    ...colorFormValues({
      primaryColor: preferences.primaryColor,
      secondaryColor: preferences.secondaryColor
    }),
    ...Object.fromEntries(styleColorKeys.map((key) => [key, style[key] ?? ""])),
    ...resolvedColorFormValues(preferences, style)
  };
  const resolvedStyle = resolveSettingsStyle(values);
  return {
    ...values,
    ...Object.fromEntries(styleColorKeys.map((key) =>
      [`${key}Default`, resolvedStyle[key]]
    ))
  };
}

function resolvedColorFormValues(
  preferences: DemoPreferences,
  style: MenuItemStyle
): FormValues {
  const probe = createColorProbe(preferences);
  document.body.append(probe);
  try {
    return resolveColorFormValues(probe, preferences, style);
  } finally {
    probe.remove();
  }
}

function createColorProbe(preferences: DemoPreferences): HTMLDivElement {
  const probe = document.createElement("div");
  probe.className = "jscm-context-menu";
  probe.dataset.jscmTheme = preferences.menuTheme ?? "default";
  probe.dataset.jscmColorScheme = preferences.demoScheme ?? "auto";
  probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none";
  return probe;
}

function resolveColorFormValues(
  probe: HTMLElement,
  preferences: DemoPreferences,
  style: MenuItemStyle
): FormValues {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to resolve settings colors");
  const colors = {
    primaryColor: preferences.primaryColor ?? "var(--demo-accent)",
    secondaryColor: preferences.secondaryColor ?? "var(--demo-text)",
    background: style.background ?? "var(--jscm-bg)",
    borderColor: style.borderColor ?? "var(--jscm-border)",
    color: style.color ?? "var(--jscm-color)",
    hoverBackground: style.hoverBackground ?? "var(--jscm-hover-bg)",
    hoverColor: style.hoverColor ?? "var(--jscm-hover-color)"
  };
  const values: FormValues = {};
  for (const [name, color] of Object.entries(colors)) {
    resolveColorValue(probe, context, name, color, values);
  }
  return values;
}

function resolveColorValue(
  probe: HTMLElement,
  context: CanvasRenderingContext2D,
  name: string,
  color: string,
  values: FormValues
): void {
  probe.style.color = color;
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = getComputedStyle(probe).color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
  if (red === undefined || green === undefined || blue === undefined ||
    alpha === undefined) {
    throw new Error("Unable to read settings colors");
  }
  if (name === "background") values.backgroundOpacityDefault = alpha / 255;
  const key = styleColorKeys.some((styleKey) => styleKey === name)
    ? `${name}Default` : name;
  const resolvedColor = toHex([red, green, blue]);
  values[key] = resolvedColor;
}

function colorFormValues(
  colors: Record<string, string | undefined>
): FormValues {
  const values: FormValues = {};
  for (const [key, color] of Object.entries(colors)) {
    values[`${key}Enabled`] = color !== undefined;
    values[key] = color ?? "#000000";
  }
  return values;
}

function readItemStyleSettings(values: FormValues): MenuItemStyle {
  const itemStyle: MenuItemStyle = {};
  const borderWidth = readDimension(values.borderWidth, "border width");
  if (borderWidth !== undefined) itemStyle.borderWidth = borderWidth;
  for (const key of ["bold", "italic", "underline"] as const) {
    if (values[key] === true) itemStyle[key] = true;
  }
  for (const key of styleColorKeys) {
    const color = values[key];
    if (color === "" || color === undefined) continue;
    if (!isHexColor(color)) throw new TypeError(`Invalid ${key} color`);
    itemStyle[key] = color;
  }
  return itemStyle;
}

function readPaletteColor(values: FormValues, key: string): string {
  const color = values[key];
  if (!isHexColor(color)) throw new TypeError(`Invalid ${key} palette color`);
  return color;
}

function contrastText(color: string): string {
  const background = parseHexColor(color);
  if (!background) throw new TypeError("Invalid background color");
  const black: RGB = [0, 0, 0];
  const white: RGB = [255, 255, 255];
  return contrastRatio(black, background) >= contrastRatio(white, background)
    ? "#000000"
    : "#ffffff";
}

function resolveSettingsStyle(values: FormValues): MenuItemStyle {
  const resolvedStyle = createPaletteItemStyle(
    readItemStyleSettings(values),
    readPaletteColor(values, "primaryColor"),
    readPaletteColor(values, "secondaryColor"),
    (background, overlay) => {
      const color = parseHexColor(overlay ?? background);
      if (!color) throw new TypeError("Invalid palette background color");
      return color;
    },
    values.colorScheme === "dark" || (values.colorScheme === "auto" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
      ? "dark" : "light"
  );
  if (resolvedStyle.background && !resolvedStyle.color) {
    resolvedStyle.color = contrastText(resolvedStyle.background);
  }
  if (resolvedStyle.hoverBackground && !resolvedStyle.hoverColor) {
    resolvedStyle.hoverColor = contrastText(resolvedStyle.hoverBackground);
  }
  return resolvedStyle;
}

function settingsToOptions(values: FormValues): Partial<ContextMenuBuilderOptions> {
  const theme = values.theme;
  const size = values.size;
  const radius = readRadius(values.radius);
  if (!isOneOf(theme, ["none", "default", "glass"])) {
    throw new TypeError("Invalid menu theme setting");
  }
  if (!isMenuSize(size)) throw new TypeError("Invalid menu size setting");
  const resolvedStyle = resolveSettingsStyle(values);
  const opacity = values.backgroundOpacityDefault;
  if (values.background === "" && typeof opacity === "number" && opacity < 1) {
    const background = parseHexColor(resolvedStyle.background ?? "");
    if (!background) throw new TypeError("Invalid calculated background color");
    resolvedStyle.background = `rgba(${background.join(", ")}, ${opacity})`;
  }
  const options: Partial<ContextMenuBuilderOptions> = {
    theme,
    size,
    ...(radius === undefined ? {} : { radius: `${radius}rem` }),
    ...(typeof values.truncateLabels === "boolean"
      ? { wrapLabels: !values.truncateLabels }
      : {}),
    ...(typeof values.closeOnMouseLeave === "boolean"
      ? { closeOnMouseLeave: values.closeOnMouseLeave }
      : {}),
    ...(Object.keys(resolvedStyle).length
      ? { itemStyle: resolvedStyle }
      : {})
  };
  return options;
}

function updatePreferenceSettings(
  preferences: DemoPreferences,
  values: FormValues
): void {
  const options = settingsToOptions(values);
  if (!isMenuSize(options.size)) {
    throw new TypeError("Invalid global menu size");
  }
  const theme = values.theme;
  if (!isOneOf(theme, ["none", "default", "glass"])) {
    throw new TypeError("Invalid global menu theme");
  }
  if (typeof options.wrapLabels !== "boolean" ||
    typeof options.closeOnMouseLeave !== "boolean") {
    throw new TypeError("Invalid global menu behavior");
  }
  preferences.menuTheme = theme;
  preferences.menuSize = options.size;
  preferences.menuRadius = readRadius(values.radius);
  preferences.wrapLabels = options.wrapLabels;
  preferences.closeOnMouseLeave = options.closeOnMouseLeave;
  preferences.primaryColor = values.primaryColorEnabled === true
    ? readPaletteColor(values, "primaryColor") : undefined;
  preferences.secondaryColor = values.secondaryColorEnabled === true
    ? readPaletteColor(values, "secondaryColor") : undefined;
  const style = readItemStyleSettings(values);
  preferences.itemStyle = Object.keys(style).length > 0 ? style : undefined;
}

function setSettingsFormValues(
  form: HTMLFormElement,
  values: FormValues
): void {
  for (const [name, value] of Object.entries(values)) {
    setSettingsFormValue(form, values, name, value);
  }
}

function setSettingsFormValue(
  form: HTMLFormElement,
  values: FormValues,
  name: string,
  value: FormValues[string]
): void {
  const control = form.elements.namedItem(name);
  if (control instanceof HTMLInputElement && control.type === "checkbox") {
    control.checked = value === true;
    return;
  }
  if (control instanceof HTMLInputElement && control.type === "text" &&
    styleColorKeys.some((key) => key === name)) {
    setColorFormValue(form, control, values, name, value);
    return;
  }
  if (control instanceof HTMLInputElement ||
    control instanceof HTMLSelectElement ||
    control instanceof HTMLTextAreaElement) {
    control.value = value === undefined ? "" : String(value);
  }
}

function setColorFormValue(
  form: HTMLFormElement,
  input: HTMLInputElement,
  values: FormValues,
  name: string,
  value: FormValues[string]
): void {
  input.value = String(value);
  const effective = values[`${name}Default`];
  if (typeof effective !== "string") {
    throw new TypeError(`Missing calculated ${name} color`);
  }
  input.placeholder = effective;
  const picker = form.elements.namedItem(`${name}Picker`);
  if (picker instanceof HTMLInputElement) picker.value = effective;
}

function createSettingsForm(
  host: HTMLElement,
  initialValues: FormValues,
  colorScheme: DemoScheme,
  onChange: (values: FormValues) => FormValues
): SettingsFormHandle {
  let values = initialValues;
  const form = renderForm(
    host, createSettingsFormConfig(values), { colorScheme }
  );
  form.classList.add("demo-settings-form-content");
  const setValues = (next: FormValues) => {
    values = next;
    setSettingsFormValues(form, values);
  };
  const handleChange = (event: Event) => {
    if (!form.reportValidity()) return;
    const next = { ...values, ...readForm(form) };
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      const key = styleColorKeys.find((name) =>
        target.name === name || target.name === `${name}Picker`
      );
      if (key) {
        next[key] = target.value;
      } else if (target.type === "color") {
        next[`${target.name}Enabled`] = true;
      }
    }
    setValues(onChange(next));
  };
  const handleReset = (event: Event) => {
    if (!(event instanceof CustomEvent) || !isRecord(event.detail) ||
      event.detail.action !== "resetColor" ||
      typeof event.detail.name !== "string") return;
    const name = event.detail.name;
    const key = styleColorKeys.some((key) => key === name)
      ? name : `${name}Enabled`;
    setValues(onChange({ ...values, [key]: key === name ? "" : false }));
  };
  const handleClear = (event: Event) => {
    if (!(event.target instanceof HTMLElement) ||
      !event.target.closest('[name="clearAdvancedColors"]')) return;
    const next = { ...values };
    for (const key of styleColorKeys) next[key] = "";
    setValues(onChange(next));
  };
  host.addEventListener("change", handleChange, true);
  host.addEventListener("jdf-service-action", handleReset);
  host.addEventListener("click", handleClear);
  setValues(values);
  return {
    form,
    setValues,
    destroy() {
      host.removeEventListener("change", handleChange, true);
      host.removeEventListener("jdf-service-action", handleReset);
      host.removeEventListener("click", handleClear);
      destroyForm(form);
    }
  };
}

function createSearchableSelector(
  host: HTMLElement,
  label: string,
  fieldName: string,
  options: PresetSummary[],
  selectedId: string,
  colorScheme: DemoScheme,
  onChange: (id: string) => void,
  onReset?: () => void
): PresetSelectorHandle {
  const catalogUrl = URL.createObjectURL(new Blob(
    [JSON.stringify({
      results: options.map((option) => ({
        id: option.id,
        title: option.title,
        subtitle: `${option.category} · ${option.description}`
      }))
    })],
    { type: "application/json" }
  ));
  let form: HTMLFormElement | undefined;
  const createConfig = (value: string): FormConfig => ({
    fields: [
      {
        type: "field",
        inputType: "selectapi",
        name: fieldName,
        label,
        placeholder: `Search and select a ${label.toLowerCase()}`,
        url: catalogUrl,
        listPath: "results",
        valuePath: "id",
        displayPath: "title",
        hintPath: "subtitle",
        optionDisplay: "stacked",
        selectedDisplay: "stacked",
        services: onReset ? [{
          type: "button",
          name: "resetPreset",
          title: "Reset preset",
          position: "left",
          icon: { text: "↻" }
        }] : [],
        search: true,
        value
      }
    ]
  });
  const handleChange = () => {
    if (!form) return;
    const value = readForm(form)[fieldName];
    if (typeof value === "string" && value && value !== selectedId) {
      selectedId = value;
      onChange(value);
    }
  };
  host.addEventListener("change", handleChange, true);
  const handleReset = (event: Event) => {
    if (event.target instanceof HTMLElement &&
      event.target.dataset.fieldServiceAction === "resetPreset") onReset?.();
  };
  host.addEventListener("jdf-service-action", handleReset);
  const mount = (value: string) => {
    if (form) destroyForm(form);
    form = renderForm(host, createConfig(value), { colorScheme });
  };
  mount(selectedId);
  return {
    setValue(value) {
      if (value !== selectedId) {
        selectedId = value;
        mount(value);
      }
    },
    destroy() {
      host.removeEventListener("change", handleChange, true);
      host.removeEventListener("jdf-service-action", handleReset);
      if (form) destroyForm(form);
      form = undefined;
      URL.revokeObjectURL(catalogUrl);
    }
  };
}

function createFrameworkSelector(
  host: HTMLElement,
  selectedId: DemoFramework,
  colorScheme: DemoScheme,
  onChange: (framework: DemoFramework) => void
): PresetSelectorHandle {
  return createSearchableSelector(
    host,
    "Framework",
    "framework",
    frameworks,
    selectedId,
    colorScheme,
    (value) => {
      if (!isOneOf(value, ["vanilla", "vanilla-classic", "react", "vue"])) {
        throw new TypeError("Invalid demo framework");
      }
      onChange(value);
    }
  );
}

export function initializeDemoShell(): {
  settingsButton: HTMLButtonElement;
  getBuilderOptions(): Partial<ContextMenuBuilderOptions>;
  createSelector(
    host: HTMLElement,
    label: string,
    options: PresetSummary[],
    selectedId: string,
    onChange: (id: string) => void,
    onReset?: () => void
  ): PresetSelectorHandle;
  createFrameworkSelector(
    host: HTMLElement,
    selectedId: DemoFramework,
    onChange: (framework: DemoFramework) => void
  ): PresetSelectorHandle;
  setWorkspaceEnabled(enabled: boolean): void;
  showWorkspacePanel(panel: WorkspacePanel): void;
} {
  const preferences = readPreferences();
  let settingsForm: SettingsFormHandle | undefined;

  const header = document.createElement("header");
  header.className = "demo-header";
  header.innerHTML = `
    <div class="demo-header-inner">
      <a class="demo-brand" href="./index.html" aria-label="js-contextmenu presets">
        <span class="demo-brand-mark" aria-hidden="true">J</span>
        <span class="demo-brand-copy"><strong>js-contextmenu</strong><small>Interactive lab</small></span>
      </a>
      <div class="demo-header-spacer"></div>
      <div class="demo-header-controls">
        <div class="demo-selectors">
          <div class="demo-component-select-host"></div>
          <div class="demo-framework-select-host"></div>
        </div>
        <button class="demo-scheme-toggle" type="button"
          data-demo-scheme-toggle aria-label="Switch to dark interface"
          title="Switch to dark interface" data-demo-scheme="auto">${iconMarkup.auto}</button>
      </div>
    </div>`;

  const settingsButton = document.createElement("button");
  settingsButton.className = "demo-control demo-settings-toggle";
  settingsButton.type = "button";
  settingsButton.innerHTML = `${iconMarkup.settings}<span>Global options</span>`;
  settingsButton.setAttribute("aria-controls", "demo-settings");
  settingsButton.setAttribute("aria-expanded", "false");

  const workspaceSwitch = document.createElement("nav");
  workspaceSwitch.className = "demo-workspace-switch demo-segmented-switch";
  workspaceSwitch.setAttribute("aria-label", "Workspace layout");
  workspaceSwitch.innerHTML = `
    <button type="button" data-demo-view="builder" data-demo-lock="open"
      aria-pressed="false">${iconMarkup.lockOpen}<span>Builder</span></button>
    <button type="button" data-demo-view="playground" data-demo-lock="closed"
      aria-pressed="true">${iconMarkup.lockClosed}<span>Playground</span></button>
    <button type="button" data-demo-view="code" data-demo-lock="open"
      aria-pressed="false">${iconMarkup.lockOpen}<span>${workspaceLabels.code}</span></button>`;

  const backdrop = document.createElement("button");
  backdrop.className = "demo-settings-backdrop";
  backdrop.type = "button";
  backdrop.tabIndex = -1;
  backdrop.setAttribute("aria-label", "Close global options");
  backdrop.hidden = true;

  const drawer = document.createElement("aside");
  drawer.className = "demo-settings-drawer";
  drawer.id = "demo-settings";
  drawer.setAttribute("aria-label", "Global demo options");
  drawer.hidden = true;
  drawer.innerHTML = `
    <div class="demo-drawer-heading">
      <div><p class="demo-eyebrow">Workspace</p><h2>Global options</h2></div>
      <button class="demo-icon-button" type="button" aria-label="Close global options">×</button>
    </div>
    <p class="demo-drawer-intro">Shared defaults. Component settings take priority.</p>
    <div class="demo-settings-form"></div>
    <div class="demo-preset-settings-host"></div>`;

  document.body.classList.add("jscm-demo");
  document.body.prepend(header, backdrop, drawer);
  const presetContent = document.querySelector(".demo-preset-content");
  if (presetContent instanceof HTMLElement) {
    presetContent.insertAdjacentElement("beforebegin", workspaceSwitch);
  }
  const presetControls = document.querySelector("#preset-controls");
  const presetSettingsHost = drawer.querySelector(".demo-preset-settings-host");
  if (
    presetControls instanceof HTMLElement &&
    presetSettingsHost instanceof HTMLElement
  ) {
    presetSettingsHost.append(presetControls);
  }

  const formHost = requireElement(
    drawer.querySelector<HTMLElement>(".demo-settings-form")
  );
  const closeButton = requireElement(
    drawer.querySelector<HTMLButtonElement>(".demo-icon-button")
  );
  const schemeMedia = window.matchMedia("(prefers-color-scheme: dark)");

  function nextInterfaceScheme(scheme: DemoScheme): DemoScheme {
    const systemScheme = schemeMedia.matches ? "dark" : "light";
    if (scheme === "auto") {
      return systemScheme === "dark" ? "light" : "dark";
    }
    if (scheme === systemScheme) return "auto";
    return systemScheme;
  }

  function renderSchemeToggle(scheme: DemoScheme): void {
    const toggle = requireElement(
      header.querySelector<HTMLButtonElement>(
        "[data-demo-scheme-toggle]"
      )
    );
    const isDark = scheme === "auto" ? schemeMedia.matches : scheme === "dark";
    const nextScheme = nextInterfaceScheme(scheme);
    const nextLabel =
      nextScheme === "auto"
        ? "Switch to automatic interface mode"
        : `Switch to ${nextScheme} interface`;
    toggle.innerHTML =
      scheme === "auto" ? iconMarkup.auto : isDark ? iconMarkup.moon : iconMarkup.sun;
    toggle.dataset.demoScheme = scheme;
    toggle.setAttribute("aria-label", nextLabel);
    toggle.title = nextLabel;
  }

  function applyInterfaceScheme(scheme: DemoScheme): void {
    preferences.demoScheme = scheme;
    document.documentElement.dataset.demoScheme = scheme;
    renderSchemeToggle(scheme);
    if (settingsForm) {
      settingsForm.form.dataset.jdfColorScheme = scheme;
      settingsForm.setValues(getSettingsFormValues(preferences));
    }
    document.dispatchEvent(
      new CustomEvent("jscm-demo:schemechange", { detail: scheme })
    );
    savePreferences(preferences);
  }

  function dispatchDefaultsChange(): void {
    const formValues = getSettingsFormValues(preferences);
    document.dispatchEvent(
      new CustomEvent("jscm-demo:defaultschange", {
        detail: {
          colorScheme: preferences.demoScheme ?? "auto",
          ...settingsToOptions(formValues),
          formValues
        }
      })
    );
  }

  function updateWorkspaceView(view: DemoView): void {
    preferences.view = view;
    document.documentElement.dataset.demoView = view;
    const visible = viewPanels(view);
    for (const button of workspaceSwitch.querySelectorAll<HTMLButtonElement>("[data-demo-view]")) {
      const panel = button.dataset.demoView;
      if (!panel || !isOneOf(panel, ["builder", "playground", "code"])) {
        throw new TypeError("Invalid workspace panel control");
      }
      const isActive = visible.has(panel);
      button.setAttribute("aria-pressed", String(isActive));
      button.dataset.demoLock = isActive ? "closed" : "open";
      const label = workspaceLabels[panel];
      button.setAttribute(
        "aria-label",
        `${isActive ? "Deactivate" : "Activate"} ${label}`
      );
      button.innerHTML = `${
        isActive ? iconMarkup.lockClosed : iconMarkup.lockOpen
      }<span>${label}</span>`;
    }
    savePreferences(preferences);
  }

  function closeSettings(): void {
    drawer.hidden = true;
    backdrop.hidden = true;
    settingsButton.setAttribute("aria-expanded", "false");
    settingsButton.focus({ preventScroll: true });
  }

  function openSettings(): void {
    drawer.hidden = false;
    backdrop.hidden = false;
    settingsButton.setAttribute("aria-expanded", "true");
    closeButton.focus();
  }

  function renderSettingsForm(): void {
    settingsForm?.destroy();
    settingsForm = createSettingsForm(
      formHost,
      getSettingsFormValues(preferences),
      preferences.demoScheme ?? "auto",
      (values) => {
        updatePreferenceSettings(preferences, values);
        savePreferences(preferences);
        dispatchDefaultsChange();
        return getSettingsFormValues(preferences);
      }
    );
  }

  applyInterfaceScheme(preferences.demoScheme ?? "auto");
  schemeMedia.addEventListener("change", () => {
    if (preferences.demoScheme === "auto") {
      renderSchemeToggle("auto");
      settingsForm?.setValues(getSettingsFormValues(preferences));
      dispatchDefaultsChange();
    }
  });
  renderSettingsForm();

  const schemeToggle = requireElement(
    header.querySelector<HTMLButtonElement>(
      "[data-demo-scheme-toggle]"
    )
  );
  schemeToggle.addEventListener("click", () => {
    applyInterfaceScheme(
      nextInterfaceScheme(preferences.demoScheme ?? "auto")
    );
  });
  for (const button of workspaceSwitch.querySelectorAll<HTMLButtonElement>("[data-demo-view]")) {
    button.addEventListener("click", () => {
      const panel = button.dataset.demoView;
      if (!panel || !isOneOf(panel, ["builder", "playground", "code"])) {
        throw new TypeError("Invalid workspace panel");
      }
      const panels = viewPanels(preferences.view ?? "playground");
      if (panels.has(panel)) panels.delete(panel);
      else panels.add(panel);
      updateWorkspaceView(workspaceView(panels));
    });
  }
  settingsButton.addEventListener("click", () => {
    if (drawer.hidden) openSettings();
    else closeSettings();
  });
  closeButton.addEventListener("click", closeSettings);
  backdrop.addEventListener("click", closeSettings);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !drawer.hidden) closeSettings();
  });

  const hasBuilder = document.querySelector("#builder") !== null;
  workspaceSwitch.hidden = !hasBuilder;
  if (hasBuilder) {
    updateWorkspaceView(preferences.view ?? "playground");
  } else {
    document.documentElement.dataset.demoView = preferences.view ?? "playground";
  }

  return {
    settingsButton,
    getBuilderOptions() {
      return {
        colorScheme: preferences.demoScheme ?? "auto",
        ...settingsToOptions(getSettingsFormValues(preferences))
      };
    },
    createSelector(host, label, options, selectedId, onChange, onReset) {
      return createSearchableSelector(
        host,
        label,
        label.toLowerCase(),
        options,
        selectedId,
        preferences.demoScheme ?? "auto",
        onChange,
        onReset
      );
    },
    createFrameworkSelector(host, selectedId, onChange) {
      return createFrameworkSelector(
        host,
        selectedId,
        preferences.demoScheme ?? "auto",
        onChange
      );
    },
    setWorkspaceEnabled(enabled) {
      workspaceSwitch.hidden = !enabled;
    },
    showWorkspacePanel(panel) {
      const panels = viewPanels(preferences.view ?? "playground");
      panels.add(panel);
      updateWorkspaceView(workspaceView(panels));
    }
  };
}
