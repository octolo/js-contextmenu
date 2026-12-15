import type { MenuItemStyle } from "../types.ts";

export function validateColor(value: string | undefined, name: string): void {
  if (value !== undefined && !CSS.supports("color", value)) {
    throw new TypeError(`Invalid CSS color for ${name}: ${value}`);
  }
}

export function validateRadius(radius: string | undefined): void {
  if (radius !== undefined && !CSS.supports("border-radius", radius)) {
    throw new TypeError(`Invalid CSS border radius: ${radius}`);
  }
}

export function applyItemStyle(element: HTMLElement, style: MenuItemStyle): void {
  if (style.borderWidth !== undefined &&
      (typeof style.borderWidth !== "number" ||
       !Number.isFinite(style.borderWidth) || style.borderWidth < 0)) {
    throw new TypeError("Border width must be a non-negative finite number");
  }
  const colors = [
    ["--jscm-custom-bg", style.background],
    ["--jscm-custom-border", style.borderColor],
    ["--jscm-custom-badge-bg", style.badgeBackground],
    ["--jscm-custom-badge-color", style.badgeColor],
    ["--jscm-item-color", style.color],
    ["--jscm-item-hover-bg", style.hoverBackground],
    ["--jscm-item-hover-color", style.hoverColor]
  ] as const;
  for (const [property, value] of colors) {
    validateColor(value, property);
  }
  for (const [property, value] of colors) {
    if (value !== undefined) element.style.setProperty(property, value);
  }
  if (style.borderWidth !== undefined) {
    element.style.setProperty("--jscm-custom-border-width", `${style.borderWidth}px`);
  }
  if (style.bold) element.style.setProperty("--jscm-label-weight", "bold");
  if (style.italic) element.style.setProperty("--jscm-label-style", "italic");
  if (style.underline) element.style.setProperty("--jscm-label-decoration", "underline");
}
