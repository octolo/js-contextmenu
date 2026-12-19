import type { MenuItemStyle } from "@octolo/js-contextmenu";

export type RGB = [number, number, number];

export function parseHexColor(value: string): RGB | undefined {
  if (!/^#([\da-f]{3}|[\da-f]{6})$/i.test(value)) return undefined;
  const digits = value.slice(1);
  const hex = digits.length === 3
    ? [...digits].map((digit) => digit + digit).join("")
    : digits;
  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16)
  ];
}

function luminance(color: RGB): number {
  const linear = (component: number): number => {
    const value = component / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(color[0]) + 0.7152 * linear(color[1]) + 0.0722 * linear(color[2]);
}

export function contrastRatio(first: RGB, second: RGB): number {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function mixColor(color: RGB, target: RGB, weight: number): RGB {
  return [
    Math.round(color[0] * weight + target[0] * (1 - weight)),
    Math.round(color[1] * weight + target[1] * (1 - weight)),
    Math.round(color[2] * weight + target[2] * (1 - weight))
  ];
}

export function toHex(color: RGB): string {
  return `#${color.map((component) => component.toString(16).padStart(2, "0")).join("")}`;
}

export function contrastingColor(color: RGB, background: RGB, minimum = 4.5): string {
  const black: RGB = [0, 0, 0];
  const white: RGB = [255, 255, 255];
  const target = contrastRatio(black, background) >= contrastRatio(white, background) ? black : white;
  for (let step = 0; step <= 255; step++) {
    const adjusted = mixColor(color, target, 1 - step / 255);
    if (contrastRatio(adjusted, background) >= minimum) return toHex(adjusted);
  }
  throw new Error("Unable to generate a contrasting text color");
}

export function createPaletteItemStyle(
  style: MenuItemStyle,
  primaryValue: string,
  secondaryValue: string,
  resolveBackground: (background: string, overlay?: string) => RGB,
  colorScheme: "light" | "dark" = "light"
): MenuItemStyle {
  const values = { ...style };
  const primary = primaryValue ? parseHexColor(primaryValue) : undefined;
  const secondary = secondaryValue ? parseHexColor(secondaryValue) : undefined;
  const base = primary ?? secondary;
  if (!base) return values;

  const text = secondary ?? base;
  const surface = secondary ? mixColor(base, secondary, 0.7) : base;
  const dark = colorScheme === "dark";
  if (values.background === undefined) {
    // Light secondary (e.g. rose + white) keeps a brand-tinted surface even when
    // the surrounding UI chrome is dark — do not crush primary into near-black.
    if (secondary && luminance(secondary) > 0.7) {
      values.background = toHex(mixColor(secondary, base, dark ? 0.82 : 0.88));
    } else {
      values.background = toHex(mixColor(
        base, dark ? [0, 0, 0] : [255, 255, 255], dark ? 0.18 : 0.12
      ));
    }
  }
  const background = resolveBackground(values.background);
  values.borderColor ??= contrastingColor(surface, background, 3);
  values.color ??= contrastingColor(text, background);
  values.hoverBackground ??= contrastingColor(surface, background, 1.5);
  values.hoverColor ??= contrastingColor(
    text,
    resolveBackground(values.background, values.hoverBackground)
  );
  values.badgeBackground ??= contrastingColor(surface, background, 3);
  values.badgeColor ??= contrastingColor(text, background);
  return values;
}

/**
 * Keep glass frosted: generated hover fills would cover the theme surface.
 * Surface, border and hover alphas stay in the glass theme.
 */
export function finalizePaletteItemStyle(
  generated: MenuItemStyle,
  explicit: MenuItemStyle,
  options: { theme?: string } = {}
): MenuItemStyle {
  const style = { ...generated };
  if (options.theme === "glass" && explicit.hoverBackground === undefined) {
    delete style.hoverBackground;
    if (explicit.hoverColor === undefined) delete style.hoverColor;
  }
  return style;
}
