import { applyItemStyle, applyOverlaySpacing, validateRadius } from "../../core/appearance.ts";
import { registerOverlay } from "../../core/overlay-manager.ts";
import {
  normalizePositions,
  positionElement
} from "../../core/positioning.ts";
import type {
  OverlayColorScheme,
  OverlaySize,
  OverlayTheme,
  Popover,
  PopoverOptions,
  TooltipPosition
} from "../../types.ts";

let nextId = 0;

const defaultPositions: TooltipPosition[] = [
  "bottom-left",
  "top-left",
  "bottom-right",
  "top-right"
];

interface PopoverBehavior {
  triggerClick: "toggle" | "open";
  focusOnOpen: boolean;
}

function validatePopover(
  trigger: HTMLElement,
  content: HTMLElement,
  options: PopoverOptions,
  offset: number
): void {
  if (
    trigger === content ||
    trigger.contains(content) ||
    content.contains(trigger)
  ) {
    throw new TypeError("Popover trigger and content must be separate elements");
  }
  if (typeof options.label !== "string" || !options.label.trim()) {
    throw new TypeError("Popover label must be a non-empty string");
  }
  if (!Number.isFinite(offset) || offset < 0) {
    throw new TypeError("Popover offset must be a non-negative finite number");
  }
}

export function createPopover(
  trigger: HTMLElement,
  content: HTMLElement,
  options: PopoverOptions
): Popover {
  return createPopoverWithBehavior(trigger, content, options, {
    triggerClick: "toggle",
    focusOnOpen: true
  });
}

