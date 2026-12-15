import { normalizePositions } from "./positioning.ts";
import type { TooltipPosition } from "../types.ts";

export type OverlayMode = "shared" | "instance";

export function resolveOverlayMode(
  target: HTMLElement,
  attribute: string
): OverlayMode {
  const mode = target.getAttribute(attribute);
  if (mode === null || mode === "shared") return "shared";
  if (mode === "instance") return "instance";
  throw new TypeError(`Invalid ${attribute} value`);
}

export function resolveOverlayPositions(
  target: HTMLElement,
  attribute: string,
  fallback: readonly TooltipPosition[]
): TooltipPosition[] {
  const value = target.getAttribute(attribute);
  if (value === null) return [...fallback];
  const positions = value.split(/[,\s]+/).filter(Boolean) as TooltipPosition[];
  return positions.length === 1
    ? normalizePositions(positions[0])
    : normalizePositions(positions);
}
