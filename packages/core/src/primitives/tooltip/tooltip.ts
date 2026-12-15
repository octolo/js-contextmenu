import { validateRadius } from "../../core/appearance.ts";
import { destroyContent } from "../../layout.ts";
import { registerOverlay } from "../../core/overlay-manager.ts";
import {
  normalizePositions,
  positionElement
} from "../../core/positioning.ts";
import {
  appendTooltipContent,
  createTooltipContent,
  createTooltipElement
} from "./tooltip-element.ts";
import type {
  Tooltip,
  ContentRow,
  TooltipOptions,
  TooltipPosition
} from "../../types.ts";

let nextId = 0;

export function normalizeTooltipPositions(
  value: TooltipOptions["position"]
): TooltipPosition[] {
  return normalizePositions(value);
}

export function createTooltip(
  target: HTMLElement,
  text: string | ContentRow,
  options: TooltipOptions = {}
): Tooltip {
  const delay = options.delay ?? 500;
  const offset = options.offset ?? 8;
  const positions = normalizeTooltipPositions(options.position);
  if (!Number.isFinite(delay) || delay < 0) throw new TypeError("Tooltip delay must be a non-negative finite number");
  if (!Number.isFinite(offset) || offset < 0) throw new TypeError("Tooltip offset must be a non-negative finite number");
  validateRadius(options.radius);
  const doc = target.ownerDocument;
  const element = createTooltipElement(doc, options);
  do {
    nextId += 1;
    element.id = `jscm-tooltip-${nextId}`;
  } while (doc.getElementById(element.id));
  const content = createTooltipContent(doc, text);
  const interactive = content.querySelector(
    "button, a[href], input, select, textarea, [tabindex]"
  ) !== null;
  element.setAttribute("role", interactive ? "dialog" : "tooltip");
  element.dataset.jscmInteractive = String(interactive);
  if (interactive && typeof text !== "string") {
    element.style.pointerEvents = "auto";
    element.setAttribute("aria-label", text.label);
  }
  appendTooltipContent(element, content);
  doc.body.appendChild(element);
  const descriptions = (target.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  target.setAttribute("aria-describedby", [...descriptions, element.id].join(" "));

  let hovered = false;
  let focused = target.contains(doc.activeElement);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let leaveTimer: ReturnType<typeof setTimeout> | undefined;
  let destroyed = false;
  let unregisterOverlay: (() => void) | undefined;

  function hide(): void {
    if (timer !== undefined) clearTimeout(timer);
    if (leaveTimer !== undefined) clearTimeout(leaveTimer);
    leaveTimer = undefined;
    timer = undefined;
    unregisterOverlay?.();
    unregisterOverlay = undefined;
    element.hidden = true;
    element.classList.remove("jscm-is-active");
  }

  function position(): void {
    if (element.hidden) return;
    positionElement(
      element,
      target.getBoundingClientRect(),
      offset,
      positions,
      { widthProperty: "--jscm-tooltip-available-width", arrow: true }
    );
  }

  function schedule(): void {
    if (timer !== undefined || !element.hidden) return;
    timer = setTimeout(() => {
      timer = undefined;
      if (destroyed || !target.isConnected || (!hovered && !focused)) return;
      element.hidden = false;
      element.classList.add("jscm-is-active");
      position();
      unregisterOverlay?.();
      unregisterOverlay = registerOverlay(doc, hide);
    }, delay);
  }

  function onEnter(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    if (leaveTimer !== undefined) clearTimeout(leaveTimer);
    leaveTimer = undefined;
    hovered = true;
    schedule();
  }

  function onLeave(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    hovered = false;
    if (focused) return;
    if (interactive) leaveTimer = setTimeout(hide, 150);
    else hide();
  }

  function onFocus(): void {
    if (leaveTimer !== undefined) clearTimeout(leaveTimer);
    leaveTimer = undefined;
    focused = true;
    schedule();
  }

  function onBlur(event: FocusEvent): void {
    const related = event.relatedTarget;
    if (related instanceof Node &&
      (target.contains(related) || element.contains(related))) return;
    focused = false;
    if (!hovered) hide();
  }

  target.addEventListener("pointerenter", onEnter);
  target.addEventListener("pointerleave", onLeave);
  target.addEventListener("focusin", onFocus);
  target.addEventListener("focusout", onBlur);
  if (interactive) {
    element.addEventListener("pointerenter", onEnter);
    element.addEventListener("pointerleave", onLeave);
    element.addEventListener("focusin", onFocus);
    element.addEventListener("focusout", onBlur);
    element.addEventListener("jscm:row-action", onAction);
  }
  window.addEventListener("resize", position);
  window.addEventListener("scroll", position, true);
  if (focused) schedule();

  function onAction(event: Event): void {
    const detail = (event as CustomEvent<{
      name: string;
      action: { closeOnActivate?: boolean };
    }>).detail;
    const EventClass = doc.defaultView?.CustomEvent ?? CustomEvent;
    target.dispatchEvent(new EventClass("jscm:tooltip-action", {
      bubbles: true,
      detail: { name: detail.name, target }
    }));
    if (detail.action.closeOnActivate) hide();
  }

  return {
    element,
    setTheme(theme) {
      element.dataset.jscmTheme = theme;
      position();
    },
    setSize(size) {
      element.classList.remove("small", "large");
      if (size === "small" || size === "large") element.classList.add(size);
      position();
    },
    setColorScheme(scheme) {
      element.dataset.jscmColorScheme = scheme;
      position();
    },
    setRadius(radius) {
      validateRadius(radius);
      if (radius === undefined) element.style.removeProperty("border-radius");
      else element.style.setProperty("border-radius", radius);
      position();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      hide();
      target.removeEventListener("pointerenter", onEnter);
      target.removeEventListener("pointerleave", onLeave);
      target.removeEventListener("focusin", onFocus);
      target.removeEventListener("focusout", onBlur);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      const remaining = (target.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(id => id && id !== element.id);
      if (remaining.length) target.setAttribute("aria-describedby", remaining.join(" "));
      else target.removeAttribute("aria-describedby");
      element.remove();
      destroyContent(content);
    }
  };
}