export function createPopoverWithBehavior(
  trigger: HTMLElement,
  content: HTMLElement,
  options: PopoverOptions,
  behavior: PopoverBehavior
): Popover {
  const doc = trigger.ownerDocument;
  const browserWindow = doc.defaultView;
  const mount = doc.body;
  const offset = options.offset ?? 8;

  if (!browserWindow) {
    throw new TypeError("Popover requires a document with a window");
  }
  const view = browserWindow;
  if (!mount || content.ownerDocument !== doc) {
    throw new TypeError("Popover trigger and content must share a document");
  }
  validatePopover(trigger, content, options, offset);

  const positions = normalizePositions(options.position, defaultPositions);
  validateRadius(options.radius);

  const element = doc.createElement("div");
  const reservedControlIds = new Set(
    (trigger.getAttribute("aria-controls") ?? "").split(/\s+/).filter(Boolean)
  );
  do {
    nextId += 1;
    element.id = `jscm-popover-${nextId}`;
  } while (doc.getElementById(element.id) || reservedControlIds.has(element.id));
  element.className = `jscm-context-menu jscm-popover ${options.size ?? "normal"}`;
  element.dataset.jscmTheme = options.theme ?? "default";
  element.dataset.jscmColorScheme = options.colorScheme ?? "auto";
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-label", options.label);
  element.tabIndex = -1;
  element.hidden = true;
  if (options.itemStyle) applyItemStyle(element, options.itemStyle);
  applyOverlaySpacing(element, options);
  if (options.radius !== undefined) {
    element.style.setProperty("border-radius", options.radius);
  }

  const placeholder = content.ownerDocument.createComment("jscm-popover-content");
  content.parentNode?.insertBefore(placeholder, content);
  element.append(content);
  mount.append(element);

  const previousHasPopup = trigger.getAttribute("aria-haspopup");
  const previousExpanded = trigger.getAttribute("aria-expanded");
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-controls", [
    ...(trigger.getAttribute("aria-controls") ?? "").split(/\s+/).filter(Boolean),
    element.id
  ].join(" "));
  let expandedValue = "false";
  trigger.setAttribute("aria-expanded", expandedValue);

  let open = false;
  let destroyed = false;
  let unregisterOverlay: (() => void) | undefined;

  function ensureAlive(): void {
    if (destroyed) throw new Error("Popover has been destroyed");
  }

  function position(): void {
    if (!open) return;
    positionElement(
      element,
      trigger.getBoundingClientRect(),
      offset,
      positions,
      {
        widthProperty: "--jscm-popover-available-width",
        constrainHeight: true
      }
    );
  }

  function show(): void {
    mount.append(element);
    position();
    view.addEventListener("resize", position);
    view.addEventListener("scroll", position, true);
    unregisterOverlay = registerOverlay(
      doc,
      () => setOpen(false, true),
      {
        outside: [trigger, element],
        dismissOutside: () => setOpen(false, false)
      }
    );
    if (behavior.focusOnOpen) element.focus({ preventScroll: true });
  }

  function hide(restoreFocus: boolean, focusWasInside: boolean): void {
    view.removeEventListener("resize", position);
    view.removeEventListener("scroll", position, true);
    unregisterOverlay?.();
    unregisterOverlay = undefined;
    if (restoreFocus && focusWasInside && trigger.isConnected) {
      trigger.focus({ preventScroll: true });
    }
  }

  function setOpen(nextOpen: boolean, restoreFocus: boolean): void {
    if (destroyed && nextOpen) ensureAlive();
    if (destroyed) return;
    if (open === nextOpen) return;
    if (nextOpen && (!trigger.isConnected || !mount.isConnected)) {
      throw new Error("Popover trigger and document body must be connected before opening");
    }

    const focusWasInside = !nextOpen && element.contains(doc.activeElement);
    open = nextOpen;
    expandedValue = String(nextOpen);
    trigger.setAttribute("aria-expanded", expandedValue);
    element.hidden = !nextOpen;
    element.classList.toggle("jscm-is-active", nextOpen);

    if (nextOpen) {
      show();
      return;
    }

    hide(restoreFocus, focusWasInside);
  }

  function onTriggerClick(): void {
    if (behavior.triggerClick === "toggle") {
      setOpen(!open, true);
    } else {
      setOpen(true, false);
    }
  }

  trigger.addEventListener("click", onTriggerClick);

  function restoreTriggerAttributes(): void {
    if (trigger.getAttribute("aria-haspopup") === "dialog") {
      if (previousHasPopup === null) trigger.removeAttribute("aria-haspopup");
      else trigger.setAttribute("aria-haspopup", previousHasPopup);
    }
    if (trigger.getAttribute("aria-expanded") === expandedValue) {
      if (previousExpanded === null) trigger.removeAttribute("aria-expanded");
      else trigger.setAttribute("aria-expanded", previousExpanded);
    }
    const remainingControls = (
      trigger.getAttribute("aria-controls") ?? ""
    ).split(/\s+/).filter((id) => id && id !== element.id);
    if (remainingControls.length) {
      trigger.setAttribute("aria-controls", remainingControls.join(" "));
    } else {
      trigger.removeAttribute("aria-controls");
    }
  }

  return {
    element,
    open() {
      ensureAlive();
      setOpen(true, false);
    },
    close() {
      setOpen(false, true);
    },
    toggle() {
      ensureAlive();
      setOpen(!open, true);
    },
    isOpen() {
      return open;
    },
    setTheme(theme: OverlayTheme) {
      ensureAlive();
      element.dataset.jscmTheme = theme;
      position();
    },
    setSize(size: OverlaySize) {
      ensureAlive();
      element.classList.remove("small", "normal", "large");
      if (size !== "normal") element.classList.add(size);
      position();
    },
    setColorScheme(scheme: OverlayColorScheme) {
      ensureAlive();
      element.dataset.jscmColorScheme = scheme;
      position();
    },
    setRadius(radius?: string) {
      ensureAlive();
      validateRadius(radius);
      if (radius === undefined) element.style.removeProperty("border-radius");
      else element.style.setProperty("border-radius", radius);
      position();
    },
    destroy() {
      if (destroyed) return;
      setOpen(false, true);
      destroyed = true;
      trigger.removeEventListener("click", onTriggerClick);

      restoreTriggerAttributes();

      if (content.parentNode === element) {
        if (placeholder.parentNode) {
          placeholder.parentNode.replaceChild(content, placeholder);
        } else {
          content.remove();
        }
      } else {
        placeholder.remove();
      }
      element.remove();
    }
  };
}
