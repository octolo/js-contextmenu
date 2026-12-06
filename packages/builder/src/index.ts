import { createContextMenu, escapeText } from "@octolo/js-contextmenu";
import type {
  ColorScheme,
  ContextMenu,
  MenuBadge,
  MenuItem,
  MenuItemStyle,
  MenuSize,
  MenuTheme,
  PublicMenuInlineAction
} from "@octolo/js-contextmenu";
import {
  cloneItems,
  emptyBlock,
  emptyHeading,
  emptyItem,
  emptySeparator,
  findItem,
  moveItem,
  readIconFields,
  removeItem,
  renderTree,
  toPublic,
  writeIcon
} from "./model.ts";
import { contrastingColor, mixColor, parseHexColor } from "./palette.ts";
import type { RGB } from "./palette.ts";
import type {
  ContextMenuBuilder,
  ContextMenuBuilderOptions,
  ContextMenuBuilderTheme,
  EditableCommand,
  EditableItem,
  PublicMenuItem
} from "./types.ts";

export type {
  ColorScheme,
  ContextMenuBuilder,
  ContextMenuBuilderOptions,
  ContextMenuBuilderTheme,
  MenuItemStyle,
  MenuSize,
  MenuTheme,
  PublicMenuItem
} from "./types.ts";

const DEFAULT_THEMES: ContextMenuBuilderTheme[] = [
  { value: "default", label: "Default" },
  { value: "glass", label: "Glass" }
];

function query(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector(selector);
  if (!(found instanceof HTMLElement)) throw new TypeError(`Missing ${selector}`);
  return found;
}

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
  return `<label>${label}<span class="jscmb-color-control">
    <input type="text" name="${name}" value="${escapeText(value)}" placeholder="${placeholder}" aria-label="${label}">
    <input type="color" data-color-for="${name}" aria-label="Choose ${label.toLowerCase()}">
  </span></label>`;
}

