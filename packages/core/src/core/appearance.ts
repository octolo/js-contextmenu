import type { ElementAppearance, MenuItemStyle } from "../types.ts";

export function validateColor(value: string | undefined, name: string): void {
  if (value !== undefined && value !== "" && !CSS.supports("color", value)) {
    throw new TypeError(`Invalid CSS color for ${name}: ${value}`);
  }
}

export function validateRadius(radius: string | undefined): void {
  if (radius !== undefined && !CSS.supports("border-radius", radius)) {
    throw new TypeError(`Invalid CSS border radius: ${radius}`);
  }
}

function styleColor(value: string | undefined): string | undefined {
  return value === "" ? undefined : value;
}

function validateOpacity(value: number | undefined, name: string): void {
  if (value === undefined) return;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new TypeError(`${name} must be a finite number between 0 and 1`);
  }
}

function validateBlur(value: string | undefined, name: string): void {
  if (value === undefined || value === "") return;
  if (!CSS.supports("backdrop-filter", `blur(${value})`) &&
    !CSS.supports("-webkit-backdrop-filter", `blur(${value})`)) {
    throw new TypeError(`Invalid CSS blur length for ${name}: ${value}`);
  }
}

function setStyleVar(
  element: HTMLElement,
  property: string,
  value: string | undefined
): void {
  if (value !== undefined) element.style.setProperty(property, value);
}

function opacityMix(source: string, opacity: number): string {
  return `color-mix(in srgb, ${source} ${opacity * 100}%, transparent)`;
}

function setOpacityVar(
  element: HTMLElement,
  opacityName: string,
  resolvedName: string,
  source: string,
  opacity: number | undefined
): void {
  if (opacity === undefined) return;
  element.style.setProperty(opacityName, String(opacity));
  element.style.setProperty(resolvedName, opacityMix(source, opacity));
}

export function applyItemStyle(element: HTMLElement, style: MenuItemStyle): void {
  if (style.borderWidth !== undefined &&
      (typeof style.borderWidth !== "number" ||
       !Number.isFinite(style.borderWidth) || style.borderWidth < 0)) {
    throw new TypeError("Border width must be a non-negative finite number");
  }
  const colors = [
    ["--jso-custom-bg", styleColor(style.background)],
    ["--jso-custom-border", styleColor(style.borderColor)],
    ["--jso-custom-badge-bg", styleColor(style.badgeBackground)],
    ["--jso-custom-badge-color", styleColor(style.badgeColor)],
    ["--jso-item-color", styleColor(style.color)],
    ["--jso-item-hover-bg", styleColor(style.hoverBackground)],
    ["--jso-item-hover-color", styleColor(style.hoverColor)]
  ] as const;
  for (const [property, value] of colors) {
    validateColor(value, property);
  }
  const opacities = [
    ["backgroundOpacity", style.backgroundOpacity],
    ["borderColorOpacity", style.borderColorOpacity],
    ["badgeBackgroundOpacity", style.badgeBackgroundOpacity],
    ["badgeColorOpacity", style.badgeColorOpacity],
    ["colorOpacity", style.colorOpacity],
    ["hoverBackgroundOpacity", style.hoverBackgroundOpacity],
    ["hoverColorOpacity", style.hoverColorOpacity]
  ] as const;
  for (const [name, value] of opacities) {
    validateOpacity(value, name);
  }
  const blurs = [
    ["backgroundBlur", style.backgroundBlur],
    ["hoverBackgroundBlur", style.hoverBackgroundBlur]
  ] as const;
  for (const [name, value] of blurs) {
    validateBlur(value, name);
  }
  for (const [property, value] of colors) {
    setStyleVar(element, property, value);
  }
  setOpacityVar(
    element,
    "--jso-custom-bg-opacity",
    "--jso-resolved-bg",
    "var(--jso-custom-bg, var(--jso-bg))",
    style.backgroundOpacity
  );
  setOpacityVar(
    element,
    "--jso-custom-border-opacity",
    "--jso-resolved-border",
    "var(--jso-custom-border, var(--jso-border))",
    style.borderColorOpacity
  );
  setOpacityVar(
    element,
    "--jso-custom-badge-bg-opacity",
    "--jso-resolved-badge-bg",
    "var(--jso-custom-badge-bg, var(--jso-badge-bg, currentColor))",
    style.badgeBackgroundOpacity
  );
  setOpacityVar(
    element,
    "--jso-custom-badge-color-opacity",
    "--jso-resolved-badge-color",
    "var(--jso-custom-badge-color, var(--jso-badge-color, currentColor))",
    style.badgeColorOpacity
  );
  setOpacityVar(
    element,
    "--jso-item-color-opacity",
    "--jso-resolved-item-color",
    "var(--jso-item-color, var(--jso-color))",
    style.colorOpacity
  );
  setOpacityVar(
    element,
    "--jso-item-hover-bg-opacity",
    "--jso-resolved-item-hover-bg",
    "var(--jso-item-hover-bg, var(--jso-hover-bg))",
    style.hoverBackgroundOpacity
  );
  setOpacityVar(
    element,
    "--jso-item-hover-color-opacity",
    "--jso-resolved-item-hover-color",
    "var(--jso-item-hover-color, var(--jso-hover-color))",
    style.hoverColorOpacity
  );
  setStyleVar(element, "--jso-custom-bg-blur", styleColor(style.backgroundBlur));
  const hoverBlur = styleColor(style.hoverBackgroundBlur);
  if (hoverBlur) {
    element.style.setProperty("--jso-item-hover-filter", `blur(${hoverBlur})`);
  }
  if (style.borderWidth !== undefined) {
    element.style.setProperty("--jso-custom-border-width", `${style.borderWidth}px`);
  }
  if (style.bold) element.style.setProperty("--jso-label-weight", "bold");
  if (style.italic) element.style.setProperty("--jso-label-style", "italic");
  if (style.underline) element.style.setProperty("--jso-label-decoration", "underline");
}

