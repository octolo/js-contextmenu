import type {
  MoveBounds,
  MoveInteraction,
  MoveOptions
} from "../types.ts";

interface Offset {
  x: number;
  y: number;
}

interface BoundsRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface DragState {
  pointerId: number;
  pointerX: number;
  pointerY: number;
  offset: Offset;
}

const moveKeys = [
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight"
];
const moveHint =
  "Use the arrow keys to move this overlay. Hold Shift to move farther.";

function parsePixelValue(value: string): number {
  const match = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))px$/.exec(value);
  if (!match?.[1]) {
    throw new TypeError(
      "Movable overlays require an existing translate in pixel units"
    );
  }
  return Number(match[1]);
}

function readTranslate(element: HTMLElement, view: Window): Offset {
  const value = view.getComputedStyle(element).getPropertyValue("translate").trim();
  if (!value || value === "none") return { x: 0, y: 0 };
  const parts = value.split(/\s+/);
  if (parts.length > 2 || !parts[0]) {
    throw new TypeError("Movable overlays require a two-dimensional translate");
  }
  return {
    x: parsePixelValue(parts[0]),
    y: parts[1] ? parsePixelValue(parts[1]) : 0
  };
}

function getBoundsRect(bounds: MoveBounds, view: Window): BoundsRect {
  if (bounds === "viewport") {
    return {
      left: 0,
      top: 0,
      right: view.innerWidth,
      bottom: view.innerHeight
    };
  }
  const rect = bounds.getBoundingClientRect();
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

function constrainOffset(
  rect: DOMRect,
  proposed: Offset,
  current: Offset,
  bounds: BoundsRect
): Offset {
  const baseLeft = rect.left - current.x;
  const baseTop = rect.top - current.y;
  const minX = bounds.left - baseLeft;
  const minY = bounds.top - baseTop;
  const maxX = bounds.right - baseLeft - rect.width;
  const maxY = bounds.bottom - baseTop - rect.height;

  return {
    x: clamp(proposed.x, minX, Math.max(minX, maxX)),
    y: clamp(proposed.y, minY, Math.max(minY, maxY))
  };
}

function restoreAttribute(
  element: HTMLElement,
  name: string,
  value: string | null
): void {
  if (value === null) element.removeAttribute(name);
  else element.setAttribute(name, value);
}

export function createMoveInteraction(
  element: HTMLElement,
  options: MoveOptions = {}
): MoveInteraction {
  const doc = element.ownerDocument;
  const view = doc.defaultView;
  if (!view) throw new TypeError("Move interaction requires a document window");
  const browserWindow = view;
  if (!browserWindow.CSS.supports("translate", "1px 1px")) {
    throw new TypeError("Move interaction requires CSS translate support");
  }

  const handle = options.handle ?? element;
  const bounds = options.bounds ?? "viewport";
  const step = options.step ?? 10;
  if (handle.ownerDocument !== doc) {
    throw new TypeError("Move handle must belong to the overlay's document");
  }
  if (bounds !== "viewport" && bounds.ownerDocument !== doc) {
    throw new TypeError("Move bounds must belong to the overlay's document");
  }
  if (bounds === element) {
    throw new TypeError("Move bounds cannot be the overlay itself");
  }
  if (!Number.isFinite(step) || step <= 0) {
    throw new TypeError("Move step must be a positive finite number");
  }

  const baseTranslate = readTranslate(element, browserWindow);
  const originalTranslate = element.style.getPropertyValue("translate");
  const originalCursor = handle.style.cursor;
  const originalTouchAction = handle.style.touchAction;
  const originalUserSelect = handle.style.userSelect;
  const originalTabIndex = handle.getAttribute("tabindex");
  const originalKeyShortcuts = handle.getAttribute("aria-keyshortcuts");
  const originalDescription = handle.getAttribute("aria-description");
  const shortcuts = new Set((originalKeyShortcuts ?? "").split(/\s+/).filter(Boolean));
  for (const key of moveKeys) shortcuts.add(key);

  if (handle.tabIndex < 0) handle.tabIndex = 0;
  handle.setAttribute("aria-keyshortcuts", [...shortcuts].join(" "));
  handle.setAttribute(
    "aria-description",
    [originalDescription, moveHint].filter(Boolean).join(" ")
  );
  handle.style.cursor = "grab";
  handle.style.touchAction = "none";

  let offset = { x: 0, y: 0 };
  let drag: DragState | undefined;
  let destroyed = false;

  function applyOffset(next: Offset): void {
    offset = next;
    element.style.setProperty(
      "translate",
      `${baseTranslate.x + offset.x}px ${baseTranslate.y + offset.y}px`
    );
  }

  function moveBy(x: number, y: number): void {
    const rect = element.getBoundingClientRect();
    const next = constrainOffset(
      rect,
      { x: offset.x + x, y: offset.y + y },
      offset,
      getBoundsRect(bounds, browserWindow)
    );
    applyOffset(next);
  }

  function onPointerMove(event: PointerEvent): void {
    if (!drag || event.pointerId !== drag.pointerId) return;
    event.preventDefault();
    const rect = element.getBoundingClientRect();
    const proposed = {
      x: drag.offset.x + event.clientX - drag.pointerX,
      y: drag.offset.y + event.clientY - drag.pointerY
    };
    applyOffset(constrainOffset(
      rect,
      proposed,
      offset,
      getBoundsRect(bounds, browserWindow)
    ));
  }

  function finishDrag(pointerId?: number): void {
    if (!drag || (pointerId !== undefined && pointerId !== drag.pointerId)) return;
    const activePointerId = drag.pointerId;
    drag = undefined;
    doc.removeEventListener("pointermove", onPointerMove);
    doc.removeEventListener("pointerup", onPointerUp);
    doc.removeEventListener("pointercancel", onPointerUp);
    handle.removeEventListener("lostpointercapture", onLostPointerCapture);
    handle.style.cursor = "grab";
    handle.style.userSelect = originalUserSelect;
    if (handle.hasPointerCapture(activePointerId)) {
      handle.releasePointerCapture(activePointerId);
    }
  }

  function onPointerUp(event: PointerEvent): void {
    finishDrag(event.pointerId);
  }

  function onLostPointerCapture(event: PointerEvent): void {
    finishDrag(event.pointerId);
  }

  function onPointerDown(event: PointerEvent): void {
    if (destroyed || drag || !event.isPrimary || event.button !== 0) return;
    handle.setPointerCapture(event.pointerId);
    drag = {
      pointerId: event.pointerId,
      pointerX: event.clientX,
      pointerY: event.clientY,
      offset: { ...offset }
    };
    handle.style.cursor = "grabbing";
    handle.style.userSelect = "none";
    doc.addEventListener("pointermove", onPointerMove);
    doc.addEventListener("pointerup", onPointerUp);
    doc.addEventListener("pointercancel", onPointerUp);
    handle.addEventListener("lostpointercapture", onLostPointerCapture);
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.target !== handle || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const distance = step * (event.shiftKey ? 5 : 1);
    const movement: Record<string, Offset> = {
      ArrowUp: { x: 0, y: -distance },
      ArrowDown: { x: 0, y: distance },
      ArrowLeft: { x: -distance, y: 0 },
      ArrowRight: { x: distance, y: 0 }
    };
    const delta = movement[event.key];
    if (!delta) return;
    event.preventDefault();
    moveBy(delta.x, delta.y);
  }

  handle.addEventListener("pointerdown", onPointerDown);
  handle.addEventListener("keydown", onKeyDown);

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      finishDrag();
      handle.removeEventListener("pointerdown", onPointerDown);
      handle.removeEventListener("keydown", onKeyDown);
      if (originalTranslate) {
        element.style.setProperty("translate", originalTranslate);
      } else {
        element.style.removeProperty("translate");
      }
      handle.style.cursor = originalCursor;
      handle.style.touchAction = originalTouchAction;
      restoreAttribute(handle, "tabindex", originalTabIndex);
      restoreAttribute(handle, "aria-keyshortcuts", originalKeyShortcuts);
      restoreAttribute(handle, "aria-description", originalDescription);
    }
  };
}
