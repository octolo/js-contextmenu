import { applyElementAppearance, validateColor } from "./appearance.ts";
import { resolveIcon } from "./dom.ts";
import { createLayoutElement } from "../layout.ts";
import { appendExternalContent } from "./external-content.ts";
import type {
  ContentRow,
  ContentItem,
  ContentBlock,
  LayoutElement,
  MenuBadge,
  MenuIcon,
  PublicMenuInlineAction,
  RowIcon
} from "../types.ts";

export function writeLabel(
  label: HTMLElement,
  text: string,
  detail?: string
): void {
  if (!detail) {
    label.textContent = text;
    return;
  }
  const title = label.ownerDocument.createElement("span");
  title.className = "jscm-label-text";
  title.textContent = text;
  const extra = label.ownerDocument.createElement("span");
  extra.className = "jscm-detail";
  extra.textContent = detail;
  label.appendChild(title);
  label.appendChild(extra);
}

export function createBadge(badge: MenuBadge, doc = document): HTMLElement {
  validateColor(badge.color, "badge.color");
  validateColor(badge.backgroundColor, "badge.backgroundColor");
  const element = doc.createElement("span");
  const text = badge.text === undefined ? "" : String(badge.text);
  element.className = text ? "jscm-badge" : "jscm-badge jscm-badge-dot";
  element.textContent = text;
  element.setAttribute("role", "img");
  element.setAttribute("aria-label", badge.ariaLabel ??
    (text ? `Notification: ${text}` : "Notification"));
  if (text) element.title = text;
  if (badge.color !== undefined) element.style.color = badge.color;
  if (badge.backgroundColor !== undefined) {
    element.style.backgroundColor = badge.backgroundColor;
  }
  return element;
}

export function createRowIcon(
  doc: Document,
  value: string | MenuIcon | undefined,
  className = "jscm-icon",
  iconClass?: string
): HTMLElement | null {
  const icon = resolveIcon(value, iconClass);
  if (!icon) return null;
  const element = doc.createElement("span");
  element.className = [icon.className, className].filter(Boolean).join(" ");
  element.textContent = icon.text;
  element.setAttribute("aria-hidden", "true");
  return element;
}

export function createRowAction(
  doc: Document,
  action: PublicMenuInlineAction,
  iconClassName = "jscm-icon",
  iconClass?: string
): HTMLButtonElement {
  const icon = createRowIcon(doc, action.icon, iconClassName, iconClass);
  if (typeof action.name !== "string" || !action.name.trim() ||
      typeof action.label !== "string" || !action.label.trim() || !icon) {
    throw new TypeError("Inline actions require a name, label and icon");
  }
  const button = createActionButton(doc, action.label, icon, action.showLabel);
  button.className = "jscm-action jscm-inline-action";
  button.dataset.jscmAction = action.name;
  button.disabled = Boolean(action.disabled);
  return button;
}

export function rowIcons(
  content: Pick<ContentRow, "inlineActions" | "icons">
): RowIcon[] {
  const actions = content.inlineActions ?? [];
  for (const action of actions) {
    if (typeof action.name !== "string" || !action.name.trim()) {
      throw new TypeError("Inline actions require a name, label and icon");
    }
  }
  return [...actions, ...content.icons ?? []];
}

export function rowIconPosition(icon: RowIcon): "left" | "right" {
  if (icon.position !== undefined &&
      icon.position !== "left" && icon.position !== "right") {
    throw new TypeError("Invalid icon position");
  }
  return icon.position ?? (icon.name === undefined ? "left" : "right");
}

export function createRowVisual(
  doc: Document,
  icon: RowIcon,
  iconClassName = "jscm-icon",
  iconClass?: string
): HTMLElement {
  if (icon.name !== undefined) {
    return createRowAction(doc, icon, iconClassName, iconClass);
  }
  if ("action" in icon || "label" in icon || "disabled" in icon ||
      "showLabel" in icon || "closeOnActivate" in icon) {
    throw new TypeError("Decorative icons cannot have action options");
  }
  const glyph = createRowIcon(doc, icon.icon, iconClassName, iconClass);
  if (!glyph) throw new TypeError("Icons require a symbol or CSS class");
  const element = doc.createElement("span");
  element.className = "jscm-inline-icon";
  element.setAttribute("aria-hidden", "true");
  element.appendChild(glyph);
  return element;
}

