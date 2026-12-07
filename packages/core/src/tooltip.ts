import { applyItemStyle, validateRadius } from "./appearance.ts";
import { positionAnchor } from "./dom.ts";
import type { Tooltip, TooltipOptions, TooltipPosition } from "./types.ts";

let nextId = 0;

export function createTooltip(target: HTMLElement, text: string, options: TooltipOptions = {}): Tooltip {
  const delay = options.delay ?? 500;
  const offset = options.offset ?? 8;
  const preferred = options.position ?? "top";
  if (!Number.isFinite(delay) || delay < 0) throw new TypeError("Tooltip delay must be a non-negative finite number");
  if (!Number.isFinite(offset) || offset < 0) throw new TypeError("Tooltip offset must be a non-negative finite number");
  if (!["top", "bottom", "left", "right"].includes(preferred)) throw new TypeError("Invalid tooltip position");
  validateRadius(options.radius);
  const doc = target.ownerDocument;
  const element = doc.createElement("div");
  if (options.itemStyle) applyItemStyle(element, options.itemStyle);
  if (options.radius !== undefined) element.style.setProperty("border-radius", options.radius);
  do {
    nextId += 1;
    element.id = `jscm-tooltip-${nextId}`;
  } while (doc.getElementById(element.id));
  element.className = `jscm-context-menu jscm-tooltip ${options.size ?? "small"}`;
  element.dataset.jscmTheme = options.theme ?? "default";
  element.dataset.jscmColorScheme = options.colorScheme ?? "auto";
  element.setAttribute("role", "tooltip");
  element.hidden = true;
  const content = doc.createElement("span");
  content.className = "jscm-tooltip-content";
  content.textContent = text;
  element.appendChild(content);
  doc.body.appendChild(element);
  const descriptions = (target.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  target.setAttribute("aria-describedby", [...descriptions, element.id].join(" "));

  let hovered = false;
  let focused = target.contains(doc.activeElement);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let destroyed = false;

  function hide(): void {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    element.hidden = true;
    element.classList.remove("jscm-is-active");
  }

  function position(): void {
    if (element.hidden) return;
    element.style.removeProperty("--jscm-tooltip-available-width");
    element.style.removeProperty("--jscm-available-height");
    const targetRect = target.getBoundingClientRect();
    let actual: TooltipPosition;
    if (preferred === "top" || preferred === "bottom") {
      actual = positionAnchor(element, target, offset, preferred === "top" ? "above" : "below") === "above"
        ? "top"
        : "bottom";
      const rect = element.getBoundingClientRect();
      const top = Number.parseFloat(element.style.top);
      const left = targetRect.left + (targetRect.width - rect.width) / 2;
      element.style.left = `${Math.max(0, Math.min(left, window.innerWidth - rect.width))}px`;
      element.style.top = `${Math.max(0, Math.min(top, window.innerHeight - rect.height))}px`;
    } else {
      const rect = element.getBoundingClientRect();
      const leftSpace = Math.max(0, targetRect.left - offset);
      const rightSpace = Math.max(0, window.innerWidth - targetRect.right - offset);
      const preferredSpace = preferred === "left" ? leftSpace : rightSpace;
      const oppositeSpace = preferred === "left" ? rightSpace : leftSpace;
      actual = rect.width > preferredSpace && oppositeSpace > preferredSpace
        ? (preferred === "left" ? "right" : "left")
        : preferred;
      const available = actual === "left" ? leftSpace : rightSpace;
      element.style.setProperty("--jscm-tooltip-available-width", `${available}px`);
      const fitted = element.getBoundingClientRect();
      const left = actual === "left"
        ? targetRect.left - offset - fitted.width
        : targetRect.right + offset;
      const top = targetRect.top + (targetRect.height - fitted.height) / 2;
      element.style.left = `${Math.max(0, Math.min(left, window.innerWidth - fitted.width))}px`;
      element.style.top = `${Math.max(0, Math.min(top, window.innerHeight - fitted.height))}px`;
    }

    element.dataset.jscmPosition = actual;
    const rect = element.getBoundingClientRect();
    const vertical = actual === "top" || actual === "bottom";
    const size = vertical ? rect.width : rect.height;
    const center = vertical
      ? targetRect.left + targetRect.width / 2 - rect.left
      : targetRect.top + targetRect.height / 2 - rect.top;
    const inset = Math.min(8, size / 2);
    element.style.setProperty("--jscm-tooltip-arrow-offset", `${Math.max(inset, Math.min(center, size - inset))}px`);
  }

  function schedule(): void {
    if (timer !== undefined || !element.hidden) return;
    timer = setTimeout(() => {
      timer = undefined;
      if (destroyed || !target.isConnected || (!hovered && !focused)) return;
      element.hidden = false;
      element.classList.add("jscm-is-active");
      position();
    }, delay);
  }

  function onEnter(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    hovered = true;
    schedule();
  }

  function onLeave(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    hovered = false;
    if (!focused) hide();
  }

  function onFocus(): void {
    focused = true;
    schedule();
  }

  function onBlur(event: FocusEvent): void {
    if (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return;
    focused = false;
    if (!hovered) hide();
  }

  function onKey(event: KeyboardEvent): void {
    if (event.key === "Escape") hide();
  }

  target.addEventListener("pointerenter", onEnter);
  target.addEventListener("pointerleave", onLeave);
  target.addEventListener("focusin", onFocus);
  target.addEventListener("focusout", onBlur);
  doc.addEventListener("keydown", onKey);
  window.addEventListener("resize", position);
  window.addEventListener("scroll", position, true);
  if (focused) schedule();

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
      doc.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      const remaining = (target.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(id => id && id !== element.id);
      if (remaining.length) target.setAttribute("aria-describedby", remaining.join(" "));
      else target.removeAttribute("aria-describedby");
      element.remove();
    }
  };
}
