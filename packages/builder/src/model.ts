import { escapeText, iconPreview } from "@octolo/js-overlay";
import type {
  ElementAppearance,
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
} from "@octolo/js-overlay";
import type {
  EditableActionItem,
  EditableBlock,
  EditableCheckboxItem,
  EditableHeading,
  EditableItem,
  EditableItemTrigger,
  EditableRadioItem,
  EditableSeparator,
  TriggerKind
} from "./types.ts";

export type FindResult = {
  item: EditableItem;
  list: EditableItem[];
  index: number;
  triggerParent?: TriggerHost;
};

type TriggerHost = EditableActionItem | EditableCheckboxItem | EditableRadioItem;

let idCounter = 0;

export function nextId(prefix = "jsob"): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

export function cloneItems(items: PublicMenuItem[]): EditableItem[] {
  return items.map((item) => {
    const id = item.id || nextId();
    if (item.type === "heading") {
      return {
        type: "heading", id, label: item.label, ...clonedAppearance(item.appearance)
      };
    }
    if (item.type === "separator") {
      return { type: "separator", id, ...clonedAppearance(item.appearance) };
    }
    if (item.type === "block") {
      return cloneBlock(item, id);
    }
    const base = { id, ...cloneItemFields(item) };
    if (item.type === "checkbox") {
      return {
        ...base,
        type: "checkbox" as const,
        checked: item.checked,
        ...cloneTriggerField(item)
      };
    }
    if (item.type === "radio") {
      return {
        ...base,
        type: "radio" as const,
        checked: item.checked,
        radioGroup: item.radioGroup,
        ...cloneTriggerField(item)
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
    ...(item.items ? { items: cloneItems(item.items) } : {}),
    ...cloneTriggerField(item)
  };
}

function cloneTriggerField(item: { trigger?: PublicMenuActionItem["trigger"] }) {
  return item.trigger ? { trigger: cloneTrigger(item.trigger) } : {};
}

function cloneTrigger(trigger: NonNullable<PublicMenuActionItem["trigger"]>): EditableItemTrigger {
  return {
    id: nextId("jsob-trigger"),
    kind: trigger.kind as TriggerKind,
    ...(trigger.options ? { options: { ...trigger.options } } : {}),
    items: cloneItems(trigger.items ?? [])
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

function clonedAppearance(appearance: ElementAppearance | undefined): {
  appearance?: ElementAppearance;
} {
  if (!appearance) return {};
  return {
    appearance: {
      ...appearance,
      ...(appearance.style ? { style: { ...appearance.style } } : {})
    }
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
    ...clonedAppearance(item.appearance),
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
      const out: PublicMenuHeading = {
        type: "heading", label: item.label, ...clonedAppearance(item.appearance)
      };
      return out;
    }
    if (item.type === "separator") {
      return { type: "separator", ...clonedAppearance(item.appearance) };
    }
    if (item.type === "block") {
      return publicBlock(item);
    }
    if (item.type === "checkbox") {
      const out: PublicMenuCheckboxItem = {
        ...publicItemFields(item),
        type: "checkbox",
        checked: item.checked,
        ...publicTriggerField(item)
      };
      return out;
    }
    if (item.type === "radio") {
      const out: PublicMenuRadioItem = {
        ...publicItemFields(item),
        type: "radio",
        checked: item.checked,
        radioGroup: item.radioGroup,
        ...publicTriggerField(item)
      };
      return out;
    }
    return publicAction(item);
  });
}

function publicTriggerField(item: { trigger?: EditableItemTrigger }) {
  return item.trigger ? { trigger: publicTrigger(item.trigger) } : {};
}

function publicTrigger(trigger: EditableItemTrigger) {
  return {
    kind: trigger.kind,
    ...(trigger.options ? { options: { ...trigger.options } } : {}),
    ...(trigger.items.length > 0 ? { items: toPublic(trigger.items) } : {})
  };
}

function publicAction(item: EditableActionItem): PublicMenuActionItem {
  return {
    ...publicItemFields(item),
    ...presentation(item),
    ...linkFields(item),
    ...(item.input ? { input: true } : {}),
    ...(item.subMenu
      ? { subMenu: toPublic(item.subMenu) }
      : {}),
    ...(item.items ? { items: toPublic(item.items) } : {}),
    ...publicTriggerField(item)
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

function findInTrigger(
  item: EditableItem,
  list: EditableItem[],
  index: number,
  id: string
): FindResult | null {
  if (!isTriggerHost(item) || !item.trigger) return null;
  if (item.trigger.id === id) {
    return { item, list, index, triggerParent: item };
  }
  return item.trigger.items ? findItem(item.trigger.items, id) : null;
}

function findInChildren(item: EditableItem, id: string): FindResult | null {
  const children = itemChildren(item);
  return children ? findItem(children, id) : null;
}

export function findItem(
  items: EditableItem[],
  id: string | null | undefined
): FindResult | null {
  if (!id) return null;
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (!item) continue;
    if (item.id === id) return { item, list: items, index };
    const triggerMatch = findInTrigger(item, items, index, id);
    if (triggerMatch) return triggerMatch;
    const childMatch = findInChildren(item, id);
    if (childMatch) return childMatch;
  }
  return null;
}

export function findTriggerHost(
  items: EditableItem[],
  triggerId: string | null | undefined
): TriggerHost | null {
  const found = findItem(items, triggerId);
  return found?.triggerParent ?? null;
}

function isTriggerHost(item: EditableItem): item is TriggerHost {
  return item.type === undefined || item.type === "checkbox" || item.type === "radio";
}

function itemChildren(item: EditableItem): EditableItem[] | undefined {
  if (item.type === "block") return item.items;
  return item.type === undefined ? item.items ?? item.subMenu : undefined;
}

export function removeItem(items: EditableItem[], id: string): boolean {
  const found = findItem(items, id);
  if (!found) return false;
  if (found.triggerParent?.trigger?.id === id) {
    delete found.triggerParent.trigger;
    return true;
  }
  found.list.splice(found.index, 1);
  return true;
}

export function isNotificationTrigger(kind: string): boolean {
  return kind === "toast" || kind === "snackbar";
}

export function emptyTrigger(kind: TriggerKind): EditableItemTrigger {
  const label = isNotificationTrigger(kind) ? "Message" : "Content";
  return {
    id: nextId("jsob-trigger"),
    kind,
    items: [{ id: nextId(), label, icon: "●" }]
  };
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
  return `<button type="button" class="jsob-icon" data-${name}="${escapeText(id)}" title="${escapeText(title)}" aria-label="${escapeText(title)}">${symbol}</button>`;
}

function stackedActions(label: string, buttons: string): string {
  return `<span class="jsob-stack" role="group" aria-label="${escapeText(label)}">${buttons}</span>`;
}

function moveActions(id: string): string {
  return `<span class="jsob-stack jsob-move" role="group" aria-label="Move item">${actionIcon("up", id, "Move up", "▴")}${actionIcon("down", id, "Move down", "▾")}</span>`;
}

function editAddActions(id: string, add?: string): string {
  const edit = actionIcon("edit", id, "Edit", "⚙");
  if (!add) return edit;
  return stackedActions("Edit and add", `${edit}${add}`);
}

function itemKind(item: EditableItem): string {
  if (item.type === "heading") return "heading";
  if (item.type === "separator") return "separator";
  if (item.type === "checkbox") return `checkbox (${item.checked ? "checked" : "unchecked"})`;
  if (item.type === "radio") return `option (${item.checked ? "selected" : "not selected"})`;
  if (item.type === "block") return item.lines ? `block, ${item.lines} lines` : "block";
  if (item.subMenu) return "submenu";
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

function nodeActions(id: string, { move = true, remove = true } = {}): string {
  return `<span class="jsob-actions">${editAddActions(id, actionIcon("add", id, "Add", "+"))}${
    move ? moveActions(id) : ""
  }${remove ? actionIcon("remove", id, "Delete", "×") : ""}</span>`;
}

function leafActions(id: string): string {
  return nodeActions(id);
}

function nestedActions(id: string): string {
  return nodeActions(id);
}

function separatorActions(id: string): string {
  return nodeActions(id);
}

function headingActions(id: string): string {
  return nodeActions(id);
}

function renderHeading(item: EditableHeading): string {
  const label = escapeText(item.label);
  return `<div class="jsob-item jsob-heading-node" data-node-id="${escapeText(item.id)}" data-capability-kind="heading"><b class="jsob-handle" title="Heading">☰</b><span class="jsob-name" title="${label}"><span class="jsob-title">${label}</span><small>(heading)</small></span>${headingActions(item.id)}</div>`;
}

function triggerTitle(kind: string): string {
  return kind.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function triggerActions(id: string, { add = false } = {}): string {
  return `<span class="jsob-actions">${editAddActions(
    id,
    add ? actionIcon("add", id, "Add", "+") : undefined
  )}${actionIcon("remove", id, "Delete", "×")}</span>`;
}

function renderTrigger(trigger: EditableItemTrigger): string {
  const kind = escapeText(trigger.kind);
  const kindLabel = triggerTitle(trigger.kind);
  const title = escapeText(`Trigger · ${kindLabel}`);
  // Toast/snackbar are a single message row — don't nest another copy of the kind.
  if (isNotificationTrigger(trigger.kind)) {
    const first = trigger.items[0];
    const messageLabel = first && "label" in first ? first.label.trim() : "";
    const message = escapeText(messageLabel || "Message");
    return `<div class="jsob-item jsob-trigger-node" data-node-id="${escapeText(trigger.id)}" data-trigger-kind="${kind}" data-capability-kind="${kind}"><b class="jsob-handle" title="Trigger">↗</b><span class="jsob-name" title="${title}: ${message}"><span class="jsob-title">${title}</span><small>${message}</small></span>${triggerActions(trigger.id)}</div>`;
  }
  return `<div class="jsob-nested jsob-trigger-node" data-node-id="${escapeText(trigger.id)}" data-trigger-kind="${kind}" data-capability-kind="${kind}"><div class="jsob-nested-header"><b class="jsob-handle" title="Trigger">↗</b><strong class="jsob-name" title="${title}"><span class="jsob-title">${title}</span><small>trigger</small></strong>${triggerActions(trigger.id, { add: true })}</div>${renderList(trigger.items, trigger.id, true)}</div>`;
}

function withTrigger(hostHtml: string, item: TriggerHost): string {
  if (!item.trigger) return hostHtml;
  return `<div class="jsob-trigger-host" data-trigger-host="${escapeText(item.id)}">${hostHtml}${renderTrigger(item.trigger)}</div>`;
}

function leafNotes(
  item: Exclude<EditableItem, { type: "separator" | "heading" | "block" }>,
  content: boolean
): string {
  return [
    escapeText(content ? "row" : itemKind(item)),
    content ? compositionNotes(item) : "",
    item.danger ? "destructive" : "",
    item.detail ? "detail" : "",
    item.type === undefined && item.href ? "link" : ""
  ].filter(Boolean).join(", ");
}

function leafIconMarkup(
  item: Exclude<EditableItem, { type: "separator" | "heading" | "block" }>
): { preview: string; iconClass: string; fieldsClass: string } {
  const primaryIcon = item.icon ?? item.icons?.find((icon) => !icon.name)?.icon;
  const fields = readIconFields(primaryIcon);
  return {
    preview: escapeText(iconPreview(primaryIcon) || (fields.className ? "" : "·")),
    iconClass: ["jsob-item-icon", fields.className].filter(Boolean).join(" "),
    fieldsClass: fields.className
  };
}

function renderLeaf(
  item: Exclude<EditableItem, { type: "separator" | "heading" | "block" }>,
  content: boolean
): string {
  const label = escapeText(item.label || (content ? "Row" : ""));
  const notes = leafNotes(item, content);
  const icon = leafIconMarkup(item);
  const shortcut = item.shortcut
    ? `<kbd class="jsob-shortcut">${escapeText(item.shortcut)}</kbd>`
    : "";
  const capability = escapeText(content ? "row" : item.type ?? "action");
  const handleTitle = icon.preview || icon.fieldsClass;
  const row = `<div class="jsob-item" data-node-id="${escapeText(item.id)}" data-capability-kind="${capability}"><b class="jsob-handle" title="${handleTitle}">☰</b><span class="jsob-name" title="${label} (${notes})"><span class="${escapeText(icon.iconClass)}" aria-hidden="true">${icon.preview}</span><span class="jsob-title">${label}</span><small>(${notes})</small></span>${shortcut}${content ? nestedActions(item.id) : leafActions(item.id)}</div>`;
  return withTrigger(row, item);
}

function renderSeparator(item: { id: string }): string {
  return `<div class="jsob-item jsob-separator-node" data-node-id="${escapeText(item.id)}" data-capability-kind="separator"><b class="jsob-handle" title="Separator">☰</b><span class="jsob-separator-preview" role="separator" aria-label="Separator"></span>${separatorActions(item.id)}</div>`;
}

function emptyAddSlot(owner: string): string {
  const id = escapeText(owner);
  return `<button type="button" class="jsob-empty-add" data-add="${id}" aria-label="Add">+</button>`;
}

function renderList(items: EditableItem[], owner: string, content = false): string {
  const body = items.length
    ? items.map((item) => renderNode(item, content)).join("")
    : emptyAddSlot(owner);
  return `<div class="jsob-list" data-list="${escapeText(owner)}">${body}</div>`;
}

function renderNested(item: EditableActionItem, content: boolean): string {
  const preview = iconPreview(item.icon) || "▸";
  const children = item.items ?? item.subMenu ?? [];
  return withTrigger(
    renderNestedNode(item.id, preview, item.label || "Row", content ? "row" : "submenu", children, content),
    item
  );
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
  const capability = escapeText(kind === "submenu" ? "action" : kind.startsWith("block") ? "block" : kind);
  return `<div class="jsob-nested" data-node-id="${safeId}" data-capability-kind="${capability}"><div class="jsob-nested-header"><b class="jsob-handle" title="${safeHandleTitle}">☰</b><strong class="jsob-name" title="${safeTitle}"><span class="jsob-title">${safeTitle}</span><small>${escapeText(kind)}</small></strong>${nestedActions(id)}</div>${renderList(children, id, content)}</div>`;
}

function renderNode(item: EditableItem, content: boolean): string {
  if (item.type === "heading") return renderHeading(item);
  if (item.type === "separator") return renderSeparator(item);
  if (item.type === "block") return renderBlock(item, content);
  // Keep empty subMenu arrays as nested hosts so "+" can fill them.
  if (item.type === undefined && (item.items || item.subMenu)) {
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
  const rootKind = escapeText(kind === "menu" ? "menu" : kind);
  const rootActions = editAddActions("root", actionIcon("add", "root", "Add", "+"));
  return `<div class="jsob-nested jsob-root" data-capability-kind="${rootKind}"><div class="jsob-nested-header"><strong class="jsob-name" title="${heading}"><span class="jsob-title">${heading}</span><small>${escapeText(kind)}</small></strong><span class="jsob-actions">${rootActions}</span></div>${renderList(items, "root", content)}</div>`;
}
