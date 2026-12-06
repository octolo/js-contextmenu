import { escapeText, iconPreview } from "@octolo/js-contextmenu";
import type {
  MenuIcon,
  PublicMenuActionItem,
  PublicMenuBlock,
  PublicMenuCheckboxItem,
  PublicMenuHeading,
  PublicMenuInlineAction,
  PublicMenuItem,
  PublicMenuRadioItem
} from "@octolo/js-contextmenu";
import type {
  EditableActionItem,
  EditableBlock,
  EditableHeading,
  EditableItem,
  EditableSeparator
} from "./types.ts";

let idCounter = 0;

export function nextId(prefix = "jscmb"): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

export function cloneItems(items: PublicMenuItem[]): EditableItem[] {
  return items.map((item) => {
    const id = item.id && item.id.length > 0 ? item.id : nextId();
    if (item.type === "heading") {
      return { type: "heading", id, label: item.label };
    }
    if (item.type === "separator") return { type: "separator", id };
    if (item.type === "block") {
      return {
        type: "block",
        id,
        ...(item.lines !== undefined ? { lines: item.lines } : {}),
        items: cloneItems(item.items ?? [])
      };
    }
    if (item.type === "checkbox") {
      return {
        type: "checkbox",
        id,
        label: item.label,
        checked: item.checked,
        ...(item.icon !== undefined ? { icon: cloneIcon(item.icon) } : {}),
        ...(item.disabled !== undefined ? { disabled: item.disabled } : {}),
        ...(item.shortcut !== undefined ? { shortcut: item.shortcut } : {}),
        ...(item.badge !== undefined ? { badge: { ...item.badge } } : {}),
        ...(item.inlineActions !== undefined ? { inlineActions: cloneInlineActions(item.inlineActions) } : {}),
        ...presentation(item)
      };
    }
    if (item.type === "radio") {
      return {
        type: "radio",
        id,
        label: item.label,
        checked: item.checked,
        radioGroup: item.radioGroup,
        ...(item.icon !== undefined ? { icon: cloneIcon(item.icon) } : {}),
        ...(item.disabled !== undefined ? { disabled: item.disabled } : {}),
        ...(item.shortcut !== undefined ? { shortcut: item.shortcut } : {}),
        ...(item.badge !== undefined ? { badge: { ...item.badge } } : {}),
        ...(item.inlineActions !== undefined ? { inlineActions: cloneInlineActions(item.inlineActions) } : {}),
        ...presentation(item)
      };
    }
    return {
      id,
      label: item.label,
      ...(item.icon !== undefined ? { icon: cloneIcon(item.icon) } : {}),
      ...(item.disabled !== undefined ? { disabled: item.disabled } : {}),
      ...(item.shortcut !== undefined ? { shortcut: item.shortcut } : {}),
      ...(item.badge !== undefined ? { badge: { ...item.badge } } : {}),
      ...(item.inlineActions !== undefined ? { inlineActions: cloneInlineActions(item.inlineActions) } : {}),
      ...(item.input !== undefined ? { input: item.input } : {}),
      ...presentation(item),
      ...linkFields(item),
      ...(item.subMenu ? { subMenu: cloneItems(item.subMenu) } : {})
    };
  });
}

function presentation(item: { danger?: boolean; detail?: string }): { danger?: true; detail?: string } {
  return {
    ...(item.danger ? { danger: true as const } : {}),
    ...(item.detail ? { detail: item.detail } : {})
  };
}

function linkFields(item: { href?: string; target?: string }): { href?: string; target?: string } {
  return {
    ...(item.href ? { href: item.href } : {}),
    ...(item.target ? { target: item.target } : {})
  };
}

function cloneInlineActions(actions: PublicMenuInlineAction[]): PublicMenuInlineAction[] {
  return actions.map((action) => ({ ...action, icon: cloneIcon(action.icon) }));
}

