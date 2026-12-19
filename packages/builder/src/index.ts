import { createContextMenu, escapeText } from "@octolo/js-overlay";
import { destroyForm, renderForm } from "@octolo/js-dynamic-form";
import type { FormConfig } from "@octolo/js-dynamic-form";
import type {
  ColorScheme,
  ContextMenu,
  ElementAppearance,
  MenuBadge,
  MenuItem,
  MenuItemStyle,
  MenuSize,
  MenuTheme,
  PublicRowIcon,
  LayoutOptions,
  SerializableContent,
  PublicContentItem
} from "@octolo/js-overlay";
import {
  cloneItems,
  emptyBlock,
  emptyHeading,
  emptyItem,
  emptySeparator,
  emptyTrigger,
  findItem,
  findTriggerHost,
  moveItem,
  readIconFields,
  removeItem,
  renderTree,
  toPublic,
  writeIcon
} from "./model.ts";
import {
  appearanceColorPreset,
  appearanceColorPresets,
  appearancePresetRadiusPx,
  appearancePresetRadiusRem,
  matchAppearanceColorPreset
} from "./appearance-presets.ts";
import type { AppearanceColorPreset } from "./appearance-presets.ts";
import {
  createPaletteItemStyle,
  contrastRatio,
  contrastingColor,
  mixColor,
  parseHexColor,
  toHex
} from "./palette.ts";
import type { RGB } from "./palette.ts";
import type {
  BuilderAddKind,
  ContextMenuBuilder,
  ContentBuilder,
  ContextMenuBuilderOptions,
  ContextMenuBuilderTheme,
  EditableActionItem,
  EditableCommand,
  EditableItem,
  PublicMenuItem,
  TriggerKind
} from "./types.ts";

export type {
  AppearanceOverrides,
  BuilderAddKind,
  ColorScheme,
  ContextMenuBuilder,
  ContentBuilder,
  ContextMenuBuilderOptions,
  ContextMenuBuilderTheme,
  MenuItemStyle,
  MenuSize,
  MenuTheme,
  PublicMenuItem,
  TriggerKind
} from "./types.ts";
export { contrastRatio, contrastingColor, mixColor, parseHexColor, toHex };
export type { RGB } from "./palette.ts";
export {
  appearanceColorPreset,
  appearanceColorPresets,
  appearancePresetRadiusPx,
  appearancePresetRadiusRem,
  matchAppearanceColorPreset
};
export type { AppearanceColorPreset };

const DEFAULT_THEMES: ContextMenuBuilderTheme[] = [
  { value: "none", label: "No theme" },
  { value: "default", label: "Default" },
  { value: "glass", label: "Glass" }
];

function query(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector(selector);
  if (!(found instanceof HTMLElement)) throw new TypeError(`Missing ${selector}`);
  return found;
}

function formInput(form: HTMLFormElement, name: string): HTMLInputElement {
  const input = form.elements.namedItem(name);
  if (!(input instanceof HTMLInputElement)) {
    throw new TypeError(`Missing ${name} input`);
  }
  return input;
}

function formSelect(form: HTMLFormElement, name: string): HTMLSelectElement {
  const select = form.elements.namedItem(name);
  if (!(select instanceof HTMLSelectElement)) {
    throw new TypeError(`Missing ${name} select`);
  }
  return select;
}

function formLabel(form: HTMLFormElement): HTMLInputElement | HTMLTextAreaElement {
  const input = form.elements.namedItem("label");
  if (!(input instanceof HTMLInputElement ||
    input instanceof HTMLTextAreaElement)) {
    throw new TypeError("Missing label input");
  }
  return input;
}

function queryInput(root: ParentNode, selector: string): HTMLInputElement {
  const input = query(root, selector);
  if (!(input instanceof HTMLInputElement)) {
    throw new TypeError(`Missing ${selector} input`);
  }
  return input;
}

function querySelect(root: ParentNode, selector: string): HTMLSelectElement {
  const select = query(root, selector);
  if (!(select instanceof HTMLSelectElement)) {
    throw new TypeError(`Missing ${selector} select`);
  }
  return select;
}

function formText(data: FormData, name: string): string {
  return String(data.get(name) ?? "").trim();
}

function externalContentFields(data: FormData): { content?: SerializableContent } {
  const format = data.get("contentFormat");
  const text = String(data.get("externalContent") ?? "");
  if (format === "text") return { content: text };
  if (format === "html") return { content: { html: text } };
  return {};
}

const styleColorNames = [
  "background", "borderColor", "color", "hoverBackground", "hoverColor"
] as const;

function isStyleColor(name: string): name is typeof styleColorNames[number] {
  return styleColorNames.some((key) => key === name);
}

function createInlineActionRow(
  action: PublicRowIcon | undefined,
  contentMode: boolean
): HTMLFieldSetElement {
  const icon = readIconFields(action?.icon);
  const interactive = action?.name !== undefined;
  const row = document.createElement("fieldset");
  row.dataset.inlineAction = "true";
  row.innerHTML = inlineActionMarkup(action, icon, interactive, contentMode);
  const actionOptions = row.querySelector("fieldset");
  const name = queryInput(row, "[data-inline-name]");
  if (!actionOptions) throw new TypeError("Missing icon action options");
  name.addEventListener("input", () => {
    actionOptions.hidden = !name.value.trim();
    actionOptions.disabled = actionOptions.hidden;
  });
  return row;
}

function inlineActionMarkup(
  action: PublicRowIcon | undefined,
  icon: ReturnType<typeof readIconFields>,
  interactive: boolean,
  contentMode: boolean
): string {
  const interactiveAction = action && action.name !== undefined
    ? action : undefined;
  const position = action?.position ?? (interactive ? "right" : "left");
  const closeTarget = contentMode ? "overlay" : "menu";
  const optionsState = interactive ? "" : " hidden disabled";
  const actionLabel = interactiveAction?.label ?? "";
  const disabledState = interactiveAction?.disabled ? " checked" : "";
  const showLabelState = interactiveAction?.showLabel ? " checked" : "";
  const closeState = interactiveAction?.closeOnActivate ? " checked" : "";
  return `<legend>Icon</legend>
    <label>Symbol<input data-inline-icon-text type="text" value="${escapeText(icon.text)}"></label>
    <label>CSS class<input data-inline-icon-class type="text" value="${escapeText(icon.className)}"></label>
    <label>Position<select data-inline-position>
      <option value="left"${position === "left" ? " selected" : ""}>Before text</option>
      <option value="right"${position === "right" ? " selected" : ""}>After text</option>
    </select></label>
    <label>Action name (optional)<input data-inline-name type="text" value="${escapeText(action?.name ?? "")}"></label>
    <fieldset data-icon-action-options${optionsState}>
      <legend>Action options</legend>
      <label>Accessible label<input data-inline-label type="text" value="${escapeText(actionLabel)}"></label>
      <label class="jsob-switch"><input data-inline-disabled type="checkbox"${disabledState}> Disabled</label>
      <label class="jsob-switch"><input data-inline-show-label type="checkbox"${showLabelState}> Show button label</label>
      <label class="jsob-switch"><input data-inline-close type="checkbox"${closeState}> Close ${closeTarget} on activation</label>
    </fieldset>
    <button type="button" data-remove-inline-action>Remove icon</button>`;
}

function validateColorInput(input: HTMLInputElement, hexOnly = false): boolean {
  const value = input.value.trim();
  const valid = !value || (hexOnly
    ? parseHexColor(value) !== undefined
    : CSS.supports("color", value));
  const message = hexOnly
    ? "Enter a hex color such as #2979ff." : "Enter a valid CSS color.";
  input.setCustomValidity(valid ? "" : message);
  if (!valid) input.reportValidity();
  return valid;
}

function pixelColor(pixel: Uint8ClampedArray): RGB {
  const [red, green, blue] = pixel;
  if (red === undefined || green === undefined || blue === undefined) {
    throw new Error("Unable to read palette background");
  }
  return [red, green, blue];
}

function validateRequiredInputs(inputs: HTMLInputElement[]): boolean {
  for (const input of inputs) {
    const valid = Boolean(input.value.trim());
    input.setCustomValidity(valid ? "" : "This field is required.");
    if (valid) continue;
    input.reportValidity();
    return false;
  }
  return true;
}

type EditableLeaf = Exclude<
  EditableItem, { type: "heading" | "separator" | "block" }
>;

function normalizeScheme(value: unknown): ColorScheme {
  return value === "light" || value === "dark" ? value : "auto";
}

function normalizeSize(value: unknown): MenuSize {
  return value === "small" || value === "large" ? value : "normal";
}

function normalizeTheme(value: unknown): string {
  return typeof value === "string" && value.length > 0 ? value : "default";
}

function safeHref(value: unknown): string {
  const text = String(value ?? "").trim();
  if (!text || /^[\s\u0000]*(javascript|vbscript|data):/i.test(text)) return "";
  return text;
}

function structureHeading(options: ContextMenuBuilderOptions, name: string): string {
  const href = safeHref(options.structureTitleHref);
  const title = escapeText(options.structureTitle || name);
  if (href) {
    return `<h2><a href="${escapeText(href)}" title="Back to presets">‹ ${title}</a></h2>`;
  }
  return `<h2>${title}</h2>`;
}

function themeOptions(themes: ContextMenuBuilderTheme[], selected: string): string {
  return themes
    .map((theme) => {
      const current = theme.value === selected ? " selected" : "";
      return `<option value="${escapeText(theme.value)}"${current}>${escapeText(theme.label)}</option>`;
    })
    .join("");
}

function sizeOptions(selected: MenuSize): string {
  return [
    { value: "large", label: "Large" },
    { value: "normal", label: "Normal" },
    { value: "small", label: "Small" }
  ]
    .map((size) => {
      const current = size.value === selected ? " selected" : "";
      return `<option value="${size.value}"${current}>${size.label}</option>`;
    })
    .join("");
}

function schemeButtons(selected: ColorScheme): string {
  return [
    { value: "auto", label: "Automatic" },
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" }
  ]
    .map((scheme) => {
      const checked = scheme.value === selected ? " checked" : "";
      return `<label><input type="radio" name="colorScheme" value="${scheme.value}"${checked}> ${scheme.label}</label>`;
    })
    .join("");
}

function colorControl(label: string, name: string, value = "", placeholder = "Default"): string {
  return `<label>${label}<span class="jsob-color-control">
    <input type="text" name="${name}" value="${escapeText(value)}" placeholder="${placeholder}" aria-label="${label}">
    <input type="color" data-color-for="${name}" aria-label="Choose ${label.toLowerCase()}">
  </span></label>`;
}

