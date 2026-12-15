import type { TooltipPosition } from "../types.ts";

const tooltipPositions: TooltipPosition[] = [
  "top", "top-left", "top-right",
  "bottom", "bottom-left", "bottom-right",
  "left", "left-top", "left-bottom",
  "right", "right-top", "right-bottom"
];

const oppositePosition: Record<TooltipPosition, TooltipPosition> = {
  top: "bottom",
  "top-left": "bottom-left",
  "top-right": "bottom-right",
  bottom: "top",
  "bottom-left": "top-left",
  "bottom-right": "top-right",
  left: "right",
  "left-top": "right-top",
  "left-bottom": "right-bottom",
  right: "left",
  "right-top": "left-top",
  "right-bottom": "left-bottom"
};

interface ElementRect {
  top: number;
  right: number;
  bottom: number;
  left: number;
  width: number;
  height: number;
}

interface PositionOptions {
  widthProperty?: string;
  constrainHeight?: boolean;
  arrow?: boolean;
}

function getCoordinates(
  position: TooltipPosition,
  rect: DOMRect,
  targetRect: ElementRect,
  offset: number
): { left: number; top: number } {
  const [side, corner] = position.split("-");
  let left = targetRect.left + (targetRect.width - rect.width) / 2;
  let top = targetRect.top + (targetRect.height - rect.height) / 2;
  if (side === "top" || side === "bottom") {
    if (corner === "left") left = targetRect.left;
    if (corner === "right") left = targetRect.right - rect.width;
    top = side === "top"
      ? targetRect.top - offset - rect.height
      : targetRect.bottom + offset;
  } else {
    if (corner === "top") top = targetRect.top;
    if (corner === "bottom") top = targetRect.bottom - rect.height;
    left = side === "left"
      ? targetRect.left - offset - rect.width
      : targetRect.right + offset;
  }
  return { left, top };
}

function availableSpace(
  side: string,
  targetRect: ElementRect,
  offset: number,
  viewportWidth: number,
  viewportHeight: number
): { width: number; height: number; horizontal: boolean } {
  const horizontal = side === "left" || side === "right";
  const width = side === "left"
    ? Math.max(0, targetRect.left - offset)
    : Math.max(0, viewportWidth - targetRect.right - offset);
  const height = side === "top"
    ? Math.max(0, targetRect.top - offset)
    : side === "bottom"
      ? Math.max(0, viewportHeight - targetRect.bottom - offset)
      : viewportHeight;
  return { width, height, horizontal };
}

function setAvailableWidth(
  element: HTMLElement,
  property: string | undefined,
  horizontal: boolean,
  width: number
): void {
  if (!property) return;
  if (horizontal) element.style.setProperty(property, `${width}px`);
  else element.style.removeProperty(property);
}

function positionArrow(element: HTMLElement, targetRect: ElementRect, side: string): void {
  const positioned = element.getBoundingClientRect();
  const vertical = side === "top" || side === "bottom";
  const size = vertical ? positioned.width : positioned.height;
  const center = vertical
    ? targetRect.left + targetRect.width / 2 - positioned.left
    : targetRect.top + targetRect.height / 2 - positioned.top;
  const inset = Math.min(8, size / 2);
  element.style.setProperty(
    "--jscm-tooltip-arrow-offset",
    `${Math.max(inset, Math.min(center, size - inset))}px`
  );
}

export function normalizePositions(
  value: TooltipPosition | readonly TooltipPosition[] | null | undefined,
  fallback: readonly TooltipPosition[] = ["top", "bottom"]
): TooltipPosition[] {
  let positions: readonly TooltipPosition[];
  if (value == null) {
    positions = fallback;
  } else if (typeof value === "string") {
    positions = [value, oppositePosition[value]];
  } else {
    positions = value;
  }
  if (positions.length === 0 || positions.some((position) => !tooltipPositions.includes(position))) {
    throw new TypeError("Invalid tooltip position");
  }
  return [...positions];
}

export function positionElement(
  element: HTMLElement,
  targetRect: ElementRect,
  offset: number,
  positions: readonly TooltipPosition[],
  options: PositionOptions = {}
): TooltipPosition | undefined {
  const view = element.ownerDocument?.defaultView;
  const globalView = typeof window === "undefined" ? undefined : window;
  const viewportWidth = view?.innerWidth ?? globalView?.innerWidth;
  const viewportHeight = view?.innerHeight ?? globalView?.innerHeight;
  if (viewportWidth === undefined || viewportHeight === undefined) return undefined;
  const widthProperty = options.widthProperty;
  if (widthProperty) element.style.removeProperty(widthProperty);
  element.style.removeProperty("--jscm-available-height");

  const candidates = positions.map((position) => {
    const side = position.split("-")[0] as TooltipPosition;
    const { width, height, horizontal } = availableSpace(
      side, targetRect, offset, viewportWidth, viewportHeight
    );
    setAvailableWidth(element, widthProperty, horizontal, width);
    if (options.constrainHeight) {
      element.style.removeProperty("--jscm-available-height");
    }
    const naturalRect = element.getBoundingClientRect();
    if (options.constrainHeight) {
      element.style.setProperty("--jscm-available-height", `${height}px`);
    }

    const rect = element.getBoundingClientRect();
    const space = horizontal ? width : height;
    const required = horizontal ? rect.width : naturalRect.height;
    const coordinates = getCoordinates(position, naturalRect, targetRect, offset);
    const fits =
      required <= space &&
      coordinates.left >= 0 &&
      coordinates.top >= 0 &&
      coordinates.left + rect.width <= viewportWidth &&
      coordinates.top + rect.height <= viewportHeight;
    return { position, side, space, fits };
  });
  const chosen = candidates.find(({ fits }) => fits)
    ?? candidates.reduce((best, candidate) => candidate.space > best.space ? candidate : best);
  const { position, side } = chosen;
  const { width, height, horizontal } = availableSpace(
    side, targetRect, offset, viewportWidth, viewportHeight
  );
  setAvailableWidth(element, widthProperty, horizontal, width);
  if (options.constrainHeight) {
    element.style.setProperty("--jscm-available-height", `${height}px`);
  }
  const rect = element.getBoundingClientRect();
  const { left, top } = getCoordinates(position, rect, targetRect, offset);
  element.style.left = `${Math.max(0, Math.min(left, viewportWidth - rect.width))}px`;
  element.style.top = `${Math.max(0, Math.min(top, viewportHeight - rect.height))}px`;
  element.dataset.jscmPosition = position;

  if (options.arrow) {
    positionArrow(element, targetRect, side);
  }
  return position;
}

export function rectAtPoint(x: number, y: number): ElementRect {
  return { top: y, right: x, bottom: y, left: x, width: 0, height: 0 };
}