function cloneIcon(icon: string | MenuIcon): string | MenuIcon {
  if (typeof icon === "string") return icon;
  return {
    ...(icon.class !== undefined ? { class: icon.class } : {}),
    ...(icon.text !== undefined ? { text: icon.text } : {})
  };
}

export function toPublic(items: EditableItem[]): PublicMenuItem[] {
  return items.map((item) => {
    if (item.type === "heading") {
      const out: PublicMenuHeading = { type: "heading", label: item.label };
      return out;
    }
    if (item.type === "separator") return { type: "separator" };
    if (item.type === "block") {
      const out: PublicMenuBlock = { type: "block" };
      if (item.lines !== undefined) out.lines = item.lines;
      if (item.items.length > 0) out.items = toPublic(item.items);
      return out;
    }
    if (item.type === "checkbox") {
      const out: PublicMenuCheckboxItem = {
        type: "checkbox",
        label: item.label,
        checked: item.checked
      };
      const icon = publicIcon(item.icon);
      if (icon !== undefined) out.icon = icon;
      if (item.disabled) out.disabled = true;
      if (item.shortcut) out.shortcut = item.shortcut;
      if (item.badge !== undefined) out.badge = { ...item.badge };
      if (item.inlineActions !== undefined) out.inlineActions = cloneInlineActions(item.inlineActions);
      Object.assign(out, presentation(item));
      return out;
    }
    if (item.type === "radio") {
      const out: PublicMenuRadioItem = {
        type: "radio",
        label: item.label,
        checked: item.checked,
        radioGroup: item.radioGroup
      };
      const icon = publicIcon(item.icon);
      if (icon !== undefined) out.icon = icon;
      if (item.disabled) out.disabled = true;
      if (item.shortcut) out.shortcut = item.shortcut;
      if (item.badge !== undefined) out.badge = { ...item.badge };
      if (item.inlineActions !== undefined) out.inlineActions = cloneInlineActions(item.inlineActions);
      Object.assign(out, presentation(item));
      return out;
    }
    const out: PublicMenuActionItem = { label: item.label };
    const icon = publicIcon(item.icon);
    if (icon !== undefined) out.icon = icon;
    if (item.disabled) out.disabled = true;
    if (item.shortcut) out.shortcut = item.shortcut;
    if (item.badge !== undefined) out.badge = { ...item.badge };
    if (item.inlineActions !== undefined) out.inlineActions = cloneInlineActions(item.inlineActions);
    if (item.input) out.input = true;
    Object.assign(out, presentation(item), linkFields(item));
    if (item.subMenu && item.subMenu.length > 0) out.subMenu = toPublic(item.subMenu);
    return out;
  });
}

function publicIcon(icon: string | MenuIcon | undefined): string | MenuIcon | undefined {
  if (icon == null || icon === "") return undefined;
  if (typeof icon === "string") return icon;
  const out: MenuIcon = {};
  if (icon.class) out.class = icon.class;
  if (icon.text) out.text = icon.text;
  if (!out.class && !out.text) return undefined;
  if (out.class && !out.text) return out;
  if (!out.class && out.text) return out.text;
  return out;
}

export function findItem(
  items: EditableItem[],
  id: string | null | undefined
): { item: EditableItem; list: EditableItem[]; index: number } | null {
  if (!id) return null;
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (!item) continue;
    if (item.id === id) return { item, list: items, index };
    const children = item.type === "block" ? item.items : item.type === undefined ? item.subMenu : undefined;
    if (children) {
      const nested = findItem(children, id);
      if (nested) return nested;
    }
  }
  return null;
}

export function removeItem(items: EditableItem[], id: string): boolean {
  const found = findItem(items, id);
  if (!found) return false;
  found.list.splice(found.index, 1);
  return true;
}

export function moveItem(items: EditableItem[], id: string, direction: -1 | 1): boolean {
  const found = findItem(items, id);
  if (!found) return false;
  const target = found.index + direction;
  if (target < 0 || target >= found.list.length) return false;
  const current = found.list[found.index];
  const swap = found.list[target];
  if (!current || !swap) return false;
  found.list[found.index] = swap;
  found.list[target] = current;
  return true;
}

