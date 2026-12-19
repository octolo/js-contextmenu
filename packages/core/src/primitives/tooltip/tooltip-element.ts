import { applyItemStyle, applyOverlaySpacing } from "../../core/appearance.ts";
import { createContentRow } from "../../core/content-row.ts";
import { createLayoutElement } from "../../layout.ts";
import type { ContentRow, TooltipOptions } from "../../types.ts";

export function appendTooltipContent(
  element: HTMLElement,
  ...children: HTMLElement[]
): void {
  element.appendChild(createLayoutElement(
    "jscm-row jscm-tooltip-surface", children, {}, undefined, element.ownerDocument
  ));
}

export function createTooltipContent(
  doc: Document,
  value: string | ContentRow
): HTMLElement {
  const content = createContentRow(
    typeof value === "string" ? { label: value } : value, doc
  );
  content.classList.add("jscm-tooltip-content");
  return content;
}

export function createTooltipElement(
  doc: Document,
  options: TooltipOptions
): HTMLDivElement {
  const element = doc.createElement("div");
  element.className = `jscm-context-menu jscm-tooltip ${options.size ?? "small"}`;
  element.dataset.jscmTheme = options.theme ?? "default";
  element.dataset.jscmColorScheme = options.colorScheme ?? "auto";
  if (options.wrapLabels) element.dataset.jscmWrapLabels = "true";
  element.hidden = true;
  if (options.itemStyle) applyItemStyle(element, options.itemStyle);
  applyOverlaySpacing(element, options);
  if (options.radius !== undefined) {
    element.style.setProperty("border-radius", options.radius);
  }
  return element;
}
