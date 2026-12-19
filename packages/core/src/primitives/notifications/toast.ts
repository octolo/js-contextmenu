import {
  applyItemStyle,
  applyOverlaySpacing,
  validateColor,
  validateRadius
} from "../../core/appearance.ts";
import { createContentRow, createRowAction } from "../../core/content-row.ts";
import { destroyContent } from "../../layout.ts";
import type {
  ContentRow,
  OverlayColorScheme,
  OverlaySize,
  OverlayTheme,
  Toast,
  ToastOptions,
  ToastPosition
} from "../../types.ts";

interface ToastRegion {
  element: HTMLElement;
  count: number;
}

const toastRegions = new WeakMap<Document, Map<ToastPosition, ToastRegion>>();
const toastPositions: readonly ToastPosition[] = [
  "top-left",
  "top-center",
  "top-right",
  "bottom-left",
  "bottom-center",
  "bottom-right"
];
const maxDuration = 2_147_483_647;

function getToastRegion(
  doc: Document,
  position: ToastPosition
): { region: ToastRegion; regions: Map<ToastPosition, ToastRegion> } {
  let regions = toastRegions.get(doc);
  if (!regions) {
    regions = new Map();
    toastRegions.set(doc, regions);
  }

  let region = regions.get(position);
  if (!region) {
    const element = doc.createElement("div");
    element.className = `jso-toast-region jso-toast-region-${position}`;
    doc.body.append(element);
    region = { element, count: 0 };
    regions.set(position, region);
  }
  return { region, regions };
}

function validateToastPresentation(options: ToastOptions): void {
  if (options.level !== undefined && !["info", "success", "warning", "error"].includes(options.level)) {
    throw new TypeError("Toast level must be info, success, warning or error");
  }
  if (options.progress !== undefined && typeof options.progress !== "boolean") {
    throw new TypeError("Toast progress must be a boolean");
  }
  if (options.progressColor !== undefined && options.progressColor !== "") {
    validateColor(options.progressColor, "progressColor");
  }
  validateRadius(options.radius);
}

function validateToastMessage(message: string | ContentRow): void {
  const label = typeof message === "string" ? message : message?.label;
  const composed = typeof message === "object" && message !== null &&
    (message.content !== undefined || Boolean(message.items?.length));
  if (typeof label !== "string" || (!label.trim() && !composed)) {
    throw new TypeError("Toast message must be a non-empty string");
  }
}

function validateToast(message: string | ContentRow, options: ToastOptions) {
  validateToastMessage(message);
  const role = options.role ?? "status";
  if (role !== "status" && role !== "alert") {
    throw new TypeError("Toast role must be status or alert");
  }
  const position = options.position ?? "bottom-right";
  if (!toastPositions.includes(position)) {
    throw new TypeError("Toast position must be a supported screen edge");
  }
  const duration = options.duration ?? (role === "alert" ? 0 : 5000);
  if (!Number.isFinite(duration) || duration < 0 || duration > maxDuration) {
    throw new TypeError("Toast duration must be between 0 and 2147483647");
  }
  const closeLabel = options.closeLabel ?? "Dismiss notification";
  if (typeof closeLabel !== "string" || !closeLabel.trim()) {
    throw new TypeError("Toast close label must be a non-empty string");
  }
  validateToastPresentation(options);
  return { role, position, duration, closeLabel };
}

function applyToastChrome(element: HTMLElement, options: ToastOptions): void {
  if (options.level !== undefined) element.dataset.jsoLevel = options.level;
  if (options.itemStyle) applyItemStyle(element, options.itemStyle);
  applyOverlaySpacing(element, options);
  if (options.radius !== undefined) {
    element.style.setProperty("border-radius", options.radius);
  }
  if (options.progressColor !== undefined && options.progressColor !== "") {
    element.style.setProperty("--jso-toast-progress", options.progressColor);
  }
}

function createToastMessage(
  doc: Document,
  message: string | ContentRow,
  role: "status" | "alert"
): { announcement: HTMLElement; structuredContent: ReturnType<typeof createContentRow> | undefined } {
  const announcement = doc.createElement(typeof message === "string" ? "span" : "div");
  announcement.className = "jso-toast-message";
  announcement.setAttribute("role", role);
  announcement.setAttribute("aria-live", role === "alert" ? "assertive" : "polite");
  announcement.setAttribute("aria-atomic", "true");
  const structuredContent = typeof message === "string"
    ? undefined
    : createContentRow(message, doc);
  if (structuredContent) announcement.append(structuredContent);
  else announcement.textContent = String(message);
  return { announcement, structuredContent };
}

