import { applyItemStyle, applyOverlaySpacing } from "../../core/appearance.ts";
import { createContentRow } from "../../core/content-row.ts";
import { createLayoutElement } from "../../layout.ts";
import type { ContentRow, TooltipOptions } from "../../types.ts";

export function appendTooltipContent(
  element: HTMLElement,
  ...children: HTMLElement[]
): void {
  element.appendChild(createLayoutElement(
    "jso-row jso-tooltip-surface", children, {}, undefined, element.ownerDocument
  ));
}

export function createTooltipContent(
  doc: Document,
  value: string | ContentRow
): HTMLElement {
  const content = createContentRow(
    typeof value === "string" ? { label: value } : value, doc
  );
  content.classList.add("jso-tooltip-content");
  return content;
}

export function createTooltipElement(
  doc: Document,
  options: TooltipOptions
): HTMLDivElement {
  const element = doc.createElement("div");
  element.className = `jso-context-menu jso-tooltip ${options.size ?? "small"}`;
  element.dataset.jsoTheme = options.theme ?? "default";
  element.dataset.jsoColorScheme = options.colorScheme ?? "auto";
  if (options.wrapLabels) element.dataset.jsoWrapLabels = "true";
  element.hidden = true;
  if (options.itemStyle) applyItemStyle(element, options.itemStyle);
  applyOverlaySpacing(element, options);
  if (options.radius !== undefined) {
    element.style.setProperty("border-radius", options.radius);
  }
  return element;
}
