import { validateRadius } from "../../core/appearance.ts";
import { createRowAction } from "../../core/content-row.ts";
import { destroyContent } from "../../layout.ts";
import {
  resolveOverlayMode,
  resolveOverlayPositions
} from "../../core/overlay.ts";
import { registerOverlay } from "../../core/overlay-manager.ts";
import { positionElement } from "../../core/positioning.ts";
import { normalizeTooltipPositions } from "./tooltip.ts";
import {
  appendTooltipContent,
  createTooltipContent,
  createTooltipElement
} from "./tooltip-element.ts";
import type {
  ContentRow,
  MenuInlineAction,
  TooltipDiscovery,
  TooltipDiscoveryOptions,
  TooltipAction,
  TooltipPosition
} from "../../types.ts";
import type { OverlayMode } from "../../types.ts";

const tooltipSelector = "[data-jso-tooltip]";
let nextTooltipId = 0;

interface TooltipView {
  element: HTMLElement;
  target: HTMLElement;
  positions: TooltipPosition[];
  persistent: boolean;
  interactive: boolean;
  content: HTMLElement;
  unregisterOverlay: (() => void) | undefined;
}

function replaceViewContent(
  tooltip: TooltipView,
  value: ContentRow
): void {
  const previous = tooltip.content;
  const content = createTooltipContent(tooltip.element.ownerDocument, value);
  const placeholder = previous.ownerDocument.createComment("jso-tooltip-content");
  previous.replaceWith(placeholder);
  destroyContent(previous);
  placeholder.replaceWith(content);
  tooltip.content = content;
}

function validateActionPositions(actions: readonly TooltipAction[]): void {
  for (const action of actions) {
    if (action.position !== undefined &&
      action.position !== "left" && action.position !== "right") {
      throw new TypeError("Invalid tooltip action");
    }
  }
}

function appendCloseAction(content: HTMLElement): void {
  const close = createRowAction(content.ownerDocument, {
    name: "close", label: "Close tooltip", icon: "×"
  });
  close.classList.add("jso-tooltip-close");
  close.dataset.jsoTooltipClose = "";
  content.append(close);
}

function markTooltipActions(
  content: HTMLElement,
  actions: readonly MenuInlineAction[]
): void {
  const ordered = [
    ...actions.filter(action => action.position === "left"),
    ...actions.filter(action => action.position !== "left")
  ];
  const buttons = content.querySelectorAll<HTMLButtonElement>(
    ":scope > .jso-inline-action"
  );
  buttons.forEach((button, index) => {
    button.dataset.jsoTooltipAction = button.dataset.jsoAction;
    const callback = ordered[index]?.action;
    if (callback) button.addEventListener("click", () => callback(), true);
  });
}

function tooltipActions(
  row: ContentRow,
  inlineActions: MenuInlineAction[]
): MenuInlineAction[] {
  const actions: MenuInlineAction[] = [
    ...inlineActions,
    ...row.icons?.filter((icon): icon is MenuInlineAction =>
      icon.name !== undefined
    ) ?? []
  ];
  validateActionPositions(actions);
  return actions;
}

function tooltipViewContent(
  row: ContentRow,
  inlineActions: MenuInlineAction[]
): ContentRow {
  return {
    ...row,
    inlineActions: inlineActions.map(({ action: _action, ...item }) => item),
    ...(row.icons ? { icons: row.icons.map((icon) => {
      if (icon.name === undefined) return icon;
      const { action: _action, ...item } = icon;
      return item;
    }) } : {})
  };
}

function updateTooltipInteractivity(
  tooltip: TooltipView,
  row: ContentRow,
  actions: readonly MenuInlineAction[]
): void {
  tooltip.interactive = tooltip.persistent || actions.length > 0 ||
    tooltip.content.querySelector(
      "button, a[href], input, select, textarea, [tabindex]"
    ) !== null;
  tooltip.element.dataset.jsoInteractive = String(tooltip.interactive);
  tooltip.element.setAttribute(
    "role", tooltip.interactive ? "dialog" : "tooltip"
  );
  tooltip.element.style.pointerEvents = tooltip.interactive ? "auto" : "none";
  if (tooltip.interactive) {
    tooltip.element.setAttribute("aria-label", row.label);
  } else {
    tooltip.element.removeAttribute("aria-label");
  }
}