export function createActionButton(
  doc: Document,
  label: string,
  icon?: HTMLElement | null,
  showLabel = false
): HTMLButtonElement {
  const button = doc.createElement("button");
  button.type = "button";
  button.className = "jscm-action";
  button.setAttribute("aria-label", label);
  button.title = label;
  if (icon) button.appendChild(icon);
  if (!icon || showLabel) {
    const text = doc.createElement("span");
    text.className = "jscm-action-label";
    text.textContent = label;
    button.dataset.jscmShowLabel = "true";
    button.append(text);
  }
  return button;
}

export function createContentRow(
  content: ContentRow,
  doc = document
): LayoutElement {
  const row = createLayoutElement(
    "jscm-row jscm-content-row", [], content, content.columns, doc
  );
  appendContentRowDetails(row, content, doc);
  appendContentRowActions(row, content, doc);
  if (content.appearance) applyElementAppearance(row, content.appearance);
  return populateContent(row, content);
}

function appendContentRowDetails(
  row: LayoutElement,
  content: ContentRow,
  doc: Document
): void {
  const label = doc.createElement("span");
  label.className = "jscm-label";
  writeLabel(label, content.label, content.detail);
  const icon = content.icon
    ? createRowVisual(doc, { icon: content.icon }) : null;
  if (icon) row.append(icon);
  if (content.label || content.detail) row.append(label);
  if (content.badge) row.append(createBadge(content.badge, doc));
  if (content.shortcut) {
    const shortcut = doc.createElement("span");
    shortcut.className = "jscm-shortcut";
    shortcut.textContent = content.shortcut;
    row.append(shortcut);
  }
}

function appendContentRowActions(
  row: LayoutElement,
  content: ContentRow,
  doc: Document
): void {
  const left: HTMLElement[] = [];
  for (const action of rowIcons(content)) {
    const element = createContentRowAction(row, content, action, doc);
    if (rowIconPosition(action) === "left") left.push(element);
    else row.append(element);
  }
  row.prepend(...left);
}

function createContentRowAction(
  row: LayoutElement,
  content: ContentRow,
  action: RowIcon,
  doc: Document
): HTMLElement {
  if (action.name === undefined) return createRowVisual(doc, action);
  const button = createRowAction(doc, action);
  button.addEventListener("click", () => {
    if (button.disabled) return;
    const EventClass = doc.defaultView?.CustomEvent ?? CustomEvent;
    row.dispatchEvent(new EventClass("jscm:row-action", {
      bubbles: true,
      detail: { name: action.name, item: content, action }
    }));
    action.action?.();
  });
  return button;
}

export function createContentBlock(
  items: readonly ContentItem[] | ContentBlock,
  doc = document
): LayoutElement {
  return createStructuredBlock(
    "type" in items ? items : { type: "block", items: [...items] }, doc
  );
}

function populateContent(
  element: LayoutElement,
  content: ContentRow | ContentBlock
): LayoutElement {
  try {
    if (content.content !== undefined) appendExternalContent(element, content.content);
    for (const child of content.items ?? []) {
      element.append(createContentItem(child, element.ownerDocument));
    }
    return element;
  } catch (error) {
    element.destroy();
    throw error;
  }
}

function createStructuredBlock(item: ContentBlock, doc: Document): LayoutElement {
  if (item.lines !== undefined && (!Number.isInteger(item.lines) || item.lines < 1)) {
    throw new TypeError("Block lines must be an integer of at least 1");
  }
  const block = createLayoutElement("jscm-block", [], item, undefined, doc);
  if (item.lines !== undefined) {
    block.style.maxHeight = `calc(${item.lines} * var(--jscm-row-height, 2.5rem))`;
    block.style.overflowY = "auto";
  }
  if (item.appearance) applyElementAppearance(block, item.appearance);
  return populateContent(block, item);
}

function createContentItem(item: ContentItem, doc: Document): HTMLElement {
  if (item.type === undefined) return createContentRow(item, doc);
  if (item.type === "block") {
    return createStructuredBlock(item, doc);
  }
  if (item.type === "heading") {
    const heading = doc.createElement("h3");
    heading.className = "jscm-heading";
    heading.textContent = item.label;
    if (item.appearance) applyElementAppearance(heading, item.appearance);
    return heading;
  }
  if (item.type === "separator") {
    const separator = doc.createElement("hr");
    if (item.appearance) applyElementAppearance(separator, item.appearance);
    return separator;
  }
  throw new TypeError("Unsupported content item");
}
