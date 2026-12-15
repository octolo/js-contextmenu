import { escapeText, iconPreview } from "@octolo/js-contextmenu";
import type {
  MenuIcon,
  LayoutOptions,
  SerializableContent,
  PublicMenuActionItem,
  PublicMenuBlock,
  PublicMenuCheckboxItem,
  PublicMenuHeading,
  PublicMenuInlineAction,
  PublicRowIcon,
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
    const id = item.id || nextId();
    if (item.type === "heading") {
      return { type: "heading", id, label: item.label };
    }
    if (item.type === "separator") return { type: "separator", id };
    if (item.type === "block") {
      return cloneBlock(item, id);
    }
    const base = { id, ...cloneItemFields(item) };
    if (item.type === "checkbox") {
      return {
        ...base,
        type: "checkbox",
        checked: item.checked
      };
    }
    if (item.type === "radio") {
      return {
        ...base,
        type: "radio",
        checked: item.checked,
        radioGroup: item.radioGroup
      };
    }
    return { ...base, ...cloneActionChildren(item) };
  });
}

function cloneActionChildren(item: PublicMenuActionItem) {
  return {
    ...(item.input !== undefined ? { input: item.input } : {}),
    ...linkFields(item),
    ...(item.subMenu ? { subMenu: cloneItems(item.subMenu) } : {}),
    ...(item.items ? { items: cloneItems(item.items) } : {})
  };
}

function cloneBlock(item: PublicMenuBlock, id: string): EditableBlock {
  return {
    type: "block",
    id,
    ...compositionFields(item),
    ...(item.lines !== undefined ? { lines: item.lines } : {}),
    items: cloneItems(item.items ?? [])
  };
}

function cloneItemFields(
  item: PublicMenuActionItem | PublicMenuCheckboxItem | PublicMenuRadioItem
) {
  return {
    ...compositionFields(item),
    label: item.label,
    ...(item.icon !== undefined ? { icon: cloneIcon(item.icon) } : {}),
    ...(item.disabled !== undefined ? { disabled: item.disabled } : {}),
    ...(item.shortcut !== undefined ? { shortcut: item.shortcut } : {}),
    ...(item.badge !== undefined ? { badge: { ...item.badge } } : {}),
    ...(item.icons !== undefined ? { icons: cloneRowIcons(item.icons) } : {}),
    ...(item.inlineActions !== undefined
      ? { inlineActions: cloneInlineActions(item.inlineActions) }
      : {}),
    ...presentation(item)
  };
}

function compositionFields(
  item: LayoutOptions & { content?: SerializableContent }
) {
  return {
    ...(item.padding !== undefined ? { padding: item.padding } : {}),
    ...(item.margin !== undefined ? { margin: item.margin } : {}),
    ...(item.border !== undefined ? { border: item.border } : {}),
    ...(item.grow !== undefined ? { grow: item.grow } : {}),
    ...(item.scroll !== undefined ? { scroll: item.scroll } : {}),
    ...(item.className !== undefined ? { className: item.className } : {}),
    ...(item.content !== undefined ? {
      content: typeof item.content === "string" ? item.content : { ...item.content }
    } : {})
  };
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

function cloneRowIcons(icons: PublicRowIcon[]): PublicRowIcon[] {
  return icons.map((icon) => ({ ...icon, icon: cloneIcon(icon.icon) }));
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
      return publicBlock(item);
    }
    if (item.type === "checkbox") {
      const out: PublicMenuCheckboxItem = {
        ...publicItemFields(item),
        type: "checkbox",
        checked: item.checked
      };
      return out;
    }
    if (item.type === "radio") {
      const out: PublicMenuRadioItem = {
        ...publicItemFields(item),
        type: "radio",
        checked: item.checked,
        radioGroup: item.radioGroup
      };
      return out;
    }
    return publicAction(item);
  });
}

function publicAction(item: EditableActionItem): PublicMenuActionItem {
  return {
    ...publicItemFields(item),
    ...presentation(item),
    ...linkFields(item),
    ...(item.input ? { input: true } : {}),
    ...(item.subMenu?.length ? { subMenu: toPublic(item.subMenu) } : {}),
    ...(item.items ? { items: toPublic(item.items) } : {})
  };
}