function surfaceColorControl(
  label: string,
  name: typeof styleColorNames[number],
  style: MenuItemStyle,
  placeholder = "Theme default"
): string {
  return `<div class="jsob-surface-color" data-surface-color="${name}">
    ${colorControl(label, name, style[name], placeholder)}
  </div>`;
}

function colorPresetOptions(selected: string): string {
  return [
    `<option value=""${selected === "" ? " selected" : ""}>Custom / none</option>`,
    ...appearanceColorPresets.map((preset) =>
      `<option value="${escapeText(preset.id)}"${
        selected === preset.id ? " selected" : ""
      }>${escapeText(preset.title)}</option>`
    )
  ].join("");
}

function itemStyleControls(
  style: MenuItemStyle,
  selectedPreset = ""
): string {
  const checked = (value?: boolean) => value ? " checked" : "";
  return `<fieldset data-item-style>
    <legend>Item style</legend>
    <div class="jsob-theme-controls jsob-color-preset">
      <label>Color preset<select name="colorPreset" data-color-preset
        aria-label="Color preset">${colorPresetOptions(selectedPreset)}</select></label>
    </div>
    <div class="jsob-style-flags">
      <label><input type="checkbox" name="bold"${checked(style.bold)}> Bold</label>
      <label><input type="checkbox" name="italic"${checked(style.italic)}> Italic</label>
      <label><input type="checkbox" name="underline"${checked(style.underline)}> Underline</label>
    </div>
    <div class="jsob-theme-controls">
      ${colorControl("Primary color", "primaryColor", "", "#rrggbb")}
      ${colorControl("Secondary color", "secondaryColor", "", "#rrggbb")}
    </div>
    <small>The primary color is the menu background; the secondary influences the text and accents. Either color can be used alone.</small>
    <div class="jsob-theme-controls jsob-surface-colors">
      ${surfaceColorControl("Background", "background", style)}
      ${surfaceColorControl("Border and separator", "borderColor", style)}
      ${surfaceColorControl("Text color", "color", style)}
      ${surfaceColorControl("Hover background", "hoverBackground", style)}
      ${surfaceColorControl("Hover text color", "hoverColor", style)}
    </div>
    <small>Color may be empty. Glass and default themes own surface opacity and blur.</small>
  </fieldset>`;
}

function appearanceFlagsConfig(): FormConfig {
  const flags = [
    ["truncateLabels", "Truncate titles and subtitles"],
    ["closeOnMouseLeave", "Close when pointer leaves menu"],
    ["bold", "Bold"],
    ["italic", "Italic"],
    ["underline", "Underline"]
  ] as const;
  return {
    fields: [{
      type: "row",
      class: "jdf-fit",
      fields: flags.map(([name, label]) => ({
        type: "field",
        inputType: "checkbox",
        name,
        label,
        hideLabel: true
      }))
    }]
  };
}

function appearanceFlagInput(root: ParentNode, name: string): HTMLInputElement | null {
  const input = root.querySelector(`[data-appearance-flags] input[name="${name}"]`);
  return input instanceof HTMLInputElement ? input : null;
}

function appearanceOverridesPanel(): string {
  const themeOptions = ([
    ["", "Default"], ["none", "No theme"], ["default", "Default"],
    ["glass", "Glass"]
  ] as const).map(([value, label]) =>
    `<option value="${escapeText(value)}">${escapeText(label)}</option>`
  ).join("");
  const sizeOptionsHtml = ([
    ["", "Default"], ["small", "Small"], ["normal", "Normal"],
    ["large", "Large"]
  ] as const).map(([value, label]) =>
    `<option value="${escapeText(value)}">${escapeText(label)}</option>`
  ).join("");
  const colorFields = ([
    ["background", "Background"],
    ["borderColor", "Border"],
    ["color", "Text"],
    ["hoverBackground", "Hover background"],
    ["hoverColor", "Hover text"]
  ] as const).map(([name, label]) => `
    <label>${label}
      <span class="jsob-color-control">
        <input type="text" data-appearance-style="${name}"
          aria-label="Override ${label.toLowerCase()}"
          placeholder="Default" spellcheck="false">
        <input type="color" data-color-for="appearance-${name}"
          aria-label="Choose ${label.toLowerCase()}">
      </span>
    </label>`).join("");
  return `
        <div class="jsob-editor-panel" data-editor-panel="appearance" data-appearance-overrides hidden>
          <p class="jsob-appearance-hint">
            These settings apply to this element only. Leave a field empty to keep its current look.
          </p>
          <section class="jsob-editor-section">
            <h3>Colors</h3>
            <div class="jsob-editor-grid">${colorFields}</div>
          </section>
          <section class="jsob-editor-section">
            <h3>Appearance</h3>
            <div class="jsob-editor-grid">
              <label>Theme
                <select data-appearance="theme" aria-label="Override theme">${themeOptions}</select>
              </label>
              <label>Size
                <select data-appearance="size" aria-label="Override size">${sizeOptionsHtml}</select>
              </label>
              <label>Radius (px)
                <input type="number" data-appearance="radius" min="0" step="1"
                  aria-label="Override radius" placeholder="Default">
              </label>
              <label>Border (px)
                <input type="number" data-appearance-style="borderWidth" min="0" step="1"
                  aria-label="Override border width" placeholder="Default">
              </label>
              <label>Padding
                <input type="text" data-appearance="padding" spellcheck="false"
                  aria-label="Padding" placeholder="0.75rem 1rem">
              </label>
              <label>Margin
                <input type="text" data-appearance="margin" spellcheck="false"
                  aria-label="Margin" placeholder="0.5rem 0">
              </label>
            </div>
          </section>
          <section class="jsob-editor-section">
            <h3>Text</h3>
            <div class="jsob-appearance-flags" data-appearance-flags></div>
          </section>
        </div>`;
}

function shell(
  options: ContextMenuBuilderOptions,
  name: string,
  appearance: { theme: string; size: MenuSize; colorScheme: ColorScheme }
): string {
  const themes = options.themes?.length ? options.themes : DEFAULT_THEMES;
  const hint = escapeText(
    options.previewHint ?? "Right-click in this area to test the menu."
  );
  const schemeAttr =
    appearance.colorScheme === "auto"
      ? ""
      : ` data-jso-color-scheme="${appearance.colorScheme}"`;
  const appearanceTab = true;
  return `<div class="jsob"${schemeAttr}${options.preview === false ? ' data-preview-disabled' : ""}>
  <div class="jsob-layout">
    <div class="jsob-section-heading jsob-structure-heading">${structureHeading(options, name)}</div>
    <div class="jsob-section-heading jsob-preview-heading">
      <h2>Preview</h2>
      <span class="jsob-preview-name" data-preview-name>${escapeText(name)}</span>
    </div>
    <div class="jsob-preview-bar jsob-theme-bar" data-theme-bar>
      <fieldset>
        <legend>Mode</legend>
        <div class="jsob-scheme">${schemeButtons(appearance.colorScheme)}</div>
      </fieldset>
      <div class="jsob-theme-controls">
        <label>Theme<select name="theme" data-theme>${themeOptions(themes, appearance.theme)}</select></label>
        <label>Size<select name="size" data-size>${sizeOptions(appearance.size)}</select></label>
        <label>Radius<input type="text" name="radius" data-radius value="${escapeText(options.radius ?? "")}" placeholder="Size default" aria-label="Menu border radius"></label>
      </div>
      <div class="jsob-style-flags jsob-wrap-control">
        <label><input type="checkbox" name="wrapLabels" data-wrap-labels${options.wrapLabels ? " checked" : ""}> Wrap long labels</label>
        <label><input type="checkbox" name="closeOnMouseLeave" data-close-on-mouse-leave${options.closeOnMouseLeave !== false ? " checked" : ""}> Close when pointer leaves menu</label>
      </div>
      ${itemStyleControls(
        options.itemStyle ?? {},
        matchAppearanceColorPreset({
          theme: appearance.theme,
          radius: options.radius,
          itemStyle: options.itemStyle
        })
      )}
    </div>
    <div class="jsob-preview-bar jsob-notes">
      <p>The left panel edits the structure. The preview applies the theme, color scheme, size and radius. The JSON configuration is at the bottom of the page.</p>
    </div>
    <div class="jsob-structure" data-tree></div>
    <div class="jsob-preview-column">
      <section class="jsob-preview-panel" data-preview tabindex="0">
        <strong>Test area</strong>
        <p>${hint}</p>
        ${options.previewDropdown ? '<button type="button" data-preview-dropdown>Open dropdown <span aria-hidden="true">▾</span></button>' : ""}
        ${options.previewDropdown ? "" : '<button type="button" data-preview-menu-trigger><span aria-hidden="true">☰</span> Open menu</button>'}
        <p class="jsob-log" data-log></p>
      </section>
      <details>
        <summary>Menu data</summary>
        <pre class="jsob-json" data-form-json></pre>
      </details>
    </div>
  </div>
  <details>
    <summary>Configuration JSON</summary>
    <pre class="jsob-json" data-json></pre>
  </details>
  <details>
    <summary>Menu options JSON</summary>
    <pre class="jsob-json" data-options-json></pre>
  </details>
  <dialog class="jsob-dialog" data-dialog>
    <form method="dialog" data-editor>
      <header class="jsob-dialog-header">
        <h2 data-editor-title>Item</h2>
        <p data-editor-intro>Configure the content and behavior of this item.</p>
        <div class="jsob-scheme jsob-editor-sections" role="radiogroup" aria-label="Editor section">
          <label data-editor-section="general"><input type="radio" name="editorSection" value="general" checked> General</label>
          <label data-editor-section="icons"><input type="radio" name="editorSection" value="icons"> Icons</label>
          ${appearanceTab
    ? '<label><input type="radio" name="editorSection" value="appearance"> Options</label>'
    : ""}
        </div>
      </header>
      <div class="jsob-dialog-body">
        <div class="jsob-editor-panel" data-editor-panel="general">
        <section class="jsob-editor-section">
          <h3>Content</h3>
          <div class="jsob-editor-grid">
            <label data-label-field>Label${options.contentMode
    ? '<textarea name="label" rows="3" required></textarea>'
    : '<input name="label" type="text" required>'}</label>
            <label>Type<select name="itemType">
              <option value="action">${options.contentMode ? "Row" : "Action"}</option>
              <option value="checkbox">Checkbox</option>
              <option value="radio">Radio option</option>
              <option value="heading">Heading</option>
              <option value="separator">Separator</option>
              <option value="block">Block</option>
            </select></label>
            <label data-item-field>Detail<input name="detail" type="text" placeholder="Second line"></label>
            <label data-block-field>Visible lines<input name="lines" type="number" min="1" step="1" placeholder="All"></label>
          </div>
        </section>
        <section class="jsob-editor-section" data-item-field>
          <h3>Badge and shortcut</h3>
          <label class="jsob-switch"><input name="shortcutEnabled" type="checkbox"> Shortcut</label>
          <fieldset class="jsob-option-fields" data-shortcut-fields disabled>
            <legend>Shortcut</legend>
            <label>Displayed shortcut<input name="shortcut" type="text" placeholder="⌘S"></label>
          </fieldset>
          <label class="jsob-switch"><input name="badgeEnabled" type="checkbox"> Notification badge</label>
          <fieldset class="jsob-option-fields" data-badge-fields disabled>
            <legend>Notification badge</legend>
            <label>Text or number (empty for a dot)<input name="badgeText" type="text"></label>
            ${colorControl("Text color", "badgeColor")}
            ${colorControl("Background color", "badgeBackgroundColor")}
            <label>Accessible description (optional)<input name="badgeAriaLabel" type="text"></label>
          </fieldset>
        </section>
        <section class="jsob-editor-section" data-item-field data-menu-behavior>
          <h3>Behavior</h3>
          <div data-link-field class="jsob-editor-option">
            <label class="jsob-switch"><input name="linkEnabled" type="checkbox"> Link</label>
            <fieldset class="jsob-option-fields" data-link-fields disabled>
              <legend>Link</legend>
              <label>Link URL<input name="href" type="text" placeholder="https://…"></label>
              <label>Link target<input name="target" type="text" placeholder="_self or _blank"></label>
            </fieldset>
          </div>
          <div class="jsob-editor-grid">
            <label data-radio-group-field>Radio group<input name="radioGroup" type="text" value="default"></label>
          </div>
          <div class="jsob-checks">
            <label class="jsob-switch"><input name="disabled" type="checkbox"> Disabled</label>
            <label class="jsob-switch"><input name="danger" type="checkbox"> Destructive</label>
            <label class="jsob-switch" data-file-input-field><input name="input" type="checkbox"> File picker</label>
            <label class="jsob-switch" data-checked-field><input name="checked" type="checkbox"> Checked / selected</label>
          </div>
        </section>
        <fieldset class="jsob-editor-section" data-content-fields${options.contentMode ? "" : " hidden"}>
          <legend>Layout and content</legend>
          <div class="jsob-editor-grid">
            <label>Border<select name="border">
              <option value="">None</option>
              <option value="top">Top</option>
              <option value="right">Right</option>
              <option value="bottom">Bottom</option>
              <option value="left">Left</option>
              <option value="all">All edges</option>
            </select></label>
            <label>External content<select name="contentFormat">
              <option value="none">None</option>
              <option value="text">Plain text</option>
              <option value="html">HTML (sanitized, no scripts)</option>
            </select></label>
            <label>Content<textarea name="externalContent" rows="5"></textarea></label>
          </div>
          <div class="jsob-checks">
            <label class="jsob-switch"><input name="grow" type="checkbox"> Fill available space</label>
            <label class="jsob-switch"><input name="scroll" type="checkbox"> Scroll overflowing content</label>
          </div>
        </fieldset>
        </div>
        <div class="jsob-editor-panel" data-editor-panel="icons" hidden>
        <fieldset data-item-field data-inline-field>
          <legend>Icons</legend>
          <div data-inline-actions></div>
          <button type="button" data-add-inline-action>Add icon</button>
        </fieldset>
        </div>
        ${appearanceTab ? appearanceOverridesPanel() : ""}
      </div>
      <menu>
        <button type="button" class="jsob-danger" data-delete hidden>Delete</button>
        <button value="cancel">Cancel</button>
        <button value="save">Save</button>
      </menu>
    </form>
  </dialog>
</div>`;
}