export function emptyItem(label = "New action"): EditableActionItem {
  return { id: nextId(), label, icon: "●" };
}

export function emptySeparator(): EditableSeparator {
  return { type: "separator", id: nextId() };
}

export function emptyHeading(label = "New section"): EditableHeading {
  return { type: "heading", id: nextId(), label };
}

export function emptyBlock(): EditableBlock {
  return { type: "block", id: nextId(), items: [] };
}

export function readIconFields(icon: string | MenuIcon | undefined): { text: string; className: string } {
  if (icon == null || icon === "") return { text: "", className: "" };
  if (typeof icon === "string") return { text: icon, className: "" };
  return { text: icon.text ?? "", className: icon.class ?? "" };
}

export function writeIcon(text: string, className: string): string | MenuIcon | undefined {
  const trimmedText = text.trim();
  const trimmedClass = className.trim();
  if (!trimmedText && !trimmedClass) return undefined;
  if (trimmedClass) {
    return {
      ...(trimmedClass ? { class: trimmedClass } : {}),
      ...(trimmedText ? { text: trimmedText } : {})
    };
  }
  return trimmedText;
}

function actionIcon(name: string, id: string, title: string, symbol: string): string {
  return `<button type="button" class="jscmb-icon" data-${name}="${escapeText(id)}" title="${escapeText(title)}" aria-label="${escapeText(title)}">${symbol}</button>`;
}

function itemKind(item: EditableItem): string {
  if (item.type === "heading") return "heading";
  if (item.type === "separator") return "separator";
  if (item.type === "checkbox") return `checkbox (${item.checked ? "checked" : "unchecked"})`;
  if (item.type === "radio") return `option (${item.checked ? "selected" : "not selected"})`;
  if (item.type === "block") return item.lines ? `block, ${item.lines} lines` : "block";
  if (item.subMenu && item.subMenu.length > 0) return "submenu";
  if (item.input) return "file";
  if (item.disabled) return "disabled";
  return "action";
}

function leafActions(id: string, canHaveChildren: boolean): string {
  const addChild = canHaveChildren
    ? actionIcon("add-child", id, "Add sub-item", "▣")
    : "";
  return `<span class="jscmb-actions">${actionIcon("edit", id, "Edit", "⚙")}${addChild}${actionIcon("up", id, "Move up", "↑")}${actionIcon("down", id, "Move down", "↓")}${actionIcon("remove", id, "Delete", "×")}</span>`;
}

function nestedActions(id: string): string {
  return `<span class="jscmb-actions">${actionIcon("add-child", id, "Add sub-item", "▣")}${actionIcon("add-heading", id, "Add heading", "T")}${actionIcon("add-separator", id, "Add separator", "―")}${actionIcon("add-block", id, "Add block", "▢")}${actionIcon("edit", id, "Edit", "⚙")}${actionIcon("up", id, "Move up", "↑")}${actionIcon("down", id, "Move down", "↓")}${actionIcon("remove", id, "Delete", "×")}</span>`;
}

function separatorActions(id: string): string {
  return `<span class="jscmb-actions">${actionIcon("up", id, "Move up", "↑")}${actionIcon("down", id, "Move down", "↓")}${actionIcon("remove", id, "Delete", "×")}</span>`;
}

function headingActions(id: string): string {
  return `<span class="jscmb-actions">${actionIcon("edit", id, "Edit", "⚙")}${actionIcon("up", id, "Move up", "↑")}${actionIcon("down", id, "Move down", "↓")}${actionIcon("remove", id, "Delete", "×")}</span>`;
}

function renderHeading(item: EditableHeading): string {
  const label = escapeText(item.label);
  return `<div class="jscmb-item jscmb-heading-node" data-node-id="${escapeText(item.id)}"><b class="jscmb-handle" title="Heading">☰</b><span class="jscmb-name" title="${label}">${label} <small>(heading)</small></span>${headingActions(item.id)}</div>`;
}