export function createToast(message: string | ContentRow, options: ToastOptions = {}): Toast {
  const { role, position, duration, closeLabel } = validateToast(message, options);
  const doc = globalThis.document;
  const view = doc?.defaultView;
  if (!doc?.body?.isConnected || !view) {
    throw new TypeError("Toast requires a connected document with a window and body");
  }
  const browserWindow = view;

  const element = doc.createElement("div");
  element.className = `jso-context-menu jso-toast jso-row jso-is-active ${options.size ?? "normal"}`;
  element.dataset.jsoTheme = options.theme ?? "default";
  element.dataset.jsoColorScheme = options.colorScheme ?? "auto";
  applyToastChrome(element, options);

  const { announcement, structuredContent } = createToastMessage(doc, message, role);

  const closeButton = createRowAction(doc, {
    name: "dismiss", label: closeLabel, icon: "×"
  });
  closeButton.classList.add("jso-toast-dismiss");
  element.append(announcement, closeButton);

  const { region, regions } = getToastRegion(doc, position);
  region.element.append(element);
  region.count += 1;

  let progress: Animation | undefined;
  if (options.progress && duration > 0) {
    const bar = doc.createElement("span");
    bar.className = "jso-toast-progress";
    bar.setAttribute("aria-hidden", "true");
    element.append(bar);
    progress = bar.animate(
      [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }],
      { duration, fill: "forwards" }
    );
    progress.pause();
  }

  let open = true;
  let remaining = duration;
  let timer: number | undefined;
  let timerStartedAt = 0;
  const pauseReasons = new Set<string>();

  function ensureOpen(): void {
    if (!open) throw new Error("Toast has been dismissed");
  }

  function schedule(): void {
    if (!open || duration === 0 || pauseReasons.size > 0 || timer !== undefined) {
      return;
    }
    timerStartedAt = browserWindow.performance.now();
    if (progress) progress.currentTime = duration - remaining;
    progress?.play();
    timer = browserWindow.setTimeout(() => {
      timer = undefined;
      remaining = 0;
      close();
    }, remaining);
  }

  function pause(reason: string): void {
    if (!open || duration === 0 || pauseReasons.has(reason)) return;
    pauseReasons.add(reason);
    if (pauseReasons.size !== 1 || timer === undefined) return;
    browserWindow.clearTimeout(timer);
    progress?.pause();
    timer = undefined;
    remaining = Math.max(
      0,
      remaining - (browserWindow.performance.now() - timerStartedAt)
    );
    if (progress) progress.currentTime = duration - remaining;
  }

  function resume(reason: string): void {
    if (!pauseReasons.delete(reason)) return;
    schedule();
  }

  function onPointerEnter(): void {
    pause("pointer");
  }

  function onPointerLeave(): void {
    resume("pointer");
  }

  function onFocusIn(): void {
    pause("focus");
  }

  function onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;
    if (next instanceof browserWindow.Node && element.contains(next)) return;
    resume("focus");
  }

  function onRowAction(event: Event): void {
    if (event instanceof browserWindow.CustomEvent && event.detail?.action?.closeOnActivate) close();
  }

  function close(): void {
    if (!open) return;
    open = false;
    if (timer !== undefined) browserWindow.clearTimeout(timer);
    timer = undefined;
    progress?.cancel();
    element.removeEventListener("pointerenter", onPointerEnter);
    element.removeEventListener("pointerleave", onPointerLeave);
    element.removeEventListener("focusin", onFocusIn);
    element.removeEventListener("focusout", onFocusOut);
    closeButton.removeEventListener("click", close);
    element.removeEventListener("jso:row-action", onRowAction);
    element.remove();
    region.count -= 1;
    if (region.count === 0) {
      region.element.remove();
      regions.delete(position);
      if (regions.size === 0) toastRegions.delete(doc);
    }
    if (structuredContent) destroyContent(structuredContent);
  }

  element.addEventListener("pointerenter", onPointerEnter);
  element.addEventListener("pointerleave", onPointerLeave);
  element.addEventListener("focusin", onFocusIn);
  element.addEventListener("focusout", onFocusOut);
  closeButton.addEventListener("click", close);
  element.addEventListener("jso:row-action", onRowAction);
  schedule();

  return {
    element,
    close,
    destroy: close,
    isOpen: () => open,
    setTheme(theme: OverlayTheme) {
      ensureOpen();
      element.dataset.jsoTheme = theme;
    },
    setSize(size: OverlaySize) {
      ensureOpen();
      element.classList.remove("small", "normal", "large");
      if (size !== "normal") element.classList.add(size);
    },
    setColorScheme(scheme: OverlayColorScheme) {
      ensureOpen();
      element.dataset.jsoColorScheme = scheme;
    },
    setRadius(radius?: string) {
      ensureOpen();
      validateRadius(radius);
      if (radius === undefined) element.style.removeProperty("border-radius");
      else element.style.setProperty("border-radius", radius);
    }
  };
}