function childList(item: EditableItem, content = false): EditableItem[] | null {
  if (item.type === "block") {
    if (!item.items) item.items = [];
    return item.items;
  }
  if (item.type === undefined) {
    if (content) {
      if (!item.items) item.items = [];
      return item.items;
    }
    if (!item.subMenu) item.subMenu = [];
    return item.subMenu;
  }
  return null;
}

function runtimeItems(
  items: EditableItem[],
  onAction: (label: string, checked?: boolean) => void
): MenuItem[] {
  return items.map((item) => {
    if (item.type === "heading") return { type: "heading", label: item.label };
    if (item.type === "separator") return { type: "separator" };
    if (item.type === "block") {
      return {
        type: "block",
        ...(item.lines !== undefined ? { lines: item.lines } : {}),
        ...(item.items.length > 0 ? { items: runtimeItems(item.items, onAction) } : {})
      };
    }
    return runtimeLeaf(item, items, onAction);
  });
}

function runtimeLeafFields(
  item: EditableLeaf,
  onAction: (label: string, checked?: boolean) => void
) {
  return {
    label: item.label,
    ...(item.icon ? { icon: item.icon } : {}),
    ...(item.disabled ? { disabled: true } : {}),
    ...(item.shortcut ? { shortcut: item.shortcut } : {}),
    ...(item.detail ? { detail: item.detail } : {}),
    ...(item.danger ? { danger: true } : {}),
    ...(item.badge ? { badge: { ...item.badge } } : {}),
    ...(item.icons ? {
      icons: item.icons.map((icon) => icon.name === undefined ? icon : ({
        ...icon,
        action: () => onAction(`${item.label} → ${icon.label}`)
      }))
    } : {}),
    ...(item.inlineActions ? {
      inlineActions: item.inlineActions.map((inlineAction) => ({
        ...inlineAction,
        action: () => onAction(`${item.label} → ${inlineAction.label}`)
      }))
    } : {})
  };
}

function runtimeLeaf(
  item: EditableLeaf,
  items: EditableItem[],
  onAction: (label: string, checked?: boolean) => void
): MenuItem {
  const base = runtimeLeafFields(item, onAction);
  if (item.type === "checkbox") {
    return {
      ...base,
      type: "checkbox",
      checked: item.checked,
      action: (_data?: unknown, _file?: File, checked?: boolean) => {
        item.checked = checked ?? false;
        onAction(item.label, item.checked);
      }
    };
  }
  if (item.type === "radio") {
    return {
      ...base,
      type: "radio",
      checked: item.checked,
      radioGroup: item.radioGroup,
      action: (_data?: unknown, _file?: File, checked?: boolean) => {
        for (const sibling of items) {
          if (
            sibling.type === "radio" &&
            sibling.radioGroup === item.radioGroup
          ) {
            sibling.checked = sibling === item && checked === true;
          }
        }
        onAction(item.label, item.checked);
      }
    };
  }
  if (item.type === undefined && item.subMenu && item.subMenu.length > 0) {
    return {
      ...base,
      subMenu: runtimeItems(item.subMenu, onAction)
    };
  }
  return {
    ...base,
    ...(item.input ? { input: true } : {}),
    ...(item.href ? { href: item.href } : {}),
    ...(item.target ? { target: item.target } : {}),
    action: (_data?: unknown, file?: File) => {
      onAction(file ? `${item.label} → ${file.name}` : item.label);
    }
  };
}

function validateContentItems(
  items: PublicMenuItem[],
  mode: ContextMenuBuilderOptions["contentMode"]
): void {
  if (!mode) return;
  if (mode === "row" && items.length !== 1) {
    throw new TypeError("Row content requires exactly one row");
  }
  for (const item of items) {
    validateContentItem(item, mode);
  }
}

function validateContentItem(
  item: PublicMenuItem,
  mode: "row" | "block"
): void {
  if (item.type === "block" && mode === "block") {
    validateContentItems(item.items ?? [], "block");
    return;
  }
  if (item.type === undefined) {
    if (item.subMenu || item.href || item.input || item.disabled || item.danger) {
      throw new TypeError("Content rows cannot contain menu-only behavior");
    }
    validateContentItems(item.items ?? [], "block");
    return;
  }
  if (mode === "block" && ["heading", "separator"].includes(item.type)) return;
  throw new TypeError("Unsupported content item");
}

function configureContentMode(
  root: HTMLElement,
  form: HTMLFormElement,
  mode: ContextMenuBuilderOptions["contentMode"]
): void {
  if (!mode) return;
  root.dataset.contentMode = mode;
  for (const option of formSelect(form, "itemType").options) {
    const allowed = ["action", "heading", "separator", "block"].includes(option.value);
    option.hidden = !allowed;
    option.disabled = !allowed;
  }
}

function cloneRootAppearance(
  appearance: ElementAppearance | undefined
): ElementAppearance {
  return {
    ...appearance,
    ...(appearance?.style ? { style: { ...appearance.style } } : {})
  };
}

function mountAppearanceFlagsForm(form: HTMLFormElement): HTMLFormElement | null {
  const host = form.querySelector<HTMLElement>("[data-appearance-flags]");
  if (!host) return null;
  const scratch = document.createElement("div");
  const flagsForm = renderForm(scratch, appearanceFlagsConfig());
  host.replaceChildren(flagsForm);
  return flagsForm;
}

function requireSelect(element: HTMLElement, message: string): HTMLSelectElement {
  if (!(element instanceof HTMLSelectElement)) throw new TypeError(message);
  return element;
}

function requireInput(element: HTMLElement, message: string): HTMLInputElement {
  if (!(element instanceof HTMLInputElement)) throw new TypeError(message);
  return element;
}

/**
 * Mount the visual menu or content builder.
 */