function itemStyleControls(style: MenuItemStyle): string {
  const checked = (value?: boolean) => value ? " checked" : "";
  return `<fieldset data-item-style>
    <legend>Item style</legend>
    <div class="jscmb-style-flags">
      <label><input type="checkbox" name="bold"${checked(style.bold)}> Bold</label>
      <label><input type="checkbox" name="italic"${checked(style.italic)}> Italic</label>
      <label><input type="checkbox" name="underline"${checked(style.underline)}> Underline</label>
    </div>
    <div class="jscmb-theme-controls">
      ${colorControl("Primary color", "primaryColor", "", "#rrggbb")}
      ${colorControl("Secondary color", "secondaryColor", "", "#rrggbb")}
    </div>
    <small>The primary color is the menu background; the secondary influences the text and accents. Either color can be used alone.</small>
    <div class="jscmb-theme-controls">
      ${colorControl("Menu background", "background", style.background, "Theme default")}
      ${colorControl("Border and separator", "borderColor", style.borderColor, "Theme default")}
      ${colorControl("Text color", "color", style.color, "Theme default")}
      ${colorControl("Hover background", "hoverBackground", style.hoverBackground, "Theme default")}
      ${colorControl("Hover text color", "hoverColor", style.hoverColor, "Theme default")}
    </div>
    <small>Overrides accept CSS colors. Check their contrast in each color scheme.</small>
  </fieldset>`;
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
      : ` data-jscm-color-scheme="${appearance.colorScheme}"`;
  return `<div class="jscmb"${schemeAttr}>
  <div class="jscmb-layout">
    <div class="jscmb-section-heading jscmb-structure-heading">${structureHeading(options, name)}</div>
    <div class="jscmb-section-heading jscmb-preview-heading">
      <h2>Preview</h2>
      <span class="jscmb-preview-name" data-preview-name>${escapeText(name)}</span>
    </div>
    <div class="jscmb-preview-bar jscmb-theme-bar" data-theme-bar>
      <fieldset>
        <legend>Mode</legend>
        <div class="jscmb-scheme">${schemeButtons(appearance.colorScheme)}</div>
      </fieldset>
      <div class="jscmb-theme-controls">
        <label>Theme<select name="theme" data-theme>${themeOptions(themes, appearance.theme)}</select></label>
        <label>Size<select name="size" data-size>${sizeOptions(appearance.size)}</select></label>
        <label>Radius<input type="text" name="radius" data-radius value="${escapeText(options.radius ?? "")}" placeholder="Size default" aria-label="Menu border radius"></label>
      </div>
      <div class="jscmb-style-flags jscmb-wrap-control">
        <label><input type="checkbox" name="wrapLabels" data-wrap-labels${options.wrapLabels ? " checked" : ""}> Wrap long labels</label>
        <label><input type="checkbox" name="closeOnMouseLeave" data-close-on-mouse-leave${options.closeOnMouseLeave !== false ? " checked" : ""}> Close when pointer leaves menu</label>
      </div>
      ${itemStyleControls(options.itemStyle ?? {})}
    </div>
    <div class="jscmb-preview-bar jscmb-notes">
      <p>The left panel edits the structure. The preview applies the theme, color scheme, size and radius. The JSON configuration is at the bottom of the page.</p>
    </div>
    <div class="jscmb-structure" data-tree></div>
    <div class="jscmb-preview-column">
      <section class="jscmb-preview-panel" data-preview tabindex="0">
        <strong>Test area</strong>
        <p>${hint}</p>
        ${options.previewDropdown ? '<button type="button" data-preview-dropdown>Open dropdown <span aria-hidden="true">▾</span></button>' : ""}
        <p class="jscmb-log" data-log></p>
      </section>
      <details>
        <summary>Menu data</summary>
        <pre class="jscmb-json" data-form-json></pre>
      </details>
    </div>
  </div>
  <details>
    <summary>Configuration JSON</summary>
    <pre class="jscmb-json" data-json></pre>
  </details>
  <details>
    <summary>Menu options JSON</summary>
    <pre class="jscmb-json" data-options-json></pre>
  </details>
  <dialog class="jscmb-dialog" data-dialog>
    <form method="dialog" data-editor>
      <h2 data-editor-title>Item</h2>
      <div class="jscmb-dialog-body">
        <label data-label-field>Label<input name="label" type="text" required></label>
        <label>Type<select name="itemType">
          <option value="action">Action</option>
          <option value="checkbox">Checkbox</option>
          <option value="radio">Radio option</option>
          <option value="heading">Heading</option>
          <option value="block">Block</option>
        </select></label>
        <label data-item-field>Symbol (Unicode / text)<input name="iconText" type="text" placeholder="★ or content_copy"></label>
        <label data-item-field>CSS class (optional)<input name="iconClass" type="text" placeholder="material-symbols-outlined or fa-solid fa-star"></label>
        <label data-item-field>Displayed shortcut<input name="shortcut" type="text" placeholder="⌘S"></label>
        <label data-item-field>Detail<input name="detail" type="text" placeholder="Second line"></label>
        <label data-item-field data-link-field>Link URL<input name="href" type="text" placeholder="https://…"></label>
        <label data-item-field data-link-field>Link target<input name="target" type="text" placeholder="_self or _blank"></label>
        <label class="jscmb-badge-toggle" data-item-field><input name="badgeEnabled" type="checkbox"> Notification badge</label>
        <fieldset class="jscmb-badge-fields" data-badge-fields data-item-field disabled>
          <legend>Notification badge</legend>
          <label>Text or number (empty for a dot)<input name="badgeText" type="text"></label>
          <label>Text color<input name="badgeColor" type="text" placeholder="Default"></label>
          <label>Background color<input name="badgeBackgroundColor" type="text" placeholder="Default"></label>
          <label>Accessible description (optional)<input name="badgeAriaLabel" type="text"></label>
        </fieldset>
        <div class="jscmb-checks" data-item-field>
          <label><input name="disabled" type="checkbox"> Disabled</label>
          <label><input name="danger" type="checkbox"> Destructive</label>
          <label data-file-input-field><input name="input" type="checkbox"> File picker</label>
          <label data-checked-field><input name="checked" type="checkbox"> Checked / selected</label>
        </div>
        <label data-radio-group-field data-item-field>Radio group<input name="radioGroup" type="text" value="default"></label>
        <label data-block-field>Visible lines<input name="lines" type="number" min="1" step="1" placeholder="All"></label>
        <fieldset data-item-field data-inline-field>
          <legend>Inline icon actions</legend>
          <div data-inline-actions></div>
          <button type="button" data-add-inline-action>Add icon action</button>
        </fieldset>
      </div>
      <menu>
        <button type="button" class="jscmb-danger" data-delete hidden>Delete</button>
        <button value="cancel">Cancel</button>
        <button value="save">Save</button>
      </menu>
    </form>
  </dialog>
</div>`;
}