/** Keep the glass frost as tall as the visible scrolling surface. */
export function syncGlassFrostHeight(element: HTMLElement): void {
  if (typeof element.clientHeight !== "number") return;
  if (element.dataset.jsoTheme !== "glass") {
    element.style.removeProperty("--jso-visible-height");
    return;
  }
  if (element.clientHeight > 0) {
    element.style.setProperty(
      "--jso-visible-height",
      `${element.clientHeight}px`
    );
  }
}

/** Paint padding and margin onto an overlay surface. */
export function applyOverlaySpacing(
  element: HTMLElement,
  options: { padding?: string; margin?: string }
): void {
  for (const name of ["padding", "margin"] as const) {
    const value = options[name];
    if (!value) continue;
    if (!CSS.supports(name, value)) {
      throw new TypeError(`Invalid CSS ${name}: ${value}`);
    }
    element.style[name] = value;
  }
}

/** Paint appearance onto the element that owns it. */
export function applyElementAppearance(
  element: HTMLElement,
  appearance: ElementAppearance
): void {
  if (appearance.theme) element.dataset.jsoTheme = appearance.theme;
  if (appearance.size === "small") {
    element.style.fontSize = "12px";
    element.style.setProperty("--jso-icon-size", "1.25rem");
  } else if (appearance.size === "large") {
    element.style.fontSize = "15px";
    element.style.setProperty("--jso-icon-size", "1.75rem");
  }
  if (appearance.radius !== undefined) {
    validateRadius(appearance.radius);
    element.style.borderRadius = appearance.radius;
  }
  for (const name of ["padding", "margin"] as const) {
    const value = appearance[name];
    if (value === undefined) continue;
    if (!CSS.supports(name, value)) {
      throw new TypeError(`Invalid CSS ${name}: ${value}`);
    }
    element.style[name] = value;
  }
  if (appearance.wrapLabels === true) element.dataset.jsoWrapLabels = "true";
  if (appearance.wrapLabels === false) element.dataset.jsoWrapLabels = "false";
  if (appearance.style) applyItemStyle(element, appearance.style);
}
