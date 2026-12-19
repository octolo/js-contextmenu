import type { MenuItemStyle, MenuTheme, OverlayColorScheme } from "@octolo/js-overlay";

/** Appearance bundle: theme + optional radius and itemStyle. */
export interface AppearanceColorPreset {
  id: string;
  title: string;
  description: string;
  theme: MenuTheme;
  colorScheme?: OverlayColorScheme;
  radius?: string;
  /** Menu surface. Shown in the Primary color control. */
  primaryColor: string;
  /** Menu text. Shown in the Secondary color control. */
  secondaryColor: string;
  itemStyle: MenuItemStyle;
}

/**
 * Reusable color looks built on theme, radius, scheme and primary/secondary.
 * Pair frosted presets with `theme: "glass"` so the theme's blur and alphas apply.
 */
export const appearanceColorPresets: AppearanceColorPreset[] = [
  {
    id: "frosted",
    title: "Frosted glass",
    description: "Classic frosted panel with soft hover fills.",
    theme: "glass",
    colorScheme: "light",
    radius: "12px",
    primaryColor: "#ffffff",
    secondaryColor: "#1c1917",
    itemStyle: {
      background: "#ffffff",
      borderColor: "#ffffff",
      color: "#1c1917",
      hoverBackground: "#1c1917",
      hoverColor: "#1c1917"
    }
  },
  {
    id: "midnight",
    title: "Midnight glass",
    description: "Dark frosted surface with bright text.",
    theme: "glass",
    colorScheme: "dark",
    radius: "12px",
    primaryColor: "#201d1a",
    secondaryColor: "#f6f3ee",
    itemStyle: {
      background: "#201d1a",
      borderColor: "#ffffff",
      color: "#f6f3ee",
      hoverBackground: "#ffffff",
      hoverColor: "#f6f3ee"
    }
  },
  {
    id: "ocean",
    title: "Ocean mist",
    description: "Cool blue tint over glass blur.",
    theme: "glass",
    colorScheme: "light",
    radius: "16px",
    primaryColor: "#dbeafe",
    secondaryColor: "#0c4a6e",
    itemStyle: {
      background: "#dbeafe",
      borderColor: "#93c5fd",
      color: "#0c4a6e",
      hoverBackground: "#0284c7",
      hoverColor: "#0c4a6e"
    }
  },
  {
    id: "rose",
    title: "Rose glass",
    description: "Warm rose frost with soft hover.",
    theme: "glass",
    colorScheme: "light",
    radius: "14px",
    primaryColor: "#ffe4e6",
    secondaryColor: "#9f1239",
    itemStyle: {
      background: "#ffe4e6",
      borderColor: "#fecdd3",
      color: "#9f1239",
      hoverBackground: "#e11d48",
      hoverColor: "#9f1239"
    }
  },
  {
    id: "ink",
    title: "Ink panel",
    description: "Opaque high-contrast panel without glass blur.",
    theme: "default",
    colorScheme: "light",
    radius: "6px",
    primaryColor: "#0f172a",
    secondaryColor: "#f8fafc",
    itemStyle: {
      bold: true,
      background: "#0f172a",
      color: "#f8fafc",
      borderColor: "#1e293b",
      hoverBackground: "#334155",
      hoverColor: "#f8fafc"
    }
  },
  {
    id: "citrus",
    title: "Citrus",
    description: "Opaque warm orange styling on the default theme.",
    theme: "default",
    colorScheme: "light",
    radius: "2px",
    primaryColor: "#fff0dd",
    secondaryColor: "#8a3600",
    itemStyle: {
      bold: true,
      background: "#fff0dd",
      color: "#8a3600",
      hoverBackground: "#ffe3c2",
      hoverColor: "#8a3600",
      borderColor: "#f0c49a"
    }
  }
];

export function appearanceColorPreset(
  id: string
): AppearanceColorPreset | undefined {
  return appearanceColorPresets.find((preset) => preset.id === id);
}

const rootFontSizePx = 16;

/** Normalize a radius form/CSS value (`12px`, `0.75rem`, or px number) to px. */
export function appearancePresetRadiusPx(
  radius: string | number | undefined
): number | undefined {
  if (typeof radius === "number") {
    return Number.isFinite(radius) && radius >= 0 ? radius : undefined;
  }
  if (typeof radius !== "string" || radius.trim() === "") return undefined;
  const trimmed = radius.trim();
  const px = /^(\d*\.?\d+)\s*px$/i.exec(trimmed);
  if (px?.[1]) {
    const value = Number(px[1]);
    return Number.isFinite(value) ? value : undefined;
  }
  const rem = /^(\d*\.?\d+)\s*rem$/i.exec(trimmed);
  if (rem?.[1]) {
    const value = Number(rem[1]);
    return Number.isFinite(value) ? value * rootFontSizePx : undefined;
  }
  return undefined;
}

/** Parse a CSS radius into rem (legacy helper; prefers px presets in config). */
export function appearancePresetRadiusRem(
  radius: string | undefined
): number | undefined {
  const px = appearancePresetRadiusPx(radius);
  return px === undefined ? undefined : px / rootFontSizePx;
}

const styleMatchKeys = [
  "background", "borderColor", "color", "hoverBackground", "hoverColor",
  "bold", "italic", "underline"
] as const;

function sameColor(actual: string | undefined, expected: string): boolean {
  return actual?.toLowerCase() === expected.toLowerCase();
}

function presetRadiusMatches(
  radiusPx: number | undefined,
  presetRadius: string | undefined
): boolean {
  const presetRadiusPx = appearancePresetRadiusPx(presetRadius);
  if (presetRadiusPx === undefined) return radiusPx === undefined;
  return radiusPx !== undefined && Math.abs(radiusPx - presetRadiusPx) < 0.001;
}

function presetPaletteMatches(
  options: {
    primaryColor?: string | undefined;
    secondaryColor?: string | undefined;
  },
  preset: AppearanceColorPreset
): boolean {
  return sameColor(options.primaryColor, preset.primaryColor) &&
    sameColor(options.secondaryColor, preset.secondaryColor);
}

function presetStyleMatches(
  style: MenuItemStyle,
  preset: AppearanceColorPreset,
  keys: readonly (typeof styleMatchKeys)[number][]
): boolean {
  return keys.every((key) => {
    const expected = preset.itemStyle[key];
    const actual = style[key];
    if (expected === undefined) return actual === undefined || actual === false;
    return actual === expected;
  });
}

/** Return the preset id that matches the current theme, radius and colors. */
export function matchAppearanceColorPreset(options: {
  theme?: string | undefined;
  radius?: string | number | undefined;
  itemStyle?: MenuItemStyle | undefined;
  primaryColor?: string | undefined;
  secondaryColor?: string | undefined;
}): string {
  const radiusPx = appearancePresetRadiusPx(options.radius);
  const style = options.itemStyle ?? {};
  const matchPalette = options.primaryColor !== undefined ||
    options.secondaryColor !== undefined;
  const keys = matchPalette
    ? (["bold", "italic", "underline"] as const)
    : styleMatchKeys;
  for (const preset of appearanceColorPresets) {
    if (preset.theme !== (options.theme ?? "default")) continue;
    if (!presetRadiusMatches(radiusPx, preset.radius)) continue;
    if (matchPalette && !presetPaletteMatches(options, preset)) continue;
    if (presetStyleMatches(style, preset, keys)) return preset.id;
  }
  return "";
}