function childList(item: EditableItem): EditableItem[] | null {
  if (item.type === "block") {
    if (!item.items) item.items = [];
    return item.items;
  }
  if (item.type === undefined) {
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
    const base = {
      label: item.label,
      ...(item.icon ? { icon: item.icon } : {}),
      ...(item.disabled ? { disabled: true } : {}),
      ...(item.shortcut ? { shortcut: item.shortcut } : {}),
      ...(item.detail ? { detail: item.detail } : {}),
      ...(item.danger ? { danger: true } : {}),
      ...(item.badge ? { badge: { ...item.badge } } : {}),
      ...(item.inlineActions ? {
        inlineActions: item.inlineActions.map((inlineAction) => ({
          ...inlineAction,
          action: () => onAction(`${item.label} → ${inlineAction.label}`)
        }))
      } : {})
    };
    if (item.type === "checkbox") {
      return {
        ...base,
        type: "checkbox" as const,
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
        type: "radio" as const,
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
  });
}

/**
 * Mount the visual menu builder. Returns getItems / setItems / destroy.
 */
export function createContextMenuBuilder(
  container: HTMLElement,
  initialItems: PublicMenuItem[] = [],
  options: ContextMenuBuilderOptions = {}
): ContextMenuBuilder {
  let items = cloneItems(initialItems);
  let editingId: string | null = null;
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
  const title = options.structureTitle || "Menu";

  container.innerHTML = shell(options, title, { theme, size, colorScheme });
  const root = query(container, ".jscmb");
  const treeHost = query(container, "[data-tree]");
  const preview = query(container, "[data-preview]");
  const jsonOut = query(container, "[data-json]");
  const optionsJson = query(container, "[data-options-json]");
  const styleControls = query(container, "[data-item-style]");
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
  if (!(themeSelectEl instanceof HTMLSelectElement) || !(sizeSelectEl instanceof HTMLSelectElement)) {
    throw new TypeError("Missing theme controls");
  }
  if (!(wrapLabelsEl instanceof HTMLInputElement)) {
    throw new TypeError("Missing label wrapping control");
  }
  if (!(closeOnMouseLeaveEl instanceof HTMLInputElement)) {
    throw new TypeError("Missing pointer leave control");
  }
  if (!(radiusEl instanceof HTMLInputElement)) throw new TypeError("Missing radius control");
  const dialog = dialogEl;
  const form = formEl;
  const themeSelect = themeSelectEl;
  const sizeSelect = sizeSelectEl;
  const radiusInput = radiusEl;
  const wrapLabelsInput = wrapLabelsEl;
  const closeOnMouseLeaveInput = closeOnMouseLeaveEl;
  const darkPreference = window.matchMedia("(prefers-color-scheme: dark)");

  function renderedBackground(background: string, overlay?: string): RGB {
    if (!menu) throw new Error("Missing preview menu");
    const sample = document.createElement("span");
    menu.element.append(sample);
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
    const [red, green, blue] = pixel;
    if (red === undefined || green === undefined || blue === undefined) {
      throw new Error("Unable to read palette background");
    }
    return [red, green, blue];
  }

  function syncColorPicker(input: HTMLInputElement, colorValue = input.value): void {
    const picker = root.querySelector(`[data-color-for="${input.name}"]`);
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

  for (const input of root.querySelectorAll<HTMLInputElement>('.jscmb-color-control input[type="text"]')) {
    syncColorPicker(input);
  }

  function applyDocumentScheme(): void {
    if (colorScheme === "auto") {
      delete document.documentElement.dataset.jscmColorScheme;
      delete root.dataset.jscmColorScheme;
      return;
    }
    document.documentElement.dataset.jscmColorScheme = colorScheme;
    root.dataset.jscmColorScheme = colorScheme;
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

  function bindPreview(): void {
    for (const unbind of previewBindings) unbind();
    previewBindings = [];
    menu?.destroy();
    const previewMenu = createContextMenu({
      mount: document.body,
      theme: theme as MenuTheme,
      size,
      ...(radius !== undefined ? { radius } : {}),
      colorScheme,
      itemStyle,
      wrapLabels,
      closeOnMouseLeave,
      ...(options.showShortcuts !== undefined
        ? { showShortcuts: options.showShortcuts }
        : {})
    });
    menu = previewMenu;
    const getPreviewItems = () => {
      const previewItems = runtimeItems(items, (label, checked) => {
        log.textContent =
          checked === undefined
            ? `Action: ${label}`
            : `${label}: ${checked ? "checked" : "unchecked"}`;
        if (checked !== undefined) {
          treeHost.innerHTML = renderTree(items, title);
          emit();
        }
      });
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
  }

  function redraw(): void {
    treeHost.innerHTML = renderTree(items, title);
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
      ...(options.itemStyle?.badgeBackground ? { badgeBackground: options.itemStyle.badgeBackground } : {}),
      ...(options.itemStyle?.badgeColor ? { badgeColor: options.itemStyle.badgeColor } : {})
    };
    let primary: RGB | undefined;
    let secondary: RGB | undefined;
    let primaryValue = "";
    let secondaryValue = "";
    for (const input of styleControls.querySelectorAll("input")) {
      if (!(input instanceof HTMLInputElement)) continue;
      if (input.name === "bold" || input.name === "italic" || input.name === "underline") {
        if (input.checked) values[input.name] = true;
      } else if (input.name === "primaryColor" || input.name === "secondaryColor") {
        const value = input.value.trim();
        const parsed = value ? parseHexColor(value) : undefined;
        input.setCustomValidity(!value || parsed ? "" : "Enter a hex color such as #2979ff.");
        if (value && !parsed) {
          input.reportValidity();
          return;
        }
        if (input.name === "primaryColor") {
          primary = parsed;
          primaryValue = value;
        } else {
          secondary = parsed;
          secondaryValue = value;
        }
      } else if (input.name === "background" || input.name === "borderColor" || input.name === "color" || input.name === "hoverBackground" || input.name === "hoverColor") {
        const value = input.value.trim();
        const valid = !value || CSS.supports("color", value);
        input.setCustomValidity(valid ? "" : "Enter a valid CSS color.");
        if (!valid) {
          input.reportValidity();
          return;
        }
        if (value) values[input.name] = value;
      }
    }
    const base = primary ?? secondary;
    hasPalette = Boolean(base);
    if (base) {
      const baseValue = primary ? primaryValue : secondaryValue;
      const text = secondary ?? base;
      const surface = secondary ? mixColor(base, secondary, 0.7) : base;
      values.background ??= baseValue;
      const background = renderedBackground(values.background);
      values.borderColor ??= contrastingColor(surface, background, 3);
      values.color ??= contrastingColor(text, background);
      values.hoverBackground ??= contrastingColor(surface, background, 1.5);
      values.hoverColor ??= contrastingColor(text, renderedBackground(values.background, values.hoverBackground));
      values.badgeBackground ??= contrastingColor(surface, background, 3);
      values.badgeColor ??= contrastingColor(text, renderedBackground(values.background, values.badgeBackground));
    }
    for (const name of ["background", "borderColor", "color", "hoverBackground", "hoverColor"] as const) {
      const input = styleControls.querySelector<HTMLInputElement>(`input[name="${name}"]`);
      if (!input) throw new TypeError(`Missing ${name}`);
      const generated = base && !input.value.trim() ? values[name] : undefined;
      input.placeholder = generated ? `Generated: ${generated}` : "Theme default";
      if (generated) syncColorPicker(input, generated);
      else if (!input.value.trim()) syncColorPicker(input);
    }
    itemStyle = values;
    emitOptions();
    bindPreview();
    options.onItemStyleChange?.({ ...itemStyle });
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:itemstylechange", { detail: { ...itemStyle } })
    );
  }

  function onSystemColorSchemeChange(): void {
    if (colorScheme === "auto" && hasPalette) updateItemStyle();
  }
  darkPreference.addEventListener("change", onSystemColorSchemeChange);

  function openEditor(item: EditableCommand | null): void {
    editingId = item?.id ?? null;
    const labelInput = form.elements.namedItem("label");
    const typeInput = form.elements.namedItem("itemType");
    const iconTextInput = form.elements.namedItem("iconText");
    const iconClassInput = form.elements.namedItem("iconClass");
    const shortcutInput = form.elements.namedItem("shortcut");
    const detailInput = form.elements.namedItem("detail");
    const hrefInput = form.elements.namedItem("href");
    const targetInput = form.elements.namedItem("target");
    const dangerInput = form.elements.namedItem("danger");
    const badgeEnabled = form.elements.namedItem("badgeEnabled");
    const badgeText = form.elements.namedItem("badgeText");
    const badgeColor = form.elements.namedItem("badgeColor");
    const badgeBackgroundColor = form.elements.namedItem("badgeBackgroundColor");
    const badgeAriaLabel = form.elements.namedItem("badgeAriaLabel");
    const disabledInput = form.elements.namedItem("disabled");
    const fileInput = form.elements.namedItem("input");
    const checkedInput = form.elements.namedItem("checked");
    const radioGroupInput = form.elements.namedItem("radioGroup");
    const linesInput = form.elements.namedItem("lines");
    if (!(labelInput instanceof HTMLInputElement)) return;
    if (!(typeInput instanceof HTMLSelectElement)) return;
    if (!(iconTextInput instanceof HTMLInputElement)) return;
    if (!(iconClassInput instanceof HTMLInputElement)) return;
    if (!(shortcutInput instanceof HTMLInputElement)) return;
    if (!(detailInput instanceof HTMLInputElement)) return;
    if (!(hrefInput instanceof HTMLInputElement)) return;
    if (!(targetInput instanceof HTMLInputElement)) return;
    if (!(dangerInput instanceof HTMLInputElement)) return;
    if (!(badgeEnabled instanceof HTMLInputElement)) return;
    if (!(badgeText instanceof HTMLInputElement)) return;
    if (!(badgeColor instanceof HTMLInputElement)) return;
    if (!(badgeBackgroundColor instanceof HTMLInputElement)) return;
    if (!(badgeAriaLabel instanceof HTMLInputElement)) return;
    if (!(disabledInput instanceof HTMLInputElement)) return;
    if (!(fileInput instanceof HTMLInputElement)) return;
    if (!(checkedInput instanceof HTMLInputElement)) return;
    if (!(radioGroupInput instanceof HTMLInputElement)) return;
    if (!(linesInput instanceof HTMLInputElement)) return;
    const actionItem = item && item.type !== "heading" && item.type !== "block" ? item : undefined;
    const iconFields = readIconFields(actionItem?.icon);
    typeInput.value =
      item?.type === "checkbox"
        ? "checkbox"
        : item?.type === "radio"
          ? "radio"
          : item?.type === "heading"
            ? "heading"
            : item?.type === "block"
              ? "block"
          : "action";
    editorTitle.textContent = item?.type === "block" ? "Edit block" : item ? "Edit item" : "New action";
    labelInput.value = item?.type === "block" ? "" : item?.label ?? "New action";
    iconTextInput.value = iconFields.text || (item ? "" : "●");
    iconClassInput.value = iconFields.className;
    shortcutInput.value = actionItem?.shortcut ?? "";
    detailInput.value = actionItem?.detail ?? "";
    dangerInput.checked = Boolean(actionItem?.danger);
    hrefInput.value = item && item.type === undefined ? item.href ?? "" : "";
    targetInput.value = item && item.type === undefined ? item.target ?? "" : "";
    badgeEnabled.checked = actionItem?.badge !== undefined;
    badgeText.value = actionItem?.badge?.text === undefined ? "" : String(actionItem.badge.text);
    badgeColor.value = actionItem?.badge?.color ?? "";
    badgeBackgroundColor.value = actionItem?.badge?.backgroundColor ?? "";
    badgeAriaLabel.value = actionItem?.badge?.ariaLabel ?? "";
    badgeColor.setCustomValidity("");
    badgeBackgroundColor.setCustomValidity("");
    syncBadgeFields(badgeEnabled.checked);
    disabledInput.checked = Boolean(actionItem?.disabled);
    fileInput.checked = Boolean(item && item.type === undefined && item.input);
    checkedInput.checked =
      (item?.type === "checkbox" || item?.type === "radio") &&
      item.checked;
    radioGroupInput.value = item?.type === "radio" ? item.radioGroup : "default";
    linesInput.value = item && item.type === "block" && item.lines !== undefined ? String(item.lines) : "";
    linesInput.setCustomValidity("");
    inlineActionsHost.innerHTML = "";
    for (const action of actionItem?.inlineActions ?? []) addInlineAction(action);
    syncEditorTypeFields(typeInput.value);
    deleteBtn.hidden = !item;
    dialog.showModal();
    labelInput.focus();
    labelInput.select();
  }

  function addInlineAction(action?: PublicMenuInlineAction): void {
    const row = document.createElement("fieldset");
    row.dataset.inlineAction = "true";
    const icon = readIconFields(action?.icon);
    row.innerHTML = `<legend>Icon action</legend>
      <label>Name<input data-inline-name type="text" value="${escapeText(action?.name ?? "")}"></label>
      <label>Accessible label<input data-inline-label type="text" value="${escapeText(action?.label ?? "")}"></label>
      <label>Symbol<input data-inline-icon-text type="text" value="${escapeText(icon.text)}"></label>
      <label>CSS class<input data-inline-icon-class type="text" value="${escapeText(icon.className)}"></label>
      <label>Position<select data-inline-position>
        <option value="left"${action?.position === "left" ? " selected" : ""}>Before text</option>
        <option value="right"${action?.position !== "left" ? " selected" : ""}>After text</option>
      </select></label>
      <label><input data-inline-disabled type="checkbox"${action?.disabled ? " checked" : ""}> Disabled</label>
      <label><input data-inline-close type="checkbox"${action?.closeOnActivate ? " checked" : ""}> Close menu on activation</label>
      <button type="button" data-remove-inline-action>Remove icon action</button>`;
    inlineActionsHost.appendChild(row);
  }

  function readInlineActions(): PublicMenuInlineAction[] | undefined {
    const actions: PublicMenuInlineAction[] = [];
    for (const row of inlineActionsHost.querySelectorAll<HTMLElement>("[data-inline-action]")) {
      const name = query(row, "[data-inline-name]");
      const label = query(row, "[data-inline-label]");
      const iconText = query(row, "[data-inline-icon-text]");
      const iconClass = query(row, "[data-inline-icon-class]");
      const position = query(row, "[data-inline-position]");
      const disabled = query(row, "[data-inline-disabled]");
      const close = query(row, "[data-inline-close]");
      if (!(name instanceof HTMLInputElement && label instanceof HTMLInputElement &&
          iconText instanceof HTMLInputElement && iconClass instanceof HTMLInputElement &&
          position instanceof HTMLSelectElement && disabled instanceof HTMLInputElement &&
          close instanceof HTMLInputElement)) throw new TypeError("Missing inline action controls");
      const icon = writeIcon(iconText.value, iconClass.value);
      for (const [input, valid] of [
        [name, Boolean(name.value.trim())],
        [label, Boolean(label.value.trim())]
      ] as const) {
        input.setCustomValidity(valid ? "" : "This field is required.");
        if (!valid) {
          input.reportValidity();
          return undefined;
        }
      }
      if (icon === undefined) {
        iconText.setCustomValidity("Enter a symbol or CSS class.");
        iconText.reportValidity();
        return undefined;
      }
      actions.push({
        name: name.value.trim(),
        label: label.value.trim(),
        icon,
        ...(position.value === "left" ? { position: "left" } : {}),
        ...(disabled.checked ? { disabled: true } : {}),
        ...(close.checked ? { closeOnActivate: true } : {})
      });
    }
    return actions;
  }

  function syncBadgeFields(enabled: boolean): void {
    const fields = query(container, "[data-badge-fields]");
    if (!(fields instanceof HTMLFieldSetElement)) {
      throw new TypeError("Missing badge controls");
    }
    fields.disabled = !enabled;
  }

  function readBadge(data: FormData, existing?: MenuBadge): MenuBadge | undefined {
    if (data.get("badgeEnabled") !== "on") return undefined;
    const text = String(data.get("badgeText") ?? "").trim();
    const color = String(data.get("badgeColor") ?? "").trim();
    const backgroundColor = String(data.get("badgeBackgroundColor") ?? "").trim();
    const ariaLabel = String(data.get("badgeAriaLabel") ?? "").trim();
    const originalText = existing?.text;
    return {
      ...(text ? { text: originalText !== undefined && String(originalText) === text ? originalText : text } : {}),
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

  function syncEditorTypeFields(type: string): void {
    const heading = type === "heading";
    const block = type === "block";
    const structural = heading || block;
    for (const field of root.querySelectorAll("[data-item-field]")) {
      if (field instanceof HTMLElement) field.hidden = structural;
    }
    const labelField = query(container, "[data-label-field]");
    if (labelField instanceof HTMLElement) labelField.hidden = block;
    const labelInput = form.elements.namedItem("label");
    if (labelInput instanceof HTMLInputElement) labelInput.required = !block;
    const checkedField = query(container, "[data-checked-field]");
    const fileInputField = query(container, "[data-file-input-field]");
    const radioGroupField = query(container, "[data-radio-group-field]");
    const inlineField = query(container, "[data-inline-field]");
    if (!(inlineField instanceof HTMLFieldSetElement)) throw new TypeError("Missing inline action controls");
    inlineField.disabled = structural;
    for (const field of root.querySelectorAll("[data-link-field]")) {
      if (field instanceof HTMLElement) field.hidden = type !== "action";
    }
    for (const field of root.querySelectorAll("[data-block-field]")) {
      if (field instanceof HTMLElement) field.hidden = !block;
    }
    checkedField.hidden = type === "action" || structural;
    fileInputField.hidden = type !== "action";
    radioGroupField.hidden = type !== "radio";
  }

  form.addEventListener("submit", (event) => {
    const submitter = event.submitter;
    const value =
      submitter instanceof HTMLButtonElement ? submitter.value : "cancel";
    if (value !== "save") {
      editingId = null;
      return;
    }
    event.preventDefault();
    const data = new FormData(form);
    const itemType = String(data.get("itemType") ?? "action");
    const structural = itemType === "heading" || itemType === "block";
    if (!structural && data.get("badgeEnabled") === "on" && !validateBadgeColors()) return;
    const inlineActions = structural ? [] : readInlineActions();
    if (!inlineActions) return;
    const label = String(data.get("label") ?? "").trim() || "Untitled";
    const icon = writeIcon(
      String(data.get("iconText") ?? ""),
      String(data.get("iconClass") ?? "")
    );
    const shortcut = String(data.get("shortcut") ?? "").trim();
    const detail = String(data.get("detail") ?? "").trim();
    const href = String(data.get("href") ?? "").trim();
    const target = String(data.get("target") ?? "").trim();
    const disabled = data.get("disabled") === "on";
    const danger = data.get("danger") === "on";
    const input = data.get("input") === "on";
    const checked = data.get("checked") === "on";
    const radioGroup =
      String(data.get("radioGroup") ?? "").trim() || "default";
    const linesText = String(data.get("lines") ?? "").trim();
    const lines = Number(linesText);
    const linesInput = form.elements.namedItem("lines");
    if (itemType === "block" && linesText) {
      if (!(linesInput instanceof HTMLInputElement)) throw new TypeError("Missing lines");
      const valid = Number.isInteger(lines) && lines >= 1;
      linesInput.setCustomValidity(valid ? "" : "Enter an integer of at least 1.");
      if (!valid) {
        linesInput.reportValidity();
        return;
      }
    }
    const existing = editingId ? findItem(items, editingId)?.item : undefined;
    const badge = readBadge(data, existing && "badge" in existing ? existing.badge : undefined);
    const id = existing?.id ?? emptyItem(label).id;
    const base = {
      id,
      label,
      ...(icon !== undefined ? { icon } : {}),
      ...(disabled ? { disabled: true } : {}),
      ...(shortcut ? { shortcut } : {}),
      ...(detail ? { detail } : {}),
      ...(danger ? { danger: true } : {}),
      ...(badge !== undefined ? { badge } : {}),
      ...(inlineActions.length > 0 ? { inlineActions } : {})
    };
    let updated: EditableCommand;
    if (itemType === "heading") {
      updated = { type: "heading", id, label };
    } else if (itemType === "block") {
      updated = {
        type: "block",
        id,
        ...(linesText ? { lines } : {}),
        items: existing?.type === "block" ? existing.items : []
      };
    } else if (itemType === "checkbox") {
      updated = { ...base, type: "checkbox", checked };
    } else if (itemType === "radio") {
      updated = { ...base, type: "radio", checked, radioGroup };
    } else {
      updated = {
        ...base,
        ...(input ? { input: true } : {}),
        ...(href ? { href } : {}),
        ...(target ? { target } : {}),
        ...(existing && existing.type === undefined && existing.subMenu
          ? { subMenu: existing.subMenu }
          : {})
      };
    }

    if (editingId) {
      const found = findItem(items, editingId);
      if (found) found.list[found.index] = updated;
    } else {
      items.push(updated);
    }
    editingId = null;
    dialog.close();
    redraw();
  });

  deleteBtn.addEventListener("click", () => {
    if (!editingId) return;
    removeItem(items, editingId);
    editingId = null;
    dialog.close();
    redraw();
  });

  root.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    if (target instanceof HTMLInputElement && target.dataset.colorFor) {
      const input = target.parentElement?.querySelector<HTMLInputElement>('input[type="text"]');
      if (!input) throw new TypeError(`Missing ${target.dataset.colorFor}`);
      input.value = target.value;
      input.setCustomValidity("");
      if (styleControls.contains(target)) updateItemStyle();
      return;
    }
    if (target instanceof HTMLInputElement && target.parentElement?.classList.contains("jscmb-color-control")) {
      syncColorPicker(target);
    }
    if (target === wrapLabelsInput) {
      setWrapLabels(wrapLabelsInput.checked);
      return;
    }
    if (target === closeOnMouseLeaveInput) {
      setCloseOnMouseLeave(closeOnMouseLeaveInput.checked);
      return;
    }
    if (target === radiusInput) {
      const value = radiusInput.value.trim();
      if (value && !CSS.supports("border-radius", value)) {
        radiusInput.setCustomValidity("Enter a valid CSS border radius.");
        radiusInput.reportValidity();
      } else {
        setRadius(value || undefined);
      }
      return;
    }
    if (target instanceof HTMLInputElement && target.name === "badgeEnabled") {
      syncBadgeFields(target.checked);
      return;
    }
    if (styleControls.contains(target)) {
      updateItemStyle();
      return;
    }
    if (target.name === "colorScheme") {
      setColorScheme(normalizeScheme(target.value));
      return;
    }
    if (target.name === "itemType") {
      syncEditorTypeFields(target.value);
      return;
    }
    if (target.name === "itemType") {
      syncEditorTypeFields(target.value);
      return;
    }
    if (target === themeSelect) {
      setTheme(themeSelect.value);
      return;
    }
    if (target === sizeSelect) setSize(normalizeSize(sizeSelect.value));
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

  container.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest("[data-add-inline-action]")) {
      addInlineAction();
      return;
    }
    const removeInlineAction = event.target.closest("[data-remove-inline-action]");
    if (removeInlineAction) {
      removeInlineAction.closest("[data-inline-action]")?.remove();
      return;
    }
    const addRoot = event.target.closest("[data-add-root]");
    if (addRoot) {
      openEditor(null);
      return;
    }
    const addBlock = event.target.closest("[data-add-block]");
    if (addBlock instanceof HTMLElement && addBlock.dataset.addBlock) {
      const owner = addBlock.dataset.addBlock;
      const block = emptyBlock();
      if (owner === "root") {
        items.push(block);
      } else {
        const found = findItem(items, owner);
        const children = found ? childList(found.item) : null;
        if (!children) return;
        children.push(block);
      }
      redraw();
      openEditor(block);
      return;
    }
    const addHeading = event.target.closest("[data-add-heading]");
    if (addHeading instanceof HTMLElement && addHeading.dataset.addHeading) {
      const owner = addHeading.dataset.addHeading;
      const heading = emptyHeading();
      if (owner === "root") {
        items.push(heading);
      } else {
        const found = findItem(items, owner);
        const children = found ? childList(found.item) : null;
        if (!children) return;
        children.push(heading);
      }
      redraw();
      openEditor(heading);
      return;
    }
    const edit = event.target.closest("[data-edit]");
    if (edit instanceof HTMLElement) {
      const found = findItem(items, edit.dataset.edit);
      if (found && found.item.type !== "separator") openEditor(found.item);
      return;
    }
    const addChild = event.target.closest("[data-add-child]");
    if (addChild instanceof HTMLElement) {
      const found = findItem(items, addChild.dataset.addChild);
      const children = found ? childList(found.item) : null;
      if (!children) return;
      const child = emptyItem("Sub-action");
      children.push(child);
      redraw();
      openEditor(child);
      return;
    }
    const addSeparator = event.target.closest("[data-add-separator]");
    if (addSeparator instanceof HTMLElement && addSeparator.dataset.addSeparator) {
      const owner = addSeparator.dataset.addSeparator;
      const separator = emptySeparator();
      if (owner === "root") {
        items.push(separator);
      } else {
        const found = findItem(items, owner);
        const children = found ? childList(found.item) : null;
        if (!children) return;
        children.push(separator);
      }
      redraw();
      return;
    }
    const up = event.target.closest("[data-up]");
    if (up instanceof HTMLElement && up.dataset.up) {
      moveItem(items, up.dataset.up, -1);
      redraw();
      return;
    }
    const down = event.target.closest("[data-down]");
    if (down instanceof HTMLElement && down.dataset.down) {
      moveItem(items, down.dataset.down, 1);
      redraw();
      return;
    }
    const remove = event.target.closest("[data-remove]");
    if (remove instanceof HTMLElement && remove.dataset.remove) {
      removeItem(items, remove.dataset.remove);
      redraw();
    }
  });

  applyDocumentScheme();
  redraw();

  return {
    getItems: () => toPublic(items),
    getItemStyle: () => ({ ...itemStyle }),
    getRadius: () => radius,
    getWrapLabels: () => wrapLabels,
    getCloseOnMouseLeave: () => closeOnMouseLeave,
    setItems(next: PublicMenuItem[]) {
      items = cloneItems(next);
      redraw();
    },
    setTheme,
    setSize,
    setRadius,
    setColorScheme,
    setWrapLabels,
    setCloseOnMouseLeave,
    destroy() {
      darkPreference.removeEventListener("change", onSystemColorSchemeChange);
      for (const unbind of previewBindings) unbind();
      previewBindings = [];
      menu?.destroy();
      menu = null;
      container.innerHTML = "";
    }
  };
}