export function createTooltipDiscovery(
  root: HTMLElement,
  options: TooltipDiscoveryOptions = {}
): TooltipDiscovery {
  const doc = root.ownerDocument;
  const ownerWindow = doc.defaultView;
  if (!ownerWindow) throw new TypeError("Tooltip discovery requires a document window");
  const browserWindow = ownerWindow as Window & typeof globalThis;
  const delay = options.delay ?? 500;
  const offset = options.offset ?? 8;
  if (!Number.isFinite(delay) || delay < 0) {
    throw new TypeError("Tooltip delay must be a non-negative finite number");
  }
  if (!Number.isFinite(offset) || offset < 0) {
    throw new TypeError("Tooltip offset must be a non-negative finite number");
  }
  validateRadius(options.radius);
  normalizeTooltipPositions(options.position);

  let destroyed = false;
  let shared: TooltipView | undefined;
  let sharedTimer: ReturnType<typeof setTimeout> | undefined;
  let sharedTarget: HTMLElement | undefined;
  let pointerTarget: HTMLElement | undefined;
  let focusedTarget: HTMLElement | undefined;
  let sharedPointer = false;
  let sharedFocus = false;
  let suppressedInstance: HTMLElement | undefined;
  const instances = new Map<HTMLElement, TooltipView>();
  const pendingInstances = new Map<HTMLElement, ReturnType<typeof setTimeout>>();

  function reportError(error: unknown, target?: HTMLElement): void {
    root.dispatchEvent(new browserWindow.CustomEvent("jso:tooltip-error", {
      bubbles: true,
      detail: { error, target }
    }));
  }

  function getTarget(eventTarget: EventTarget | null): HTMLElement | null {
    const element = eventTarget instanceof browserWindow.Element
      ? eventTarget
      : eventTarget instanceof browserWindow.Node
        ? eventTarget.parentElement
        : null;
    const target = element?.closest<HTMLElement>(tooltipSelector) ?? null;
    return target && root.contains(target) ? target : null;
  }

  function getPositions(target: HTMLElement): TooltipPosition[] {
    return resolveOverlayPositions(
      target,
      "data-jso-tooltip-position",
      normalizeTooltipPositions(options.position)
    );
  }

  function addToken(element: HTMLElement, name: string, token: string): void {
    const tokens = (element.getAttribute(name) ?? "").split(/\s+/).filter(Boolean);
    if (!tokens.includes(token)) element.setAttribute(name, [...tokens, token].join(" "));
  }

  function removeToken(element: HTMLElement, name: string, token: string): void {
    const tokens = (element.getAttribute(name) ?? "").split(/\s+/).filter((value) => value && value !== token);
    if (tokens.length) element.setAttribute(name, tokens.join(" "));
    else element.removeAttribute(name);
  }

  function renderView(tooltip: TooltipView, target: HTMLElement): void {
    const value = options.getContent?.(target) ??
      target.getAttribute("data-jso-tooltip") ?? "";
    const row = typeof value === "string" ? { label: value } : value;
    const additionalActions = options.getActions?.(target) ?? [];
    const inlineActions: MenuInlineAction[] = [
      ...row.inlineActions ?? [], ...additionalActions
    ];
    const actions = tooltipActions(row, inlineActions);

    tooltip.target = target;
    tooltip.positions = getPositions(target);
    replaceViewContent(tooltip, tooltipViewContent(row, inlineActions));
    markTooltipActions(tooltip.content, actions);
    if (tooltip.persistent) appendCloseAction(tooltip.content);
    updateTooltipInteractivity(tooltip, row, actions);
  }

  function createView(target: HTMLElement, persistent: boolean): TooltipView {
    const element = createTooltipElement(doc, options);
    do {
      nextTooltipId += 1;
      element.id = `jso-tooltip-${nextTooltipId}`;
    } while (doc.getElementById(element.id));

    const content = doc.createElement("span");
    content.className = "jso-tooltip-content";
    appendTooltipContent(element, content);
    const tooltip: TooltipView = {
      element,
      target,
      positions: [],
      persistent,
      interactive: false,
      content,
      unregisterOverlay: undefined
    };
    element.addEventListener("click", (event) => onTooltipClick(event, tooltip));
    element.addEventListener("jso:row-action", (event) => {
      if (!(event instanceof browserWindow.CustomEvent)) return;
      tooltip.target.dispatchEvent(new browserWindow.CustomEvent("jso:tooltip-action", {
        bubbles: true,
        detail: { name: event.detail.name, target: tooltip.target }
      }));
      if (event.detail.action.closeOnActivate) dismissView(tooltip);
    });
    renderView(tooltip, target);
    doc.body.appendChild(element);
    return tooltip;
  }

  function onTooltipClick(event: MouseEvent, tooltip: TooltipView): void {
    const button = event.target instanceof browserWindow.Element
      ? event.target.closest<HTMLButtonElement>("button")
      : null;
    if (!button) return;
    if (button.hasAttribute("data-jso-tooltip-close")) {
      closeInstance(tooltip.target, button === doc.activeElement);
      return;
    }
  }

  function dismissView(tooltip: TooltipView): void {
    if (tooltip.persistent) closeInstance(tooltip.target);
    else hideShared();
  }

  function position(tooltip: TooltipView): void {
    if (tooltip.element.hidden || !tooltip.target.isConnected) return;
    try {
      tooltip.positions = getPositions(tooltip.target);
      positionElement(
        tooltip.element,
        tooltip.target.getBoundingClientRect(),
        offset,
        tooltip.positions,
        { widthProperty: "--jso-tooltip-available-width", arrow: true }
      );
    } catch (error) {
      reportError(error, tooltip.target);
    }
  }

  function hideShared(): void {
    if (sharedTimer !== undefined) clearTimeout(sharedTimer);
    sharedTimer = undefined;
    if (!shared) return;
    shared.unregisterOverlay?.();
    shared.unregisterOverlay = undefined;
    shared.element.hidden = true;
    shared.element.classList.remove("jso-is-active");
    if (sharedTarget) {
      removeToken(sharedTarget, "aria-describedby", shared.element.id);
      removeToken(sharedTarget, "aria-controls", shared.element.id);
    }
    sharedTarget = undefined;
    sharedPointer = false;
    sharedFocus = false;
  }

  function releaseInstanceSuppression(target: HTMLElement): void {
    if (
      suppressedInstance === target &&
      pointerTarget !== target &&
      focusedTarget !== target
    ) {
      suppressedInstance = undefined;
    }
  }

  function closeInstance(target: HTMLElement, restoreFocus = false): void {
    const timer = pendingInstances.get(target);
    if (timer !== undefined) clearTimeout(timer);
    pendingInstances.delete(target);
    const instance = instances.get(target);
    if (!instance) return;
    instance.unregisterOverlay?.();
    instance.unregisterOverlay = undefined;
    instance.element.remove();
    destroyContent(instance.content);
    removeToken(target, "aria-controls", instance.element.id);
    instances.delete(target);
    suppressedInstance = target;
    if (restoreFocus && target.isConnected) target.focus();
    releaseInstanceSuppression(target);
  }

  function createShared(target: HTMLElement): TooltipView {
    if (shared) {
      if (sharedTarget) {
        removeToken(sharedTarget, "aria-describedby", shared.element.id);
        removeToken(sharedTarget, "aria-controls", shared.element.id);
      }
      renderView(shared, target);
    } else {
      shared = createView(target, false);
      shared.element.addEventListener("pointerenter", () => {
        sharedPointer = true;
      });
      shared.element.addEventListener("pointerleave", () => {
        sharedPointer = false;
        dismissSharedIfInactive();
      });
      shared.element.addEventListener("focusin", () => {
        sharedFocus = true;
      });
      shared.element.addEventListener("focusout", (event) => {
        if (event.relatedTarget instanceof browserWindow.Node && shared?.element.contains(event.relatedTarget)) return;
        sharedFocus = false;
        dismissSharedIfInactive();
      });
    }
    sharedTarget = target;
    return shared;
  }

  function dismissSharedIfInactive(): void {
    if (!pointerTarget && !focusedTarget && !sharedPointer && !sharedFocus) {
      if (sharedTimer !== undefined) clearTimeout(sharedTimer);
      sharedTimer = undefined;
      hideShared();
    }
  }

  function activateShared(target: HTMLElement): void {
    if (
      sharedTarget === target &&
      shared &&
      (!shared.element.hidden || sharedTimer !== undefined)
    ) return;
    if (sharedTimer !== undefined) clearTimeout(sharedTimer);
    sharedTimer = undefined;
    try {
      if (sharedTarget !== target && shared) hideShared();
      const tooltip = createShared(target);
      if (tooltip.interactive) addToken(target, "aria-controls", tooltip.element.id);
      else addToken(target, "aria-describedby", tooltip.element.id);
      sharedTimer = setTimeout(() => {
        sharedTimer = undefined;
        if (destroyed || (!pointerTarget && !focusedTarget)) {
          hideShared();
          return;
        }
        tooltip.element.hidden = false;
        tooltip.element.classList.add("jso-is-active");
        tooltip.unregisterOverlay?.();
        tooltip.unregisterOverlay = registerOverlay(doc, hideShared);
        position(tooltip);
        if (tooltip.interactive && focusedTarget === target) {
          tooltip.element.querySelector<HTMLButtonElement>("button")?.focus();
        }
      }, delay);
    } catch (error) {
      reportError(error, target);
    }
  }

  function activateInstance(target: HTMLElement): void {
    if (
      suppressedInstance === target ||
      instances.has(target) ||
      pendingInstances.has(target)
    ) return;
    const timer = setTimeout(() => {
      pendingInstances.delete(target);
      if (destroyed || (pointerTarget !== target && focusedTarget !== target)) return;
      try {
        const instance = createView(target, true);
        instances.set(target, instance);
        addToken(target, "aria-controls", instance.element.id);
        instance.element.hidden = false;
        instance.element.classList.add("jso-is-active");
        instance.unregisterOverlay = registerOverlay(
          doc,
          () => closeInstance(target)
        );
        position(instance);
        if (focusedTarget === target) {
          instance.element.querySelector<HTMLButtonElement>("button")?.focus();
        }
      } catch (error) {
        reportError(error, target);
      }
    }, delay);
    pendingInstances.set(target, timer);
  }

  function activate(target: HTMLElement): void {
    if (!target.hasAttribute("data-jso-tooltip")) return;
    let mode: OverlayMode;
    try {
      mode = resolveOverlayMode(target, "data-jso-tooltip-mode");
    } catch (error) {
      reportError(error, target);
      return;
    }
    if (mode === "instance") {
      if (sharedTarget) hideShared();
      activateInstance(target);
      return;
    }
    activateShared(target);
  }

  function onPointerOver(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    const target = getTarget(event.target);
    if (!target || (event.relatedTarget instanceof browserWindow.Node && target.contains(event.relatedTarget))) return;
    pointerTarget = target;
    activate(target);
  }

  function onPointerOut(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    const target = getTarget(event.target);
    if (!target || (event.relatedTarget instanceof browserWindow.Node && target.contains(event.relatedTarget))) return;
    if (shared?.element.contains(event.relatedTarget as Node)) {
      sharedPointer = true;
      pointerTarget = undefined;
    } else if (pointerTarget === target) {
      pointerTarget = undefined;
    }
    if (focusedTarget !== target) cancelPendingInstance(target);
    releaseInstanceSuppression(target);
    dismissSharedIfInactive();
  }

  function onFocusIn(event: FocusEvent): void {
    const target = getTarget(event.target);
    if (!target) return;
    focusedTarget = target;
    activate(target);
  }

  function onFocusOut(event: FocusEvent): void {
    const target = getTarget(event.target);
    if (!target || (event.relatedTarget instanceof browserWindow.Node && target.contains(event.relatedTarget))) return;
    if (shared?.element.contains(event.relatedTarget as Node)) {
      sharedFocus = true;
      focusedTarget = undefined;
    } else if (focusedTarget === target) {
      focusedTarget = undefined;
    }
    if (pointerTarget !== target) cancelPendingInstance(target);
    releaseInstanceSuppression(target);
    dismissSharedIfInactive();
  }

  function cancelPendingInstance(target: HTMLElement): void {
    if (target.dataset.jsoTooltipMode !== "instance") return;
    const timer = pendingInstances.get(target);
    if (timer !== undefined) clearTimeout(timer);
    pendingInstances.delete(target);
  }

  function reposition(): void {
    if (shared) position(shared);
    for (const [target, instance] of [...instances]) {
      if (!target.isConnected) closeInstance(target);
      else position(instance);
    }
  }

  function removeTarget(target: HTMLElement): void {
    if (pointerTarget === target) pointerTarget = undefined;
    if (focusedTarget === target) focusedTarget = undefined;
    if (sharedTarget === target) hideShared();
    closeInstance(target);
  }

  root.addEventListener("pointerover", onPointerOver);
  root.addEventListener("pointerout", onPointerOut);
  root.addEventListener("focusin", onFocusIn);
  root.addEventListener("focusout", onFocusOut);
  browserWindow.addEventListener("resize", reposition);
  browserWindow.addEventListener("scroll", reposition, true);

  return {
    remove: removeTarget,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      root.removeEventListener("pointerover", onPointerOver);
      root.removeEventListener("pointerout", onPointerOut);
      root.removeEventListener("focusin", onFocusIn);
      root.removeEventListener("focusout", onFocusOut);
      browserWindow.removeEventListener("resize", reposition);
      browserWindow.removeEventListener("scroll", reposition, true);
      if (sharedTimer !== undefined) clearTimeout(sharedTimer);
      for (const timer of pendingInstances.values()) clearTimeout(timer);
      pendingInstances.clear();
      hideShared();
      for (const target of [...instances.keys()]) closeInstance(target);
      suppressedInstance = undefined;
      shared?.element.remove();
      if (shared) destroyContent(shared.content);
      shared = undefined;
    }
  };
}
