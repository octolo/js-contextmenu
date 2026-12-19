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
    ["--jscm-custom-bg", styleColor(style.background)],
    ["--jscm-custom-border", styleColor(style.borderColor)],
    ["--jscm-custom-badge-bg", styleColor(style.badgeBackground)],
    ["--jscm-custom-badge-color", styleColor(style.badgeColor)],
    ["--jscm-item-color", styleColor(style.color)],
    ["--jscm-item-hover-bg", styleColor(style.hoverBackground)],
    ["--jscm-item-hover-color", styleColor(style.hoverColor)]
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
    ["borderColorBlur", style.borderColorBlur],
    ["badgeBackgroundBlur", style.badgeBackgroundBlur],
    ["badgeColorBlur", style.badgeColorBlur],
    ["colorBlur", style.colorBlur],
    ["hoverBackgroundBlur", style.hoverBackgroundBlur],
    ["hoverColorBlur", style.hoverColorBlur]
  ] as const;
  for (const [name, value] of blurs) {
    validateBlur(value, name);
  }
  for (const [property, value] of colors) {
    setStyleVar(element, property, value);
  }
  setOpacityVar(
    element,
    "--jscm-custom-bg-opacity",
    "--jscm-resolved-bg",
    "var(--jscm-custom-bg, var(--jscm-bg))",
    style.backgroundOpacity
  );
  setOpacityVar(
    element,
    "--jscm-custom-border-opacity",
    "--jscm-resolved-border",
    "var(--jscm-custom-border, var(--jscm-border))",
    style.borderColorOpacity
  );
  setOpacityVar(
    element,
    "--jscm-custom-badge-bg-opacity",
    "--jscm-resolved-badge-bg",
    "var(--jscm-custom-badge-bg, var(--jscm-badge-bg, currentColor))",
    style.badgeBackgroundOpacity
  );
  setOpacityVar(
    element,
    "--jscm-custom-badge-color-opacity",
    "--jscm-resolved-badge-color",
    "var(--jscm-custom-badge-color, var(--jscm-badge-color, currentColor))",
    style.badgeColorOpacity
  );
  setOpacityVar(
    element,
    "--jscm-item-color-opacity",
    "--jscm-resolved-item-color",
    "var(--jscm-item-color, var(--jscm-color))",
    style.colorOpacity
  );
  setOpacityVar(
    element,
    "--jscm-item-hover-bg-opacity",
    "--jscm-resolved-item-hover-bg",
    "var(--jscm-item-hover-bg, var(--jscm-hover-bg))",
    style.hoverBackgroundOpacity
  );
  setOpacityVar(
    element,
    "--jscm-item-hover-color-opacity",
    "--jscm-resolved-item-hover-color",
    "var(--jscm-item-hover-color, var(--jscm-hover-color))",
    style.hoverColorOpacity
  );
  setStyleVar(element, "--jscm-custom-bg-blur", styleColor(style.backgroundBlur));
  setStyleVar(element, "--jscm-custom-border-blur", styleColor(style.borderColorBlur));
  setStyleVar(
    element, "--jscm-custom-badge-bg-blur", styleColor(style.badgeBackgroundBlur)
  );
  setStyleVar(
    element, "--jscm-custom-badge-color-blur", styleColor(style.badgeColorBlur)
  );
  setStyleVar(element, "--jscm-item-color-blur", styleColor(style.colorBlur));
  const hoverBlur = styleColor(style.hoverBackgroundBlur);
  setStyleVar(element, "--jscm-item-hover-bg-blur", hoverBlur);
  if (hoverBlur) {
    element.style.setProperty("--jscm-item-hover-filter", `blur(${hoverBlur})`);
  }
  setStyleVar(
    element, "--jscm-item-hover-color-blur", styleColor(style.hoverColorBlur)
  );
  if (style.borderWidth !== undefined) {
    element.style.setProperty("--jscm-custom-border-width", `${style.borderWidth}px`);
  }
  if (style.bold) element.style.setProperty("--jscm-label-weight", "bold");
  if (style.italic) element.style.setProperty("--jscm-label-style", "italic");
  if (style.underline) element.style.setProperty("--jscm-label-decoration", "underline");
}

/** Keep the glass frost as tall as the visible scrolling surface. */
export function syncGlassFrostHeight(element: HTMLElement): void {
  if (typeof element.clientHeight !== "number") return;
  if (element.dataset.jscmTheme !== "glass") {
    element.style.removeProperty("--jscm-visible-height");
    return;
  }
  if (element.clientHeight > 0) {
    element.style.setProperty(
      "--jscm-visible-height",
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
  if (appearance.theme) element.dataset.jscmTheme = appearance.theme;
  if (appearance.size === "small") {
    element.style.fontSize = "12px";
    element.style.setProperty("--jscm-icon-size", "1.25rem");
  } else if (appearance.size === "large") {
    element.style.fontSize = "15px";
    element.style.setProperty("--jscm-icon-size", "1.75rem");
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
  if (appearance.wrapLabels === true) element.dataset.jscmWrapLabels = "true";
  if (appearance.wrapLabels === false) element.dataset.jscmWrapLabels = "false";
  if (appearance.style) applyItemStyle(element, appearance.style);
}