function renderLeaf(
  item: Exclude<EditableItem, { type: "separator" | "heading" | "block" }>
): string {
  const label = escapeText(item.label);
  const kind = escapeText(itemKind(item));
  const notes = [
    kind,
    item.danger ? "destructive" : "",
    item.detail ? "detail" : "",
    item.type === undefined && item.href ? "link" : ""
  ].filter(Boolean).join(", ");
  const fields = readIconFields(item.icon);
  const preview = escapeText(iconPreview(item.icon) || (fields.className ? "" : "·"));
  const iconClass = ["jscmb-item-icon", fields.className].filter(Boolean).join(" ");
  const shortcut = item.shortcut
    ? `<kbd class="jscmb-shortcut">${escapeText(item.shortcut)}</kbd>`
    : "";
  return `<div class="jscmb-item" data-node-id="${escapeText(item.id)}"><b class="jscmb-handle" title="${preview || fields.className}">☰</b><span class="jscmb-name" title="${label} (${notes})"><span class="${escapeText(iconClass)}" aria-hidden="true">${preview}</span>${label} <small>(${notes})</small></span>${shortcut}${leafActions(item.id, item.type === undefined)}</div>`;
}

function renderSeparator(item: { id: string }): string {
  return `<div class="jscmb-item jscmb-separator-node" data-node-id="${escapeText(item.id)}"><b class="jscmb-handle" title="Separator">☰</b><span class="jscmb-separator-preview" role="separator" aria-label="Separator"></span>${separatorActions(item.id)}</div>`;
}

function renderList(items: EditableItem[], owner: string): string {
  const body = items.length
    ? items.map(renderNode).join("")
    : "<em>Add an item…</em>";
  return `<div class="jscmb-list" data-list="${escapeText(owner)}">${body}</div>`;
}

function renderNested(item: EditableActionItem): string {
  const label = escapeText(item.label);
  const preview = escapeText(iconPreview(item.icon) || "▸");
  const children = item.subMenu ?? [];
  return `<div class="jscmb-nested" data-node-id="${escapeText(item.id)}"><div class="jscmb-nested-header"><b class="jscmb-handle" title="${preview}">☰</b><strong class="jscmb-name" title="${label}"><span class="jscmb-title">${label}</span><small>submenu</small></strong>${nestedActions(item.id)}</div>${renderList(children, item.id)}</div>`;
}

function renderBlock(item: EditableBlock): string {
  const children = item.items ?? [];
  const kind = item.lines ? `block, ${item.lines} lines` : "block";
  return `<div class="jscmb-nested" data-node-id="${escapeText(item.id)}"><div class="jscmb-nested-header"><b class="jscmb-handle" title="Block">☰</b><strong class="jscmb-name" title="Block"><span class="jscmb-title">Block</span><small>${escapeText(kind)}</small></strong>${nestedActions(item.id)}</div>${renderList(children, item.id)}</div>`;
}

function renderNode(item: EditableItem): string {
  if (item.type === "heading") return renderHeading(item);
  if (item.type === "separator") return renderSeparator(item);
  if (item.type === "block") return renderBlock(item);
  if (item.type === undefined && item.subMenu && item.subMenu.length > 0) {
    return renderNested(item);
  }
  return renderLeaf(item);
}

export function renderTree(items: EditableItem[], title = "Menu"): string {
  const heading = escapeText(title);
  return `<div class="jscmb-nested jscmb-root"><div class="jscmb-nested-header"><strong class="jscmb-name" title="${heading}"><span class="jscmb-title">${heading}</span><small>menu</small></strong><span class="jscmb-actions">${actionIcon("add-root", "root", "Add action", "▣")}${actionIcon("add-heading", "root", "Add heading", "T")}${actionIcon("add-separator", "root", "Add separator", "―")}${actionIcon("add-block", "root", "Add block", "▢")}</span></div>${renderList(items, "root")}</div>`;
}
