import { createContextMenu, escapeText } from "@octolo/js-contextmenu";
import type {
  ColorScheme,
  ContextMenu,
  MenuBadge,
  MenuItem,
  MenuItemStyle,
  MenuSize,
  MenuTheme
} from "@octolo/js-contextmenu";
import {
  cloneItems,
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
  { value: "line", label: "Line" }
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

function itemStyleControls(style: MenuItemStyle): string {
  const checked = (value?: boolean) => value ? " checked" : "";
  const color = (value?: string) => escapeText(value ?? "");
  return `<fieldset data-item-style>
    <legend>Item style</legend>
    <div class="jscmb-style-flags">
      <label><input type="checkbox" name="bold"${checked(style.bold)}> Bold</label>
      <label><input type="checkbox" name="italic"${checked(style.italic)}> Italic</label>
      <label><input type="checkbox" name="underline"${checked(style.underline)}> Underline</label>
    </div>
    <div class="jscmb-theme-controls">
      <label>Text color<input type="text" name="color" value="${color(style.color)}" placeholder="Theme default"></label>
      <label>Hover background<input type="text" name="hoverBackground" value="${color(style.hoverBackground)}" placeholder="Theme default"></label>
      <label>Hover text color<input type="text" name="hoverColor" value="${color(style.hoverColor)}" placeholder="Theme default"></label>
    </div>
    <small>Use CSS colors and ensure sufficient contrast in each color scheme.</small>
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
      </div>
      <div class="jscmb-style-flags jscmb-wrap-control">
        <label><input type="checkbox" name="wrapLabels" data-wrap-labels${options.wrapLabels ? " checked" : ""}> Wrap long labels</label>
      </div>
      ${itemStyleControls(options.itemStyle ?? {})}
    </div>
    <div class="jscmb-preview-bar jscmb-notes">
      <p>The left panel edits the structure. The preview applies the theme (Default / Line), color scheme and size. The JSON configuration is at the bottom of the page.</p>
    </div>
    <div class="jscmb-structure" data-tree></div>
    <div class="jscmb-preview-column">
      <section class="jscmb-preview-panel" data-preview tabindex="0">
        <strong>Test area</strong>
        <p>${hint}</p>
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
        <label>Label<input name="label" type="text" required></label>
        <label>Type<select name="itemType">
          <option value="action">Action</option>
          <option value="checkbox">Checkbox</option>
          <option value="radio">Radio option</option>
        </select></label>
        <label>Symbol (Unicode / text)<input name="iconText" type="text" placeholder="★ or content_copy"></label>
        <label>CSS class (optional)<input name="iconClass" type="text" placeholder="material-symbols-outlined or fa-solid fa-star"></label>
        <label>Displayed shortcut<input name="shortcut" type="text" placeholder="⌘S"></label>
        <label class="jscmb-badge-toggle"><input name="badgeEnabled" type="checkbox"> Notification badge</label>
        <fieldset class="jscmb-badge-fields" data-badge-fields disabled>
          <legend>Notification badge</legend>
          <label>Text or number (empty for a dot)<input name="badgeText" type="text"></label>
          <label>Text color<input name="badgeColor" type="text" placeholder="Default"></label>
          <label>Background color<input name="badgeBackgroundColor" type="text" placeholder="Default"></label>
          <label>Accessible description (optional)<input name="badgeAriaLabel" type="text"></label>
        </fieldset>
        <div class="jscmb-checks">
          <label><input name="disabled" type="checkbox"> Disabled</label>
          <label data-file-input-field><input name="input" type="checkbox"> File picker</label>
          <label data-checked-field><input name="checked" type="checkbox"> Checked / selected</label>
        </div>
        <label data-radio-group-field>Radio group<input name="radioGroup" type="text" value="default"></label>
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

function runtimeItems(
  items: EditableItem[],
  onAction: (label: string, checked?: boolean) => void
): MenuItem[] {
  return items.map((item) => {
    if (item.type === "separator") return { type: "separator" };
    const base = {
      label: item.label,
      ...(item.icon ? { icon: item.icon } : {}),
      ...(item.disabled ? { disabled: true } : {}),
      ...(item.shortcut ? { shortcut: item.shortcut } : {}),
      ...(item.badge ? { badge: { ...item.badge } } : {})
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
      return { ...base, subMenu: runtimeItems(item.subMenu, onAction) };
    }
    return {
      ...base,
      ...(item.input ? { input: true } : {}),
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
  let theme = normalizeTheme(options.theme);
  let size = normalizeSize(options.size);
  let colorScheme = normalizeScheme(options.colorScheme);
  let wrapLabels = options.wrapLabels ?? false;
  let itemStyle = { ...options.itemStyle };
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
  const wrapLabelsEl = query(container, "[data-wrap-labels]");
  const dialogEl = query(container, "[data-dialog]");
  const formEl = query(container, "[data-editor]");
  const deleteBtn = query(container, "[data-delete]");
  const editorTitle = query(container, "[data-editor-title]");
  if (!(dialogEl instanceof HTMLDialogElement) || !(formEl instanceof HTMLFormElement)) {
    throw new TypeError("Missing builder dialog");
  }
  if (!(themeSelectEl instanceof HTMLSelectElement) || !(sizeSelectEl instanceof HTMLSelectElement)) {
    throw new TypeError("Missing theme controls");
  }
  if (!(wrapLabelsEl instanceof HTMLInputElement)) {
    throw new TypeError("Missing label wrapping control");
  }
  const dialog = dialogEl;
  const form = formEl;
  const themeSelect = themeSelectEl;
  const sizeSelect = sizeSelectEl;
  const wrapLabelsInput = wrapLabelsEl;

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
    optionsJson.textContent = JSON.stringify({ itemStyle, wrapLabels }, null, 2);
  }

  function bindPreview(): void {
    menu?.destroy();
    menu = createContextMenu({
      mount: document.body,
      theme: theme === "line" ? "line" : "default",
      size,
      colorScheme,
      itemStyle,
      wrapLabels,
      ...(options.showShortcuts !== undefined
        ? { showShortcuts: options.showShortcuts }
        : {})
    });
    menu.attach(preview, () =>
      runtimeItems(items, (label, checked) => {
        log.textContent =
          checked === undefined
            ? `Action: ${label}`
            : `${label}: ${checked ? "checked" : "unchecked"}`;
        if (checked !== undefined) {
          treeHost.innerHTML = renderTree(items, title);
          emit();
        }
      })
    );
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
    bindPreview();
  }

  function setSize(next: MenuSize): void {
    size = normalizeSize(next);
    sizeSelect.value = size;
    menu?.setSize(size);
    emitAppearance();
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

  function updateItemStyle(): void {
    const values: MenuItemStyle = {};
    for (const input of styleControls.querySelectorAll("input")) {
      if (!(input instanceof HTMLInputElement)) continue;
      if (input.name === "bold" || input.name === "italic" || input.name === "underline") {
        if (input.checked) values[input.name] = true;
      } else if (input.name === "color" || input.name === "hoverBackground" || input.name === "hoverColor") {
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
    itemStyle = values;
    emitOptions();
    bindPreview();
    options.onItemStyleChange?.({ ...itemStyle });
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:itemstylechange", { detail: { ...itemStyle } })
    );
  }

  function openEditor(item: EditableCommand | null): void {
    editingId = item?.id ?? null;
    const labelInput = form.elements.namedItem("label");
    const typeInput = form.elements.namedItem("itemType");
    const iconTextInput = form.elements.namedItem("iconText");
    const iconClassInput = form.elements.namedItem("iconClass");
    const shortcutInput = form.elements.namedItem("shortcut");
    const badgeEnabled = form.elements.namedItem("badgeEnabled");
    const badgeText = form.elements.namedItem("badgeText");
    const badgeColor = form.elements.namedItem("badgeColor");
    const badgeBackgroundColor = form.elements.namedItem("badgeBackgroundColor");
    const badgeAriaLabel = form.elements.namedItem("badgeAriaLabel");
    const disabledInput = form.elements.namedItem("disabled");
    const fileInput = form.elements.namedItem("input");
    const checkedInput = form.elements.namedItem("checked");
    const radioGroupInput = form.elements.namedItem("radioGroup");
    if (!(labelInput instanceof HTMLInputElement)) return;
    if (!(typeInput instanceof HTMLSelectElement)) return;
    if (!(iconTextInput instanceof HTMLInputElement)) return;
    if (!(iconClassInput instanceof HTMLInputElement)) return;
    if (!(shortcutInput instanceof HTMLInputElement)) return;
    if (!(badgeEnabled instanceof HTMLInputElement)) return;
    if (!(badgeText instanceof HTMLInputElement)) return;
    if (!(badgeColor instanceof HTMLInputElement)) return;
    if (!(badgeBackgroundColor instanceof HTMLInputElement)) return;
    if (!(badgeAriaLabel instanceof HTMLInputElement)) return;
    if (!(disabledInput instanceof HTMLInputElement)) return;
    if (!(fileInput instanceof HTMLInputElement)) return;
    if (!(checkedInput instanceof HTMLInputElement)) return;
    if (!(radioGroupInput instanceof HTMLInputElement)) return;
    const iconFields = readIconFields(item?.icon);
    typeInput.value =
      item?.type === "checkbox"
        ? "checkbox"
        : item?.type === "radio"
          ? "radio"
          : "action";
    editorTitle.textContent = item ? "Edit item" : "New action";
    labelInput.value = item?.label ?? "New action";
    iconTextInput.value = iconFields.text || (item ? "" : "●");
    iconClassInput.value = iconFields.className;
    shortcutInput.value = item?.shortcut ?? "";
    badgeEnabled.checked = item?.badge !== undefined;
    badgeText.value = item?.badge?.text === undefined ? "" : String(item.badge.text);
    badgeColor.value = item?.badge?.color ?? "";
    badgeBackgroundColor.value = item?.badge?.backgroundColor ?? "";
    badgeAriaLabel.value = item?.badge?.ariaLabel ?? "";
    badgeColor.setCustomValidity("");
    badgeBackgroundColor.setCustomValidity("");
    syncBadgeFields(badgeEnabled.checked);
    disabledInput.checked = Boolean(item?.disabled);
    fileInput.checked = Boolean(item && item.type === undefined && item.input);
    checkedInput.checked =
      (item?.type === "checkbox" || item?.type === "radio") &&
      item.checked;
    radioGroupInput.value = item?.type === "radio" ? item.radioGroup : "default";
    syncEditorTypeFields(typeInput.value);
    deleteBtn.hidden = !item;
    dialog.showModal();
    labelInput.focus();
    labelInput.select();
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
    const checkedField = query(container, "[data-checked-field]");
    const fileInputField = query(container, "[data-file-input-field]");
    const radioGroupField = query(container, "[data-radio-group-field]");
    checkedField.hidden = type === "action";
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
    if (data.get("badgeEnabled") === "on" && !validateBadgeColors()) return;
    const label = String(data.get("label") ?? "").trim() || "Untitled";
    const icon = writeIcon(
      String(data.get("iconText") ?? ""),
      String(data.get("iconClass") ?? "")
    );
    const itemType = String(data.get("itemType") ?? "action");
    const shortcut = String(data.get("shortcut") ?? "").trim();
    const disabled = data.get("disabled") === "on";
    const input = data.get("input") === "on";
    const checked = data.get("checked") === "on";
    const radioGroup =
      String(data.get("radioGroup") ?? "").trim() || "default";
    const existing = editingId ? findItem(items, editingId)?.item : undefined;
    const badge = readBadge(data, existing?.type === "separator" ? undefined : existing?.badge);
    const id = existing?.id ?? emptyItem(label).id;
    const base = {
      id,
      label,
      ...(icon !== undefined ? { icon } : {}),
      ...(disabled ? { disabled: true } : {}),
      ...(shortcut ? { shortcut } : {}),
      ...(badge !== undefined ? { badge } : {})
    };
    let updated: EditableCommand;
    if (itemType === "checkbox") {
      updated = { ...base, type: "checkbox", checked };
    } else if (itemType === "radio") {
      updated = { ...base, type: "radio", checked, radioGroup };
    } else {
      updated = {
        ...base,
        ...(input ? { input: true } : {}),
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
    if (target === wrapLabelsInput) {
      setWrapLabels(wrapLabelsInput.checked);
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
      (target.name === "badgeColor" || target.name === "badgeBackgroundColor")
    ) {
      target.setCustomValidity("");
    }
  });

  container.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const addRoot = event.target.closest("[data-add-root]");
    if (addRoot) {
      openEditor(null);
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
      if (!found || found.item.type !== undefined) return;
      if (!found.item.subMenu) found.item.subMenu = [];
      const child = emptyItem("Sub-action");
      found.item.subMenu.push(child);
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
        if (!found || found.item.type !== undefined) return;
        if (!found.item.subMenu) found.item.subMenu = [];
        found.item.subMenu.push(separator);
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
    getWrapLabels: () => wrapLabels,
    setItems(next: PublicMenuItem[]) {
      items = cloneItems(next);
      redraw();
    },
    setTheme,
    setSize,
    setColorScheme,
    setWrapLabels,
    destroy() {
      menu?.destroy();
      menu = null;
      container.innerHTML = "";
    }
  };
}