function publicBlock(item: EditableBlock): PublicMenuBlock {
  const out: PublicMenuBlock = { type: "block", ...compositionFields(item) };
  if (item.lines !== undefined) out.lines = item.lines;
  if (item.items.length > 0) out.items = toPublic(item.items);
  return out;
}

function publicItemFields(
  item: Exclude<EditableItem, { type: "heading" | "separator" | "block" }>
) {
  const out: PublicMenuActionItem = { label: item.label, ...compositionFields(item) };
  const icon = publicIcon(item.icon);
  if (icon !== undefined) out.icon = icon;
  if (item.disabled) out.disabled = true;
  if (item.shortcut) out.shortcut = item.shortcut;
  if (item.badge !== undefined) out.badge = { ...item.badge };
  if (item.icons !== undefined) out.icons = cloneRowIcons(item.icons);
  if (item.inlineActions !== undefined) {
    out.inlineActions = cloneInlineActions(item.inlineActions);
  }
  return { ...out, ...presentation(item) };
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
    const children = itemChildren(item);
    if (children) {
      const nested = findItem(children, id);
      if (nested) return nested;
    }
  }
  return null;
}

function itemChildren(item: EditableItem): EditableItem[] | undefined {
  if (item.type === "block") return item.items;
  return item.type === undefined ? item.items ?? item.subMenu : undefined;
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
  return `<button type="button" class="jscmb-icon" data-${name}="${escapeText(id)}" title="${escapeText(title)}" aria-label="${escapeText(title)}"${name === "more" ? ' aria-haspopup="menu"' : ""}>${symbol}</button>`;
}

function moveActions(id: string): string {
  return `<span class="jscmb-move" role="group" aria-label="Move item">${actionIcon("up", id, "Move up", "▴")}${actionIcon("down", id, "Move down", "▾")}</span>`;
}