export function createOverlayBuilder(
  container: HTMLElement,
  initialItems: PublicContentItem[],
  options: ContextMenuBuilderOptions & { contentMode: "row" | "block" }
): ContentBuilder;
export function createOverlayBuilder(
  container: HTMLElement,
  initialItems?: PublicMenuItem[],
  options?: ContextMenuBuilderOptions
): ContextMenuBuilder;
export function createOverlayBuilder(
  container: HTMLElement,
  initialItems: PublicMenuItem[] = [],
  options: ContextMenuBuilderOptions = {}
): ContextMenuBuilder {
  validateContentItems(initialItems, options.contentMode);
  let items = cloneItems(initialItems);
  let editingId: string | null = null;
  let editingRoot = false;
  let appearanceDirty = false;
  let rootAppearance: ElementAppearance = cloneRootAppearance(options.rootAppearance);
  let menu: ContextMenu | null = null;
  let previewBindings: Array<() => void> = [];
  let theme = normalizeTheme(options.theme);
  let size = normalizeSize(options.size);
  let radius = options.radius;
  let colorScheme = normalizeScheme(options.colorScheme);
  let wrapLabels = options.wrapLabels ?? false;
  let closeOnMouseLeave = options.closeOnMouseLeave !== false;
  let itemStyle = { ...options.itemStyle };
  let hasPalette = false;
  let appearanceFlagsForm: HTMLFormElement | null = null;
  const title = options.structureTitle || "Menu";

  container.innerHTML = shell(options, title, { theme, size, colorScheme });
  const root = query(container, ".jsob");
  const treeHost = query(container, "[data-tree]");
  const preview = query(container, "[data-preview]");
  const jsonOut = query(container, "[data-json]");
  const optionsJson = query(container, "[data-options-json]");
  const styleControls = query(container, "[data-item-style]");
  const colorPresetSelectEl = query(container, "[data-color-preset]");
  const colorPresetSelect = requireSelect(colorPresetSelectEl, "Missing color preset select");
  const formJson = query(container, "[data-form-json]");
  const log = query(container, "[data-log]");
  const themeSelectEl = query(container, "[data-theme]");
  const sizeSelectEl = query(container, "[data-size]");
  const radiusEl = query(container, "[data-radius]");
  const wrapLabelsEl = query(container, "[data-wrap-labels]");
  const closeOnMouseLeaveEl = query(container, "[data-close-on-mouse-leave]");
  const dialogEl = query(container, "[data-dialog]");
  const formEl = query(container, "[data-editor]");
  const deleteBtn = query(container, "[data-delete]");
  const editorTitle = query(container, "[data-editor-title]");
  const inlineActionsHost = query(container, "[data-inline-actions]");
  if (!(dialogEl instanceof HTMLDialogElement) || !(formEl instanceof HTMLFormElement)) {
    throw new TypeError("Missing builder dialog");
  }
  const dialog = dialogEl;
  const form = formEl;
  appearanceFlagsForm = mountAppearanceFlagsForm(form);
  const themeSelect = requireSelect(themeSelectEl, "Missing theme controls");
  const sizeSelect = requireSelect(sizeSelectEl, "Missing theme controls");
  const wrapLabelsInput = requireInput(wrapLabelsEl, "Missing label wrapping control");
  const closeOnMouseLeaveInput = requireInput(
    closeOnMouseLeaveEl, "Missing pointer leave control"
  );
  const radiusInput = requireInput(radiusEl, "Missing radius control");
  const darkPreference = window.matchMedia("(prefers-color-scheme: dark)");
  configureContentMode(root, form, options.contentMode);

  function renderedBackground(background: string, overlay?: string): RGB {
    const sample = document.createElement("span");
    (menu?.element ?? root).append(sample);
    sample.style.backgroundColor = background;
    const resolvedBackground = getComputedStyle(sample).backgroundColor;
    sample.style.backgroundColor = overlay ?? "";
    const resolvedOverlay = overlay ? getComputedStyle(sample).backgroundColor : "";
    sample.remove();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Unable to calculate palette colors");
    context.fillStyle = colorScheme === "dark" || (colorScheme === "auto" && darkPreference.matches)
      ? "#000000"
      : "#ffffff";
    context.fillRect(0, 0, 1, 1);
    context.fillStyle = resolvedBackground;
    context.fillRect(0, 0, 1, 1);
    if (resolvedOverlay) {
      context.fillStyle = resolvedOverlay;
      context.fillRect(0, 0, 1, 1);
    }
    const pixel = context.getImageData(0, 0, 1, 1).data;
    return pixelColor(pixel);
  }

  function syncColorPicker(input: HTMLInputElement, colorValue = input.value): void {
    const sibling = input.parentElement?.querySelector("input[type='color']");
    const named = input.name
      ? root.querySelector(`[data-color-for="${input.name}"]`)
      : null;
    const picker = sibling instanceof HTMLInputElement ? sibling : named;
    if (!(picker instanceof HTMLInputElement)) return;
    const value = colorValue.trim();
    picker.value = "#000000";
    if (!value || !CSS.supports("color", value)) return;
    const sample = document.createElement("span");
    sample.style.color = value;
    input.parentElement?.append(sample);
    const color = getComputedStyle(sample).color;
    sample.remove();
    const rgb = color.match(/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/);
    if (rgb) {
      picker.value = `#${rgb.slice(1).map((component) => Number(component).toString(16).padStart(2, "0")).join("")}`;
    }
  }

  for (const input of root.querySelectorAll<HTMLInputElement>('.jsob-color-control input[type="text"]')) {
    syncColorPicker(input);
  }

  function applyDocumentScheme(): void {
    if (colorScheme === "auto") {
      delete document.documentElement.dataset.jsoColorScheme;
      delete root.dataset.jsoColorScheme;
      return;
    }
    document.documentElement.dataset.jsoColorScheme = colorScheme;
    root.dataset.jsoColorScheme = colorScheme;
  }

  function emitAppearance(): void {
    options.onThemeChange?.(theme);
    options.onSizeChange?.(size);
    options.onColorSchemeChange?.(colorScheme);
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:themechange", { detail: theme })
    );
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:sizechange", { detail: size })
    );
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:colorschemechange", { detail: colorScheme })
    );
  }

  function emit(): void {
    const publicItems = toPublic(items);
    const json = JSON.stringify(publicItems, null, 2);
    jsonOut.textContent = json;
    emitOptions();
    formJson.textContent = json;
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:change", { detail: publicItems })
    );
  }

  function emitOptions(): void {
    optionsJson.textContent = JSON.stringify({ itemStyle, wrapLabels, closeOnMouseLeave, ...(radius !== undefined ? { radius } : {}) }, null, 2);
  }

  function previewMenuOptions() {
    const previewRadius = rootAppearance.radius ?? radius;
    return {
      mount: document.body,
      theme: (rootAppearance.theme ?? theme) as MenuTheme,
      size: rootAppearance.size ?? size,
      ...(previewRadius !== undefined ? { radius: previewRadius } : {}),
      colorScheme,
      itemStyle: { ...itemStyle, ...rootAppearance.style },
      wrapLabels: rootAppearance.wrapLabels ?? wrapLabels,
      closeOnMouseLeave: rootAppearance.closeOnMouseLeave ?? closeOnMouseLeave,
      ...(rootAppearance.padding ? { padding: rootAppearance.padding } : {}),
      ...(rootAppearance.margin ? { margin: rootAppearance.margin } : {}),
      ...(options.showShortcuts !== undefined
        ? { showShortcuts: options.showShortcuts }
        : {})
    };
  }

  function logPreviewAction(label: string, checked: boolean | undefined): void {
    log.textContent = checked === undefined
      ? `Action: ${label}`
      : `${label}: ${checked ? "checked" : "unchecked"}`;
    if (checked === undefined) return;
    treeHost.innerHTML = renderTree(items, title, options.contentMode);
    emit();
  }

  function bindPreview(): void {
    if (options.contentMode || options.preview === false) return;
    for (const unbind of previewBindings) unbind();
    previewBindings = [];
    menu?.destroy();
    const previewMenu = createContextMenu(previewMenuOptions());
    menu = previewMenu;
    const getPreviewItems = () => {
      const previewItems = runtimeItems(items, logPreviewAction);
      return options.transformPreviewItems?.(previewItems, previewMenu) ?? previewItems;
    };
    previewBindings.push(previewMenu.attach(preview, getPreviewItems));
    const dropdown = preview.querySelector("[data-preview-dropdown]");
    if (dropdown instanceof HTMLElement && options.previewDropdown) {
      previewBindings.push(previewMenu.attach(dropdown, getPreviewItems, {
        openEvents: ["click"],
        position: "anchor",
        offset: options.previewDropdown.offset ?? 0,
        longPressMs: false
      }));
    }
    const menuTrigger = preview.querySelector("[data-preview-menu-trigger]");
    if (menuTrigger instanceof HTMLElement) {
      previewBindings.push(previewMenu.attach(menuTrigger, getPreviewItems, {
        openEvents: ["click"],
        position: "anchor",
        longPressMs: false
      }));
    }
  }

  let insertOwner: string | null = null;
  let insertAsSibling = false;

  function redraw(): void {
    treeHost.innerHTML = renderTree(items, title, options.contentMode);
    emit();
    bindPreview();
  }

  function setTheme(next: MenuTheme | string): void {
    theme = normalizeTheme(next);
    themeSelect.value = theme;
    emitAppearance();
    if (hasPalette) updateItemStyle();
    else bindPreview();
  }

  function setSize(next: MenuSize): void {
    size = normalizeSize(next);
    sizeSelect.value = size;
    menu?.setSize(size);
    emitAppearance();
  }

  function setRadius(next?: string): void {
    if (next !== undefined && !CSS.supports("border-radius", next)) {
      throw new TypeError(`Invalid CSS border radius: ${next}`);
    }
    menu?.setRadius(next);
    radius = next;
    radiusInput.value = next ?? "";
    radiusInput.setCustomValidity("");
    emitOptions();
    options.onRadiusChange?.(radius);
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:radiuschange", { detail: radius ?? null })
    );
  }

  function setColorScheme(next: ColorScheme): void {
    colorScheme = normalizeScheme(next);
    applyDocumentScheme();
    for (const input of root.querySelectorAll('input[name="colorScheme"]')) {
      if (input instanceof HTMLInputElement) {
        input.checked = input.value === colorScheme;
      }
    }
    menu?.setColorScheme(colorScheme);
    emitAppearance();
    if (hasPalette) updateItemStyle();
  }

  function setWrapLabels(next: boolean): void {
    wrapLabels = next;
    wrapLabelsInput.checked = next;
    emitOptions();
    bindPreview();
    options.onWrapLabelsChange?.(next);
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:wraplabelschange", { detail: next })
    );
  }

  function setCloseOnMouseLeave(next: boolean): void {
    closeOnMouseLeave = next;
    closeOnMouseLeaveInput.checked = next;
    emitOptions();
    bindPreview();
    options.onCloseOnMouseLeaveChange?.(next);
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:closeonmouseleavechange", { detail: next })
    );
  }

  function updateItemStyle(): void {
    const values: MenuItemStyle = {
      ...(options.itemStyle?.borderWidth !== undefined ? { borderWidth: options.itemStyle.borderWidth } : {}),
      ...(options.itemStyle?.badgeBackground ? { badgeBackground: options.itemStyle.badgeBackground } : {}),
      ...(options.itemStyle?.badgeColor ? { badgeColor: options.itemStyle.badgeColor } : {})
    };
    const palette = { primaryColor: "", secondaryColor: "" };
    if (!readStyleControls(values, palette)) return;
    hasPalette = Boolean(palette.primaryColor || palette.secondaryColor);
    const generatedStyle = createPaletteItemStyle(
      values,
      palette.primaryColor,
      palette.secondaryColor,
      renderedBackground,
      colorScheme === "dark" || (colorScheme === "auto" && darkPreference.matches)
        ? "dark" : "light"
    );
    syncGeneratedStyle(generatedStyle);
    itemStyle = generatedStyle;
    syncColorPresetSelect();
    emitOptions();
    bindPreview();
    options.onItemStyleChange?.({ ...itemStyle });
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:itemstylechange", { detail: { ...itemStyle } })
    );
  }

  function syncColorPresetSelect(): void {
    const values: MenuItemStyle = {};
    const palette = { primaryColor: "", secondaryColor: "" };
    if (!readStyleControls(values, palette)) {
      colorPresetSelect.value = "";
      return;
    }
    colorPresetSelect.value = matchAppearanceColorPreset({
      theme,
      radius,
      itemStyle: values,
      ...(palette.primaryColor || palette.secondaryColor ? palette : {})
    });
  }

  function writeStyleControlValue(name: string, value: string): void {
    const input = styleControls.querySelector<HTMLInputElement>(`input[name="${name}"]`);
    if (!input) return;
    input.value = value;
    input.setCustomValidity("");
    if (input.parentElement?.classList.contains("jsob-color-control")) {
      syncColorPicker(input);
    }
  }

  function applyColorPreset(preset: AppearanceColorPreset): void {
    theme = normalizeTheme(preset.theme);
    themeSelect.value = theme;
    if (preset.radius) setRadius(preset.radius);
    if (preset.colorScheme) setColorScheme(preset.colorScheme);
    writeStyleControlValue("primaryColor", preset.primaryColor);
    writeStyleControlValue("secondaryColor", preset.secondaryColor);
    for (const key of styleColorNames) {
      writeStyleControlValue(key, "");
    }
    for (const key of ["bold", "italic", "underline"] as const) {
      const input = styleControls.querySelector<HTMLInputElement>(`input[name="${key}"]`);
      if (input) input.checked = preset.itemStyle[key] === true;
    }
    colorPresetSelect.value = preset.id;
    emitAppearance();
    updateItemStyle();
  }

  function readStyleControls(
    values: MenuItemStyle,
    palette: { primaryColor: string; secondaryColor: string }
  ): boolean {
    for (const input of styleControls.querySelectorAll("input")) {
      if (!(input instanceof HTMLInputElement)) continue;
      if (!readStyleInput(input, values, palette)) return false;
    }
    return true;
  }

  function readStyleInput(
    input: HTMLInputElement,
    values: MenuItemStyle,
    palette: { primaryColor: string; secondaryColor: string }
  ): boolean {
    const name = input.name;
    if (name === "bold" || name === "italic" || name === "underline") {
      if (input.checked) values[name] = true;
      return true;
    }
    if (name === "primaryColor" || name === "secondaryColor") {
      if (!validateColorInput(input, true)) return false;
      palette[name] = input.value.trim();
      return true;
    }
    if (isStyleColor(name)) {
      return readStyleColor(input, name, values);
    }
    return true;
  }

  function readStyleColor(
    input: HTMLInputElement,
    name: typeof styleColorNames[number],
    values: MenuItemStyle
  ): boolean {
    if (!validateColorInput(input)) return false;
    const value = input.value.trim();
    if (value) values[name] = value;
    return true;
  }

  function syncGeneratedStyle(generatedStyle: MenuItemStyle): void {
    for (const name of styleColorNames) {
      const input = styleControls.querySelector<HTMLInputElement>(`input[name="${name}"]`);
      if (!input) throw new TypeError(`Missing ${name}`);
      const generated =
        hasPalette && !input.value.trim() ? generatedStyle[name] : undefined;
      syncGeneratedColor(input, generated);
    }
  }

  function syncGeneratedColor(input: HTMLInputElement, generated?: string): void {
    input.placeholder = generated ? `Generated: ${generated}` : "Theme default";
    if (generated) syncColorPicker(input, generated);
    else if (!input.value.trim()) syncColorPicker(input);
  }

  function onSystemColorSchemeChange(): void {
    if (colorScheme === "auto" && hasPalette) updateItemStyle();
  }
  darkPreference.addEventListener("change", onSystemColorSchemeChange);

  function populateBadgeEditor(badge?: MenuBadge): void {
    setOptionalFields("badge", badge !== undefined);
    formInput(form, "badgeText").value =
      badge?.text === undefined ? "" : String(badge.text);
    for (const [name, value] of [
      ["badgeColor", badge?.color],
      ["badgeBackgroundColor", badge?.backgroundColor],
      ["badgeAriaLabel", badge?.ariaLabel]
    ] as const) {
      const input = formInput(form, name);
      input.value = value ?? "";
      input.setCustomValidity("");
      if (name !== "badgeAriaLabel") syncColorPicker(input);
    }
  }

  function populateActionEditor(item: EditableLeaf | undefined): void {
    formInput(form, "shortcut").value = item?.shortcut ?? "";
    setOptionalFields("shortcut", Boolean(item?.shortcut));
    formInput(form, "detail").value = item?.detail ?? "";
    formInput(form, "danger").checked = Boolean(item?.danger);
    formInput(form, "disabled").checked = Boolean(item?.disabled);
    populateBadgeEditor(item?.badge);
    populateInlineActions(item);
  }

  function populateInlineActions(item: EditableLeaf | undefined): void {
    inlineActionsHost.replaceChildren();
    const actions = item?.inlineActions ?? [];
    actions.filter((action) => action.position === "left")
      .forEach(addInlineAction);
    if (item?.icon) addInlineAction({ icon: item.icon });
    actions.filter((action) => action.position !== "left")
      .forEach(addInlineAction);
    (item?.icons ?? []).forEach(addInlineAction);
  }

  function populateActionTypeEditor(item: EditableCommand | null): void {
    populateLinkEditor(item);
    formInput(form, "checked").checked =
      (item?.type === "checkbox" || item?.type === "radio") && item.checked;
    formInput(form, "radioGroup").value =
      item?.type === "radio" ? item.radioGroup : "default";
  }

  function populateLinkEditor(item: EditableCommand | null): void {
    const action = item?.type === undefined ? item : undefined;
    formInput(form, "href").value = action?.href ?? "";
    formInput(form, "target").value = action?.target ?? "";
    setOptionalFields("link", Boolean(action?.href || action?.target));
    formInput(form, "input").checked = Boolean(action?.input);
  }

  function populateBlockEditor(item: EditableCommand | null): void {
    const lines = formInput(form, "lines");
    lines.value = item?.type === "block" && item.lines !== undefined
      ? String(item.lines) : "";
    lines.setCustomValidity("");
    populateCompositionEditor(item);
  }

  function populateCompositionEditor(item: EditableCommand | null): void {
    const composition = item && item.type !== "heading" && item.type !== "separator"
      ? item : undefined;
    formInput(form, "grow").checked = composition?.grow ?? false;
    formInput(form, "scroll").checked = composition?.scroll ?? false;
    formSelect(form, "border").value = composition?.border ?? "";
    populateExternalContent(composition?.content);
  }

  function populateExternalContent(content: SerializableContent | undefined): void {
    formSelect(form, "contentFormat").value = content === undefined
      ? "none" : typeof content === "string" ? "text" : "html";
    const external = form.elements.namedItem("externalContent");
    if (!(external instanceof HTMLTextAreaElement)) throw new TypeError("Missing external content input");
    external.value = typeof content === "string" ? content : content?.html ?? "";
  }

  function editorLabelValue(item: EditableCommand | null): string {
    if (item?.type === "block" || item?.type === "separator") return "";
    return item?.label ?? (options.contentMode ? "Row" : "New action");
  }

  function focusEditorField(
    typeInput: HTMLSelectElement,
    labelInput: HTMLInputElement | HTMLTextAreaElement
  ): void {
    if (typeInput.value === "separator") {
      typeInput.focus();
      return;
    }
    labelInput.focus();
    labelInput.select();
  }

  function syncEditorChrome(
    item: EditableCommand | null,
    typeInput: HTMLSelectElement
  ): void {
    const typeField = typeInput.closest("label");
    if (typeField instanceof HTMLElement) {
      typeField.hidden = Boolean(item && isFixedContentRoot(item));
    }
    deleteBtn.hidden = !item || isFixedContentRoot(item);
  }

  function openEditor(item: EditableCommand | null): void {
    editingId = item?.id ?? null;
    setRootEditorMode(false);
    appearanceDirty = false;
    if (item) {
      insertOwner = null;
      insertAsSibling = false;
    }
    const labelInput = formLabel(form);
    const typeInput = formSelect(form, "itemType");
    const actionItem = item && item.type !== "heading" && item.type !== "block"
      && item.type !== "separator"
      ? item : undefined;
    typeInput.value = item?.type ?? "action";
    editorTitle.textContent = editorHeading(item);
    dialog.setAttribute("aria-label", editorTitle.textContent);
    labelInput.value = editorLabelValue(item);
    populateActionEditor(actionItem);
    if (!item) addInlineAction({ icon: "●" });
    populateActionTypeEditor(item);
    populateBlockEditor(item);
    populateAppearanceOverrides();
    setEditorSection("general");
    syncEditorTypeFields(typeInput.value);
    syncEditorChrome(item, typeInput);
    dialog.showModal();
    focusEditorField(typeInput, labelInput);
  }

  function beginAdd(owner: string | undefined): void {
    if (!owner) return;
    if (options.onAdd) {
      options.onAdd(owner);
      return;
    }
    insertOwner = owner;
    insertAsSibling = owner !== "root" && !canOwnChildren(owner);
    openEditor(null);
  }

  function canOwnChildren(owner: string): boolean {
    if (owner === "root") return true;
    if (findTriggerHost(items, owner)?.trigger?.id === owner) return true;
    const found = findItem(items, owner);
    return Boolean(found && !found.triggerParent
      && childList(found.item, Boolean(options.contentMode)));
  }

  function createAddedItem(kind: BuilderAddKind): EditableItem {
    if (kind === "separator") return emptySeparator();
    if (kind === "heading") return emptyHeading();
    if (kind === "block") return emptyBlock();
    if (kind === "checkbox") {
      return { ...emptyItem("New checkbox"), type: "checkbox", checked: false };
    }
    if (kind === "radio") {
      return {
        ...emptyItem("New option"),
        type: "radio",
        checked: false,
        radioGroup: "default"
      };
    }
    if (kind === "submenu") {
      return { ...emptyItem("New submenu"), icon: "▸", subMenu: [] };
    }
    return emptyItem(options.contentMode ? "Row" : "New action");
  }

  function insertIntoOwner(ownerId: string, item: EditableItem): boolean {
    if (ownerId === "root") {
      items.push(item);
      return true;
    }
    const triggerHost = findTriggerHost(items, ownerId);
    if (triggerHost?.trigger?.id === ownerId) {
      triggerHost.trigger.items.push(item);
      return true;
    }
    const found = findItem(items, ownerId);
    if (!found || found.triggerParent) return false;
    if (canOwnChildren(ownerId)) {
      const children = childList(found.item, Boolean(options.contentMode));
      if (!children) return false;
      children.push(item);
      return true;
    }
    found.list.splice(found.index + 1, 0, item);
    return true;
  }

  function insertUnder(ownerId: string, kind: BuilderAddKind): void {
    const item = createAddedItem(kind);
    if (!insertIntoOwner(ownerId, item)) return;
    redraw();
    if (item.type !== "separator") openEditor(item);
  }

  function setTrigger(ownerId: string, kind: TriggerKind): void {
    const found = findItem(items, ownerId);
    if (!found || found.triggerParent) return;
    const host = found.item;
    if (host.type !== undefined && host.type !== "checkbox" && host.type !== "radio") {
      return;
    }
    host.trigger = emptyTrigger(kind);
    redraw();
    const first = host.trigger.items[0];
    if (first && first.type !== "separator") openEditor(first);
  }

  function setRootEditorSections(active: boolean): void {
    for (const name of ["general", "icons"] as const) {
      const section = form.querySelector<HTMLElement>(
        `.jsob-editor-sections [data-editor-section="${name}"]`
      );
      if (!section) continue;
      section.hidden = active;
      const radio = section.querySelector("input");
      if (radio instanceof HTMLInputElement) radio.disabled = active;
    }
  }

  function setRootEditorCopy(active: boolean): void {
    const intro = form.querySelector("[data-editor-intro]");
    if (intro) {
      intro.textContent = active
        ? "Configure this component. Its settings stay separate from its children."
        : "Configure the content and behavior of this item.";
    }
    const hint = form.querySelector(".jsob-appearance-hint");
    if (hint) {
      hint.textContent = active
        ? "These settings apply to this component only. They do not change its children. Leave a field empty to keep its current look."
        : "These settings apply to this element only. Leave a field empty to keep its current look.";
    }
  }

  function setRootEditorMode(active: boolean): void {
    editingRoot = active;
    setRootEditorSections(active);
    setRootEditorCopy(active);
  }

  function openRootEditor(): void {
    editingId = null;
    appearanceDirty = false;
    insertOwner = null;
    insertAsSibling = false;
    setRootEditorMode(true);
    editorTitle.textContent = `Edit ${title}`;
    dialog.setAttribute("aria-label", editorTitle.textContent);
    deleteBtn.hidden = true;
    formLabel(form).required = false;
    setEditorSection("appearance");
    dialog.showModal();
    form.querySelector<HTMLElement>('[data-appearance="theme"]')?.focus();
  }

  function editorHeading(item: EditableCommand | null): string {
    if (item?.type === "block") return "Edit block";
    if (item?.type === "separator") return "Edit separator";
    if (options.contentMode) return item ? "Edit row" : "New row";
    return item ? "Edit item" : "New action";
  }

  function isFixedContentRoot(item: EditableItem): boolean {
    return options.contentMode === "row" && item === items[0];
  }

  function addInlineAction(action?: PublicRowIcon): void {
    inlineActionsHost.appendChild(
      createInlineActionRow(action, Boolean(options.contentMode))
    );
  }

  function readInlineActions(): PublicRowIcon[] | undefined {
    const actions: PublicRowIcon[] = [];
    for (const row of inlineActionsHost.querySelectorAll<HTMLElement>("[data-inline-action]")) {
      const action = readInlineAction(row);
      if (!action) return undefined;
      actions.push(action);
    }
    return actions;
  }

  function readInlineAction(row: HTMLElement): PublicRowIcon | undefined {
    const icon = readInlineActionIcon(row);
    if (icon === undefined) return undefined;
    const name = queryInput(row, "[data-inline-name]").value.trim();
    const position = querySelect(row, "[data-inline-position]").value;
    if (!name) return { icon, ...(position === "right" ? { position: "right" } : {}) };
    return readInteractiveInlineAction(row, name, icon, position);
  }

  function readInteractiveInlineAction(
    row: HTMLElement,
    name: string,
    icon: NonNullable<ReturnType<typeof writeIcon>>,
    position: string
  ): PublicRowIcon | undefined {
    const label = queryInput(row, "[data-inline-label]");
    if (!validateRequiredInputs([label])) return undefined;
    const options: {
      position?: "left";
      showLabel?: true;
      disabled?: true;
      closeOnActivate?: true;
    } = {};
    if (position === "left") options.position = "left";
    if (queryInput(row, "[data-inline-show-label]").checked) {
      options.showLabel = true;
    }
    if (queryInput(row, "[data-inline-disabled]").checked) {
      options.disabled = true;
    }
    if (queryInput(row, "[data-inline-close]").checked) {
      options.closeOnActivate = true;
    }
    return {
      name,
      label: label.value.trim(),
      icon,
      ...options
    };
  }

  function readInlineActionIcon(row: HTMLElement): ReturnType<typeof writeIcon> {
    const iconText = queryInput(row, "[data-inline-icon-text]");
    const iconClass = queryInput(row, "[data-inline-icon-class]");
    const icon = writeIcon(iconText.value, iconClass.value);
    if (icon !== undefined) return icon;
    iconText.setCustomValidity("Enter a symbol or CSS class.");
    iconText.reportValidity();
    return undefined;
  }

  function setOptionalFields(
    name: "shortcut" | "badge" | "link",
    enabled: boolean
  ): void {
    const fields = query(form, `[data-${name}-fields]`);
    if (!(fields instanceof HTMLFieldSetElement)) {
      throw new TypeError(`Missing ${name} controls`);
    }
    fields.disabled = !enabled;
    formInput(form, `${name}Enabled`).checked = enabled;
  }

  function readBadge(data: FormData, existing?: MenuBadge): MenuBadge | undefined {
    if (data.get("badgeEnabled") !== "on") return undefined;
    const text = formText(data, "badgeText");
    const color = formText(data, "badgeColor");
    const backgroundColor = formText(data, "badgeBackgroundColor");
    const ariaLabel = formText(data, "badgeAriaLabel");
    const originalText = existing?.text;
    const resolvedText = originalText !== undefined && String(originalText) === text
      ? originalText : text;
    return {
      ...(text ? { text: resolvedText } : {}),
      ...(color ? { color } : {}),
      ...(backgroundColor ? { backgroundColor } : {}),
      ...(ariaLabel ? { ariaLabel } : {})
    };
  }

  function validateBadgeColors(): boolean {
    for (const name of ["badgeColor", "badgeBackgroundColor"]) {
      const input = form.elements.namedItem(name);
      if (!(input instanceof HTMLInputElement)) throw new TypeError(`Missing ${name}`);
      const value = input.value.trim();
      const valid = !value || CSS.supports("color", value);
      input.setCustomValidity(valid ? "" : "Enter a valid CSS color.");
      if (!valid) {
        input.reportValidity();
        return false;
      }
    }
    return true;
  }

  function setEditorSection(section: "general" | "icons" | "appearance"): void {
    for (const panel of form.querySelectorAll<HTMLElement>("[data-editor-panel]")) {
      panel.hidden = panel.dataset.editorPanel !== section;
    }
    const radio = form.querySelector<HTMLInputElement>(
      `input[name="editorSection"][value="${section}"]`
    );
    if (!radio) throw new TypeError(`Missing ${section} editor section`);
    radio.checked = true;
    if (section === "appearance") populateAppearanceOverrides();
  }

  function syncEditorSectionAvailability(structural: boolean): void {
    const iconsRadio = form.querySelector<HTMLInputElement>(
      'input[name="editorSection"][value="icons"]'
    );
    const iconsTab = iconsRadio?.closest("label");
    if (!iconsRadio || !(iconsTab instanceof HTMLElement)) {
      throw new TypeError("Missing icons editor section");
    }
    if (structural && iconsRadio.checked) setEditorSection("general");
    iconsTab.hidden = structural;
    iconsRadio.disabled = structural;
  }

  function appearanceOverridesRoot(): HTMLElement | null {
    return form.querySelector<HTMLElement>("[data-appearance-overrides]");
  }

  function readCssPx(value: unknown): number | undefined {
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
      return value;
    }
    if (typeof value !== "string" || !value.trim()) return undefined;
    const match = /^(\d*\.?\d+)\s*px$/i.exec(value.trim());
    if (!match?.[1]) return undefined;
    const px = Number(match[1]);
    return Number.isFinite(px) ? px : undefined;
  }

  function itemSpacing(
    item: EditableCommand | undefined,
    name: "padding" | "margin"
  ): string {
    if (!item || item.type === "heading" || item.type === "separator") return "";
    return item[name] ?? "";
  }

  function spacingValue(
    root: ParentNode,
    name: "padding" | "margin"
  ): string | undefined {
    const input = root.querySelector<HTMLInputElement>(`[data-appearance="${name}"]`);
    if (!input) throw new TypeError(`Missing ${name}`);
    const value = input.value.trim();
    const valid = !value || CSS.supports(name, value);
    input.setCustomValidity(valid ? "" : `Enter valid CSS ${name}, for example 0.75rem 1rem.`);
    return valid && value ? value : undefined;
  }

  function editedItem(): EditableCommand | undefined {
    const found = editingId ? findItem(items, editingId) : null;
    if (!found || found.triggerParent) return undefined;
    return found.item;
  }

  function populateAppearanceSpacing(
    root: HTMLElement,
    overrides: ElementAppearance
  ): void {
    for (const name of ["padding", "margin"] as const) {
      const control = root.querySelector<HTMLInputElement>(`[data-appearance="${name}"]`);
      if (!control) throw new TypeError(`Missing ${name}`);
      control.value = overrides[name] ?? itemSpacing(editedItem(), name);
      control.setCustomValidity("");
    }
  }

  function populateAppearanceColors(root: HTMLElement, style: MenuItemStyle): void {
    const borderWidth = root.querySelector<HTMLInputElement>(
      '[data-appearance-style="borderWidth"]'
    );
    if (!borderWidth) throw new TypeError("Missing borderWidth");
    borderWidth.value = style.borderWidth === undefined ? "" : String(style.borderWidth);
    for (const key of [
      "background", "borderColor", "color", "hoverBackground", "hoverColor"
    ] as const) {
      const control = root.querySelector<HTMLInputElement>(
        `[data-appearance-style="${key}"]`
      );
      if (!control) throw new TypeError(`Missing ${key}`);
      control.value = typeof style[key] === "string" ? style[key] : "";
      syncColorPicker(control);
    }
  }

  function populateAppearanceFlags(root: HTMLElement, style: MenuItemStyle): void {
    for (const key of ["bold", "italic", "underline"] as const) {
      const control = appearanceFlagInput(root, key);
      if (!control) throw new TypeError(`Missing ${key}`);
      control.checked = style[key] === true;
    }
  }

  function populateAppearanceOverrides(): void {
    const root = appearanceOverridesRoot();
    if (!root) return;
    const overrides = editingRoot ? rootAppearance : editedItem()?.appearance ?? {};
    const style = overrides.style ?? {};
    const theme = root.querySelector<HTMLSelectElement>('[data-appearance="theme"]');
    const sizeControl = root.querySelector<HTMLSelectElement>('[data-appearance="size"]');
    const radiusControl = root.querySelector<HTMLInputElement>('[data-appearance="radius"]');
    const truncate = appearanceFlagInput(root, "truncateLabels");
    const closeLeave = appearanceFlagInput(root, "closeOnMouseLeave");
    if (!theme || !sizeControl || !radiusControl || !truncate || !closeLeave) {
      throw new TypeError("Missing appearance override controls");
    }
    theme.value = overrides.theme ?? "";
    sizeControl.value = overrides.size ?? "";
    populateAppearanceSpacing(root, overrides);
    const radius = readCssPx(overrides.radius);
    radiusControl.value = radius === undefined ? "" : String(Math.round(radius));
    truncate.checked = overrides.wrapLabels !== true;
    closeLeave.checked = overrides.closeOnMouseLeave !== false;
    populateAppearanceColors(root, style);
    populateAppearanceFlags(root, style);
  }

  function readAppearanceSpacing(root: HTMLElement, next: ElementAppearance): void {
    for (const name of ["padding", "margin"] as const) {
      const spacing = spacingValue(root, name);
      if (spacing) next[name] = spacing;
    }
  }

  function readAppearanceStyle(root: HTMLElement): MenuItemStyle {
    const style: MenuItemStyle = {};
    for (const key of [
      "background", "borderColor", "color", "hoverBackground", "hoverColor"
    ] as const) {
      const value = root.querySelector<HTMLInputElement>(
        `[data-appearance-style="${key}"]`
      )?.value.trim();
      if (value) style[key] = value;
    }
    for (const key of ["bold", "italic", "underline"] as const) {
      if (appearanceFlagInput(root, key)?.checked) style[key] = true;
    }
    const borderWidth = root.querySelector<HTMLInputElement>(
      '[data-appearance-style="borderWidth"]'
    )?.value;
    if (borderWidth) style.borderWidth = Number(borderWidth);
    return style;
  }

  function readAppearanceThemeSize(
    root: HTMLElement,
    next: ElementAppearance
  ): void {
    const theme = root.querySelector<HTMLSelectElement>('[data-appearance="theme"]')?.value;
    if (theme === "none" || theme === "default" || theme === "glass") next.theme = theme;
    const sizeValue = root.querySelector<HTMLSelectElement>('[data-appearance="size"]')
      ?.value;
    if (sizeValue === "small" || sizeValue === "normal" || sizeValue === "large") {
      next.size = sizeValue;
    }
    const radiusRaw = root.querySelector<HTMLInputElement>('[data-appearance="radius"]')
      ?.value;
    if (radiusRaw) next.radius = `${Number(radiusRaw)}px`;
  }

  function readAppearanceOverrides(): ElementAppearance {
    const root = appearanceOverridesRoot();
    if (!root) return {};
    const next: ElementAppearance = {};
    readAppearanceThemeSize(root, next);
    readAppearanceSpacing(root, next);
    const truncate = appearanceFlagInput(root, "truncateLabels");
    if (truncate) next.wrapLabels = !truncate.checked;
    const closeLeave = appearanceFlagInput(root, "closeOnMouseLeave");
    if (closeLeave) next.closeOnMouseLeave = closeLeave.checked;
    const style = readAppearanceStyle(root);
    if (Object.keys(style).length) next.style = style;
    return next;
  }

  function commitAppearanceOverrides(): void {
    appearanceDirty = true;
    const appearance = readAppearanceOverrides();
    if (editingRoot) {
      rootAppearance = appearance;
      redraw();
      return;
    }
    const item = editedItem();
    if (!item) return;
    item.appearance = appearance;
    syncLayoutSpacing(item, appearance);
    redraw();
  }

  function syncLayoutSpacing(
    item: EditableCommand,
    appearance: ElementAppearance
  ): void {
    if (!options.contentMode || item.type === "heading" || item.type === "separator") {
      return;
    }
    if (appearance.padding) item.padding = appearance.padding;
    else delete item.padding;
    if (appearance.margin) item.margin = appearance.margin;
    else delete item.margin;
  }

  function syncEditorTypeFields(type: string): void {
    const heading = type === "heading";
    const block = type === "block";
    const separator = type === "separator";
    const structural = heading || block || separator;
    syncEditorSectionAvailability(structural);
    for (const field of root.querySelectorAll("[data-item-field]")) {
      if (field instanceof HTMLElement) field.hidden = structural;
    }
    const labelField = query(container, "[data-label-field]");
    if (labelField instanceof HTMLElement) labelField.hidden = block || separator;
    formLabel(form).required = heading || (!block && !separator && !options.contentMode);
    setFieldsHidden("[data-content-fields]", !options.contentMode || heading || separator);
    const checkedField = query(container, "[data-checked-field]");
    const fileInputField = query(container, "[data-file-input-field]");
    const radioGroupField = query(container, "[data-radio-group-field]");
    const inlineField = query(container, "[data-inline-field]");
    if (!(inlineField instanceof HTMLFieldSetElement)) throw new TypeError("Missing inline action controls");
    inlineField.disabled = structural;
    setFieldsHidden("[data-link-field]", type !== "action");
    setFieldsHidden("[data-block-field]", !block);
    checkedField.hidden = type === "action" || structural;
    fileInputField.hidden = type !== "action";
    radioGroupField.hidden = type !== "radio";
  }

  function setFieldsHidden(selector: string, hidden: boolean): void {
    for (const field of root.querySelectorAll(selector)) {
      if (field instanceof HTMLElement) field.hidden = hidden;
    }
  }

  function readActionBase(
    data: FormData,
    id: string,
    label: string,
    badge: MenuBadge | undefined,
    icons: PublicRowIcon[]
  ): EditableActionItem {
    const shortcut = formText(data, "shortcut");
    const detail = formText(data, "detail");
    return {
      id,
      label,
      ...(data.get("disabled") === "on" ? { disabled: true } : {}),
      ...(shortcut ? { shortcut } : {}),
      ...(detail ? { detail } : {}),
      ...(data.get("danger") === "on" ? { danger: true } : {}),
      ...(badge !== undefined ? { badge } : {}),
      ...(icons.length > 0 ? { icons } : {})
    };
  }

  function readEditedCommand(
    data: FormData,
    existing: EditableItem | undefined,
    icons: PublicRowIcon[]
  ): EditableCommand {
    const itemType = data.get("itemType");
    const label = editedLabel(data);
    const id = existing?.id ?? emptyItem(label).id;
    if (itemType === "heading") {
      return assignAppearance({ type: "heading", id, label }, existing);
    }
    if (itemType === "separator") {
      return assignAppearance({ type: "separator", id }, existing);
    }
    if (itemType === "block") {
      return assignAppearance(readEditedBlock(data, id, existing), existing);
    }
    const badge = readBadge(
      data, existing && "badge" in existing ? existing.badge : undefined
    );
    const base = readActionBase(data, id, label, badge, icons);
    const checked = data.get("checked") === "on";
    if (itemType === "checkbox") {
      return assignAppearance({ ...base, type: "checkbox", checked }, existing);
    }
    if (itemType === "radio") {
      return assignAppearance({
        ...base, type: "radio", checked,
        radioGroup: formText(data, "radioGroup") || "default"
      }, existing);
    }
    return assignAppearance(readEditedAction(data, base, existing), existing);
  }

  function assignAppearance<T extends EditableCommand>(
    command: T,
    existing: EditableItem | undefined
  ): T {
    if (!appearanceDirty && !existing?.appearance) return command;
    const appearance = readAppearanceOverrides();
    const next = { ...command, appearance };
    syncLayoutSpacing(next, appearance);
    return next;
  }

  function editedLabel(data: FormData): string {
    return formText(data, "label") || (options.contentMode ? "" : "Untitled");
  }

  function readEditedBlock(
    data: FormData,
    id: string,
    existing: EditableItem | undefined
  ): Extract<EditableItem, { type: "block" }> {
    const linesText = formText(data, "lines");
    return {
      type: "block",
      id,
      ...readComposition(data, existing),
      ...(linesText ? { lines: Number(linesText) } : {}),
      items: existing?.type === "block" ? existing.items : []
    };
  }

  function readComposition(
    data: FormData,
    existing: EditableItem | undefined
  ): LayoutOptions & { content?: SerializableContent } {
    if (!options.contentMode) return {};
    const className = existing && "className" in existing ? existing.className : undefined;
    const border = (["top", "right", "bottom", "left", "all"] as const)
      .find((edge) => edge === data.get("border"));
    return {
      ...(border ? { border } : {}),
      ...(className !== undefined ? { className } : {}),
      ...(data.get("grow") === "on" ? { grow: true } : {}),
      ...(data.get("scroll") === "on" ? { scroll: true } : {}),
      ...externalContentFields(data)
    };
  }

  function readEditedAction(
    data: FormData,
    base: EditableActionItem,
    existing: EditableItem | undefined
  ): EditableActionItem {
    const href = formText(data, "href");
    const target = formText(data, "target");
    return {
      ...base,
      ...readComposition(data, existing),
      ...(data.get("input") === "on" ? { input: true } : {}),
      ...(href ? { href } : {}),
      ...(target ? { target } : {}),
      ...(existing?.type === undefined && existing?.subMenu
        ? { subMenu: existing.subMenu } : {}),
      ...(existing?.type === undefined && existing?.items
        ? { items: existing.items } : {})
    };
  }

  function validateBlockLines(data: FormData): boolean {
    if (data.get("itemType") !== "block") return true;
    const text = formText(data, "lines");
    if (!text) return true;
    const lines = Number(text);
    const input = formInput(form, "lines");
    const valid = Number.isInteger(lines) && lines >= 1;
    input.setCustomValidity(valid ? "" : "Enter an integer of at least 1.");
    if (!valid) input.reportValidity();
    return valid;
  }

  function resetEditorSession(): void {
    editingId = null;
    editingRoot = false;
    insertOwner = null;
    insertAsSibling = false;
  }

  function saveRootEditor(event: Event): void {
    event.preventDefault();
    rootAppearance = readAppearanceOverrides();
    editingRoot = false;
    dialog.close();
    redraw();
  }

  function saveItemEditor(event: Event): void {
    event.preventDefault();
    const data = new FormData(form);
    const itemType = data.get("itemType");
    const structural = itemType === "heading" || itemType === "block"
      || itemType === "separator";
    if (!structural && data.get("badgeEnabled") === "on" && !validateBadgeColors()) return;
    const inlineActions = structural ? [] : readInlineActions();
    if (!inlineActions || !validateBlockLines(data)) return;
    const existing = editingId ? findItem(items, editingId)?.item : undefined;
    const updated = readEditedCommand(data, existing, inlineActions);
    saveEditedCommand(updated);
    editingId = null;
    insertOwner = null;
    insertAsSibling = false;
    dialog.close();
    redraw();
  }

  form.addEventListener("submit", (event) => {
    const submitter = event.submitter;
    const value =
      submitter instanceof HTMLButtonElement ? submitter.value : "cancel";
    if (value !== "save") {
      resetEditorSession();
      return;
    }
    if (editingRoot) {
      saveRootEditor(event);
      return;
    }
    saveItemEditor(event);
  });

  let invalidSectionSelected = false;
  form.addEventListener("invalid", (event) => {
    if (invalidSectionSelected) return;
    if (!(event.target instanceof HTMLElement)) return;
    const panel = event.target.closest<HTMLElement>("[data-editor-panel]");
    if (panel?.dataset.editorPanel === "general") setEditorSection("general");
    if (panel?.dataset.editorPanel === "icons") setEditorSection("icons");
    invalidSectionSelected = true;
    queueMicrotask(() => { invalidSectionSelected = false; });
  }, true);

  function insertNewEditedCommand(updated: EditableCommand): void {
    const owner = insertOwner ?? "root";
    const asSibling = insertAsSibling;
    insertOwner = null;
    insertAsSibling = false;
    if (asSibling && owner !== "root") {
      const found = findItem(items, owner);
      if (found && !found.triggerParent) {
        found.list.splice(found.index + 1, 0, updated);
        return;
      }
    }
    if (!insertIntoOwner(owner, updated)) items.push(updated);
  }

  function saveEditedCommand(updated: EditableCommand): void {
    if (!editingId) {
      insertNewEditedCommand(updated);
      return;
    }
    const found = findItem(items, editingId);
    if (found && !found.triggerParent) found.list[found.index] = updated;
  }

  deleteBtn.addEventListener("click", () => {
    if (!editingId) return;
    removeItem(items, editingId);
    editingId = null;
    dialog.close();
    redraw();
  });

  function handleColorChange(target: HTMLInputElement | HTMLSelectElement): boolean {
    if (!(target instanceof HTMLInputElement)) return false;
    if (target.dataset.colorFor) {
      const input = target.parentElement?.querySelector<HTMLInputElement>('input[type="text"]');
      if (!input) throw new TypeError(`Missing ${target.dataset.colorFor}`);
      input.value = target.value;
      input.setCustomValidity("");
      if (styleControls.contains(target)) updateItemStyle();
      return true;
    }
    if (target.parentElement?.classList.contains("jsob-color-control")) {
      syncColorPicker(target);
    }
    return false;
  }

  function updateRadiusInput(): void {
    const value = radiusInput.value.trim();
    if (value && !CSS.supports("border-radius", value)) {
      radiusInput.setCustomValidity("Enter a valid CSS border radius.");
      radiusInput.reportValidity();
    } else {
      setRadius(value || undefined);
    }
  }

  const controlChanges = new Map<HTMLElement, () => void>([
    [wrapLabelsInput, () => setWrapLabels(wrapLabelsInput.checked)],
    [closeOnMouseLeaveInput, () => setCloseOnMouseLeave(closeOnMouseLeaveInput.checked)],
    [radiusInput, updateRadiusInput],
    [themeSelect, () => setTheme(themeSelect.value)],
    [sizeSelect, () => setSize(normalizeSize(sizeSelect.value))]
  ]);

  for (const name of ["shortcut", "badge", "link"] as const) {
    const toggle = formInput(form, `${name}Enabled`);
    controlChanges.set(toggle, () => setOptionalFields(name, toggle.checked));
  }

  for (const section of ["general", "icons", "appearance"] as const) {
    const radio = form.querySelector<HTMLInputElement>(
      `input[name="editorSection"][value="${section}"]`
    );
    if (!radio) {
      if (section === "appearance") continue;
      throw new TypeError(`Missing ${section} editor section`);
    }
    controlChanges.set(radio, () => setEditorSection(section));
  }

  function handleColorPresetChange(): void {
    const preset = appearanceColorPreset(colorPresetSelect.value);
    if (preset) applyColorPreset(preset);
    else syncColorPresetSelect();
  }

  function handleMappedControl(target: HTMLInputElement | HTMLSelectElement): boolean {
    const changeControl = controlChanges.get(target);
    if (!changeControl) return false;
    changeControl();
    syncColorPresetSelect();
    return true;
  }

  function handleStyleRootChange(target: HTMLInputElement | HTMLSelectElement): boolean {
    if (!styleControls.contains(target)) return false;
    updateItemStyle();
    return true;
  }

  function handleNamedRootChange(target: HTMLInputElement | HTMLSelectElement): boolean {
    if (target.name === "colorScheme") {
      setColorScheme(normalizeScheme(target.value));
      return true;
    }
    if (target.name === "itemType") {
      syncEditorTypeFields(target.value);
      return true;
    }
    return false;
  }

  function handleRootChange(target: HTMLInputElement | HTMLSelectElement): void {
    if (target === colorPresetSelect) {
      handleColorPresetChange();
      return;
    }
    if (handleColorChange(target)) {
      if (appearanceOverridesRoot()?.contains(target)) commitAppearanceOverrides();
      return;
    }
    if (handleMappedControl(target)) return;
    if (handleStyleRootChange(target) || handleNamedRootChange(target)) return;
    if (appearanceOverridesRoot()?.contains(target)) commitAppearanceOverrides();
  }

  root.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    handleRootChange(target);
  });

  form.addEventListener("input", (event) => {
    const target = event.target;
    if (
      target instanceof HTMLInputElement &&
      (target.name === "badgeColor" || target.name === "badgeBackgroundColor" || target.name === "lines")
    ) {
      target.setCustomValidity("");
    }
    if (target instanceof HTMLInputElement && target.closest("[data-inline-action]")) {
      for (const input of target.closest("[data-inline-action]")?.querySelectorAll("input") ?? []) {
        input.setCustomValidity("");
      }
    }
  });

  radiusInput.addEventListener("input", () => radiusInput.setCustomValidity(""));
  for (const name of ["padding", "margin"] as const) {
    const appearanceInput = form.querySelector<HTMLInputElement>(
      `[data-appearance="${name}"]`
    );
    appearanceInput?.addEventListener("input", () => {
      appearanceInput.setCustomValidity(
        !appearanceInput.value.trim() || CSS.supports(name, appearanceInput.value.trim())
          ? "" : `Enter valid CSS ${name}, for example 0.75rem 1rem.`
      );
    });
  }

  function moveSelected(id: string | undefined, direction: -1 | 1): void {
    if (!id) return;
    moveItem(items, id, direction);
    redraw();
  }

  const clickActions: Record<string, (target: HTMLElement) => void> = {
    "add-inline-action": () => addInlineAction(),
    "remove-inline-action": (target) => {
      target.closest("[data-inline-action]")?.remove();
    },
    add(target) {
      beginAdd(target.dataset.add);
    },
    edit(target) {
      const id = target.dataset.edit;
      if (!id) return;
      if (id === "root") {
        openRootEditor();
        return;
      }
      const triggerHost = findTriggerHost(items, id);
      if (triggerHost?.trigger?.id === id) {
        const first = triggerHost.trigger.items[0];
        if (first && first.type !== "separator") openEditor(first);
        return;
      }
      const found = findItem(items, id);
      if (found && !found.triggerParent) openEditor(found.item);
    },
    up: (target) => moveSelected(target.dataset.up, -1),
    down: (target) => moveSelected(target.dataset.down, 1),
    remove(target) {
      if (!target.dataset.remove) return;
      removeItem(items, target.dataset.remove);
      redraw();
    }
  };

  function onContainerClick(event: MouseEvent): void {
    if (!(event.target instanceof Element)) return;
    for (const [action, handle] of Object.entries(clickActions)) {
      const target = event.target.closest(`[data-${action}]`);
      if (!(target instanceof HTMLElement)) continue;
      handle(target);
      return;
    }
  }
  container.addEventListener("click", onContainerClick);

  applyDocumentScheme();
  redraw();

  return {
    getItems: () => toPublic(items),
    getRootAppearance: () => ({
      ...rootAppearance,
      ...(rootAppearance.style ? { style: { ...rootAppearance.style } } : {})
    }),
    getItemStyle: () => ({ ...itemStyle }),
    getRadius: () => radius,
    getWrapLabels: () => wrapLabels,
    getCloseOnMouseLeave: () => closeOnMouseLeave,
    setItems(next: PublicMenuItem[]) {
      validateContentItems(next, options.contentMode);
      items = cloneItems(next);
      redraw();
    },
    setTheme,
    setSize,
    setRadius,
    setColorScheme,
    setWrapLabels,
    setCloseOnMouseLeave,
    insertUnder,
    setTrigger,
    destroy() {
      if (appearanceFlagsForm) destroyForm(appearanceFlagsForm);
      appearanceFlagsForm = null;
      container.removeEventListener("click", onContainerClick);
      darkPreference.removeEventListener("change", onSystemColorSchemeChange);
      for (const unbind of previewBindings) unbind();
      previewBindings = [];
      menu?.destroy();
      menu = null;
      container.innerHTML = "";
    }
  };
}
