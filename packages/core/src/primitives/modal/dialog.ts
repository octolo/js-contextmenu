import { applyItemStyle, applyOverlaySpacing, validateRadius } from "../../core/appearance.ts";
import { registerModal } from "./modal-manager.ts";
import { registerOverlay } from "../../core/overlay-manager.ts";
import type {
  Dialog,
  DialogOptions,
  OverlayColorScheme,
  OverlaySize,
  OverlayTheme
} from "../../types.ts";

let nextId = 0;

const focusableSelector = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "object",
  "embed",
  "audio[controls]",
  "video[controls]",
  "summary",
  "[contenteditable='true']",
  "[tabindex]:not([tabindex='-1'])"
].join(",");

export function createDialog(
  content: HTMLElement,
  options: DialogOptions
): Dialog {
  const doc = content.ownerDocument;
  const view = doc.defaultView;
  const mount = doc.body;

  if (!view || !mount) {
    throw new TypeError("Dialog requires a document with a window and body");
  }
  const browserWindow = view;
  if (typeof options.label !== "string" || !options.label.trim()) {
    throw new TypeError("Dialog label must be a non-empty string");
  }
  validateRadius(options.radius);

  const layer = doc.createElement("div");
  layer.className = "jscm-dialog-layer";
  layer.hidden = true;

  const element = doc.createElement("div");
  do {
    nextId += 1;
    element.id = `jscm-dialog-${nextId}`;
  } while (doc.getElementById(element.id));
  element.className = `jscm-context-menu jscm-dialog ${options.size ?? "normal"}`;
  element.dataset.jscmTheme = options.theme ?? "default";
  element.dataset.jscmColorScheme = options.colorScheme ?? "auto";
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-modal", "true");
  element.setAttribute("aria-label", options.label);
  element.tabIndex = -1;
  if (options.itemStyle) applyItemStyle(element, options.itemStyle);
  applyOverlaySpacing(element, options);
  if (options.radius !== undefined) {
    element.style.setProperty("border-radius", options.radius);
  }

  const contentContainer = doc.createElement("div");
  contentContainer.className = "jscm-dialog-content";
  const placeholder = doc.createComment("jscm-dialog-content");
  content.parentNode?.insertBefore(placeholder, content);
  contentContainer.append(content);
  element.append(contentContainer);
  layer.append(element);
  mount.append(layer);

  let open = false;
  let destroyed = false;
  let unregisterOverlay: (() => void) | undefined;
  let modalRegistration: ReturnType<typeof registerModal> | undefined;
  let restoreFocus: HTMLElement | undefined;

  function ensureAlive(): void {
    if (destroyed) throw new Error("Dialog has been destroyed");
  }

  function getFocusableElements(): HTMLElement[] {
    return [...element.querySelectorAll<HTMLElement>(focusableSelector)].filter(
      (candidate) =>
        candidate.tabIndex >= 0 &&
        !candidate.closest("[hidden], [inert], [aria-hidden='true']") &&
        browserWindow.getComputedStyle(candidate).visibility !== "hidden" &&
        candidate.getClientRects().length > 0
    );
  }

  function focusInitial(): void {
    const focusable = getFocusableElements();
    const target = focusable.find((candidate) => candidate.hasAttribute("autofocus"))
      ?? focusable[0]
      ?? element;
    target.focus({ preventScroll: true });
  }

  function onFocusIn(event: FocusEvent): void {
    if (!modalRegistration?.isTopmost()) return;
    if (
      event.target instanceof browserWindow.Node &&
      element.contains(event.target)
    ) return;
    focusInitial();
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key !== "Tab" || !modalRegistration?.isTopmost()) return;
    const focusable = getFocusableElements();
    if (focusable.length === 0) {
      event.preventDefault();
      element.focus({ preventScroll: true });
      return;
    }

    const first = focusable[0];
    const last = focusable.at(-1);
    const active = doc.activeElement;
    if (event.shiftKey && (active === first || !element.contains(active))) {
      event.preventDefault();
      last?.focus({ preventScroll: true });
    } else if (!event.shiftKey && (active === last || !element.contains(active))) {
      event.preventDefault();
      first?.focus({ preventScroll: true });
    }
  }

  function show(): void {
    const active = doc.activeElement;
    restoreFocus = active instanceof browserWindow.HTMLElement && active !== mount
      ? active
      : undefined;
    open = true;
    layer.hidden = false;
    element.classList.add("jscm-is-active");
    modalRegistration = registerModal(doc, layer);
    doc.addEventListener("focusin", onFocusIn, true);
    element.addEventListener("keydown", onKeyDown);
    unregisterOverlay = registerOverlay(doc, () => {
      if (options.closeOnEscape !== false) setOpen(false);
    }, {
      outside: [element],
      dismissOutside: () => {
        if (options.closeOnBackdrop) setOpen(false);
      }
    });
    focusInitial();
    options.onOpenChange?.(true);
  }

  function hide(): void {
    open = false;
    layer.hidden = true;
    element.classList.remove("jscm-is-active");
    doc.removeEventListener("focusin", onFocusIn, true);
    element.removeEventListener("keydown", onKeyDown);
    unregisterOverlay?.();
    unregisterOverlay = undefined;
    modalRegistration?.unregister();
    modalRegistration = undefined;
    if (restoreFocus?.isConnected && !restoreFocus.closest("[inert]")) {
      restoreFocus.focus({ preventScroll: true });
    }
    restoreFocus = undefined;
    options.onOpenChange?.(false);
  }

  function setOpen(nextOpen: boolean): void {
    if (destroyed && nextOpen) ensureAlive();
    if (destroyed) return;
    if (open === nextOpen) return;
    if (nextOpen && (!mount.isConnected || !element.isConnected)) {
      throw new Error("Dialog document body must be connected before opening");
    }

    if (nextOpen) {
      show();
      return;
    }

    hide();
  }

  return {
    element,
    open() {
      ensureAlive();
      setOpen(true);
    },
    close() {
      setOpen(false);
    },
    isOpen() {
      return open;
    },
    setTheme(theme: OverlayTheme) {
      ensureAlive();
      element.dataset.jscmTheme = theme;
    },
    setSize(size: OverlaySize) {
      ensureAlive();
      element.classList.remove("small", "normal", "large");
      if (size !== "normal") element.classList.add(size);
    },
    setColorScheme(scheme: OverlayColorScheme) {
      ensureAlive();
      element.dataset.jscmColorScheme = scheme;
    },
    setRadius(radius?: string) {
      ensureAlive();
      validateRadius(radius);
      if (radius === undefined) element.style.removeProperty("border-radius");
      else element.style.setProperty("border-radius", radius);
    },
    destroy() {
      if (destroyed) return;
      setOpen(false);
      destroyed = true;
      if (content.parentNode === contentContainer) {
        if (placeholder.parentNode) {
          placeholder.parentNode.replaceChild(content, placeholder);
        } else {
          content.remove();
        }
      } else {
        placeholder.remove();
      }
      layer.remove();
    }
  };
}