function moreActions(id: string): string {
  return actionIcon("more", id, "More actions", "⋯");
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

function compositionNotes(item: { grow?: boolean; scroll?: boolean; content?: SerializableContent }): string {
  return [
    item.grow ? "fill" : "",
    item.scroll ? "scroll" : "",
    item.content !== undefined ? typeof item.content === "string" ? "text" : "HTML" : ""
  ].filter(Boolean).join(", ");
}

function leafActions(id: string, canHaveChildren: boolean): string {
  const addChild = canHaveChildren
    ? actionIcon("add-child", id, "Add sub-item", "▣")
    : "";
  return `<span class="jscmb-actions">${moreActions(id)}${actionIcon("edit", id, "Edit", "⚙")}${addChild}${moveActions(id)}${actionIcon("remove", id, "Delete", "×")}</span>`;
}

function nestedActions(id: string, content = false): string {
  return `<span class="jscmb-actions">${moreActions(id)}${actionIcon("add-child", id, content ? "Add row" : "Add sub-item", "▣")}${actionIcon("add-heading", id, "Add heading", "T")}${actionIcon("add-separator", id, "Add separator", "―")}${actionIcon("add-block", id, "Add block", "▢")}${actionIcon("edit", id, "Edit", "⚙")}${moveActions(id)}${actionIcon("remove", id, "Delete", "×")}</span>`;
}

function separatorActions(id: string): string {
  return `<span class="jscmb-actions">${moveActions(id)}${actionIcon("remove", id, "Delete", "×")}</span>`;
}

function headingActions(id: string): string {
  return `<span class="jscmb-actions">${moreActions(id)}${actionIcon("edit", id, "Edit", "⚙")}${moveActions(id)}${actionIcon("remove", id, "Delete", "×")}</span>`;
}

function renderHeading(item: EditableHeading): string {
  const label = escapeText(item.label);
  return `<div class="jscmb-item jscmb-heading-node" data-node-id="${escapeText(item.id)}"><b class="jscmb-handle" title="Heading">☰</b><span class="jscmb-name" title="${label}"><span class="jscmb-title">${label}</span><small>(heading)</small></span>${headingActions(item.id)}</div>`;
}

function renderLeaf(
  item: Exclude<EditableItem, { type: "separator" | "heading" | "block" }>,
  content: boolean
): string {
  const label = escapeText(item.label || (content ? "Row" : ""));
  const kind = escapeText(content ? "row" : itemKind(item));
  const notes = [
    kind,
    content ? compositionNotes(item) : "",
    item.danger ? "destructive" : "",
    item.detail ? "detail" : "",
    item.type === undefined && item.href ? "link" : ""
  ].filter(Boolean).join(", ");
  const primaryIcon = item.icon ?? item.icons?.find((icon) => !icon.name)?.icon;
  const fields = readIconFields(primaryIcon);
  const preview = escapeText(iconPreview(primaryIcon) || (fields.className ? "" : "·"));
  const iconClass = ["jscmb-item-icon", fields.className].filter(Boolean).join(" ");
  const shortcut = item.shortcut
    ? `<kbd class="jscmb-shortcut">${escapeText(item.shortcut)}</kbd>`
    : "";
  return `<div class="jscmb-item" data-node-id="${escapeText(item.id)}"><b class="jscmb-handle" title="${preview || fields.className}">☰</b><span class="jscmb-name" title="${label} (${notes})"><span class="${escapeText(iconClass)}" aria-hidden="true">${preview}</span><span class="jscmb-title">${label}</span><small>(${notes})</small></span>${shortcut}${content ? nestedActions(item.id, true) : leafActions(item.id, item.type === undefined)}</div>`;
}

function renderSeparator(item: { id: string }): string {
  return `<div class="jscmb-item jscmb-separator-node" data-node-id="${escapeText(item.id)}"><b class="jscmb-handle" title="Separator">☰</b><span class="jscmb-separator-preview" role="separator" aria-label="Separator"></span>${separatorActions(item.id)}</div>`;
}

function renderList(items: EditableItem[], owner: string, content = false): string {
  const body = items.length
    ? items.map((item) => renderNode(item, content)).join("")
    : content ? "" : "<em>Add an item…</em>";
  return `<div class="jscmb-list" data-list="${escapeText(owner)}">${body}</div>`;
}

function renderNested(item: EditableActionItem, content: boolean): string {
  const preview = iconPreview(item.icon) || "▸";
  const children = item.items ?? item.subMenu ?? [];
  return renderNestedNode(item.id, preview, item.label || "Row", content ? "row" : "submenu", children, content);
}

function renderBlock(item: EditableBlock, content: boolean): string {
  const children = item.items ?? [];
  const kind = [item.lines ? `block, ${item.lines} lines` : "block", compositionNotes(item)].filter(Boolean).join(", ");
  return renderNestedNode(item.id, "Block", "Block", kind, children, content);
}

function renderNestedNode(
  id: string,
  handleTitle: string,
  title: string,
  kind: string,
  children: EditableItem[],
  content: boolean
): string {
  const safeId = escapeText(id);
  const safeHandleTitle = escapeText(handleTitle);
  const safeTitle = escapeText(title);
  return `<div class="jscmb-nested" data-node-id="${safeId}"><div class="jscmb-nested-header"><b class="jscmb-handle" title="${safeHandleTitle}">☰</b><strong class="jscmb-name" title="${safeTitle}"><span class="jscmb-title">${safeTitle}</span><small>${escapeText(kind)}</small></strong>${nestedActions(id, content)}</div>${renderList(children, id, content)}</div>`;
}

function renderNode(item: EditableItem, content: boolean): string {
  if (item.type === "heading") return renderHeading(item);
  if (item.type === "separator") return renderSeparator(item);
  if (item.type === "block") return renderBlock(item, content);
  if (item.type === undefined && (item.items || item.subMenu?.length)) {
    return renderNested(item, content);
  }
  return renderLeaf(item, content);
}

export function renderTree(
  items: EditableItem[],
  title = "Menu",
  kind = "menu"
): string {
  const heading = escapeText(title);
  const content = kind !== "menu";
  return `<div class="jscmb-nested jscmb-root"><div class="jscmb-nested-header"><strong class="jscmb-name" title="${heading}"><span class="jscmb-title">${heading}</span><small>${escapeText(kind)}</small></strong><span class="jscmb-actions">${moreActions("root")}${actionIcon("add-root", "root", content ? "Add row" : "Add action", "▣")}${actionIcon("add-heading", "root", "Add heading", "T")}${actionIcon("add-separator", "root", "Add separator", "―")}${actionIcon("add-block", "root", "Add block", "▢")}</span></div>${renderList(items, "root", content)}</div>`;
}
