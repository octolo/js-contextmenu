import { createContextMenu } from "./menu.ts";
import { resolveOverlayMode, resolveOverlayPositions } from "../../core/overlay.ts";
import { normalizePositions } from "../../core/positioning.ts";
import type {
  ContextMenu,
  ContextMenuDiscovery,
  ContextMenuDiscoveryOptions,
  ContextMenuOptions,
  MenuAction,
  MenuItem,
  MenuItemsResult,
  TooltipPosition
} from "../../types.ts";

const menuSelector = "[data-jscm-menu]";
const defaultPositions: TooltipPosition[] = [
  "bottom-left",
  "top-left",
  "bottom-right",
  "top-right"
];

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function resolveJsonAction(
  item: JsonRecord,
  property: "action" | "function",
  actions: Readonly<Record<string, MenuAction>>
): void {
  const action = item[property];
  if (action === undefined || typeof action === "function") return;
  if (typeof action !== "string") {
    throw new TypeError(`JSON menu ${property} must be an action name`);
  }
  const callback = actions[action];
  if (!callback) throw new TypeError(`Unknown JSON menu action: ${action}`);
  item[property] = callback;
}

function validateJsonItem(item: JsonRecord): void {
  const type = item.type;
  if (
    type === "custom" ||
    (type !== undefined &&
      type !== "separator" &&
      type !== "heading" &&
      type !== "block" &&
      type !== "checkbox" &&
      type !== "radio")
  ) {
    throw new TypeError("Unsupported JSON menu item type");
  }
  if (type !== "separator" && typeof item.label !== "string" && type !== "block") {
    throw new TypeError("JSON menu items require a string label");
  }
  if (type === "checkbox" && typeof item.checked !== "boolean") {
    throw new TypeError("JSON checkbox items require a boolean checked value");
  }
  if (type === "radio" && (
    typeof item.checked !== "boolean" ||
    typeof item.radioGroup !== "string"
  )) {
    throw new TypeError("JSON radio items require checked and radioGroup values");
  }
}

function hydrateJsonItem(
  value: unknown,
  actions: Readonly<Record<string, MenuAction>>
): MenuItem {
  if (!isRecord(value)) throw new TypeError("JSON menu items must be objects");
  const item: JsonRecord = { ...value };
  validateJsonItem(item);
  resolveJsonAction(item, "action", actions);
  resolveJsonAction(item, "function", actions);
  if (Array.isArray(item.subMenu)) {
    item.subMenu = item.subMenu.map((child) => hydrateJsonItem(child, actions));
  } else if (item.subMenu !== undefined) {
    throw new TypeError("JSON subMenu must be an array");
  }
  if (item.type === "block" && item.items !== undefined) {
    if (!Array.isArray(item.items)) throw new TypeError("JSON block items must be an array");
    item.items = item.items.map((child) => hydrateJsonItem(child, actions));
  }
  for (const field of ["inlineActions", "icons"]) {
    if (!Array.isArray(item[field])) continue;
    item[field] = item[field].map((value) => {
      if (!isRecord(value)) throw new TypeError("JSON inline actions must be objects");
      const action = value.action;
      if (action === undefined) return value;
      if (typeof action !== "string" || !actions[action]) {
        throw new TypeError(`Unknown JSON menu action: ${String(action)}`);
      }
      return { ...value, action: actions[action] };
    });
  }
  return item as unknown as MenuItem;
}

function parseJsonMenu(
  source: string,
  actions: Readonly<Record<string, MenuAction>>
): MenuItemsResult {
  const value: unknown = JSON.parse(source);
  const config = Array.isArray(value) ? { items: value } : value;
  if (!isRecord(config) || !Array.isArray(config.items)) {
    throw new TypeError("JSON menu config must be an item array or an object with items");
  }
  return {
    items: config.items.map((item) => hydrateJsonItem(item, actions)),
    data: config.data
  };
}

function isPromise(value: unknown): value is Promise<MenuItemsResult> {
  return typeof (value as Promise<MenuItemsResult> | null)?.then === "function";
}

export function createContextMenuDiscovery(
  root: HTMLElement,
  options: ContextMenuDiscoveryOptions = {}
): ContextMenuDiscovery {
  const doc = root.ownerDocument;
  const ownerWindow = doc.defaultView;
  if (!ownerWindow) throw new TypeError("Menu discovery requires a document window");
  const browserWindow = ownerWindow as Window & typeof globalThis;
  const {
    menus = {},
    getMenu: resolveMenu,
    actions = {},
    longPressMs = 500,
    ...menuOptions
  } = options;
  const fallbackPositions = normalizePositions(menuOptions.position, defaultPositions);
  const contextOptions: ContextMenuOptions = {
    ...menuOptions,
    position: fallbackPositions
  };
  const instances = new Map<HTMLElement, ContextMenu>();
  let shared: ContextMenu | undefined;
  let sharedTarget: HTMLElement | undefined;
  let destroyed = false;
  let activePointer: { id: number; target: HTMLElement; x: number; y: number } | undefined;
  let longPressTimer: ReturnType<typeof setTimeout> | undefined;
  let suppressTarget: HTMLElement | undefined;
  let suppressTimer: ReturnType<typeof setTimeout> | undefined;

  if (longPressMs !== false && (!Number.isFinite(longPressMs) || longPressMs < 0)) {
    throw new TypeError("Long-press delay must be a non-negative finite number");
  }

  function reportError(error: unknown, target?: HTMLElement, key?: string): void {
    root.dispatchEvent(new browserWindow.CustomEvent("jscm:menu-error", {
      bubbles: true,
      detail: { error, target, key }
    }));
  }

  function getTarget(eventTarget: EventTarget | null): HTMLElement | null {
    const element = eventTarget instanceof browserWindow.Element
      ? eventTarget
      : eventTarget instanceof browserWindow.Node
        ? eventTarget.parentElement
        : null;
    const target = element?.closest<HTMLElement>(menuSelector) ?? null;
    return target && root.contains(target) ? target : null;
  }

  function getMenuInstance(target: HTMLElement, mode: "shared" | "instance"): ContextMenu {
    if (mode === "shared") {
      shared ??= createContextMenu(contextOptions);
      sharedTarget = target;
      return shared;
    }
    let instance = instances.get(target);
    if (!instance) {
      instance = createContextMenu({
        ...contextOptions,
        closeOnMouseLeave: contextOptions.closeOnMouseLeave ?? false
      });
      instances.set(target, instance);
    }
    return instance;
  }

  function resolveDefinition(
    target: HTMLElement,
    event: MouseEvent
  ): {
    menu: MenuItemsResult | Promise<MenuItemsResult>;
  } {
    const value = target.getAttribute("data-jscm-menu")?.trim();
    if (!value) throw new TypeError("data-jscm-menu requires a menu key or JSON config");
    const json = value.startsWith("json:") ? value.slice(5) : value;
    if (json.startsWith("{") || json.startsWith("[")) {
      const menu = parseJsonMenu(json, actions);
      return { menu };
    }
    const key = value.startsWith("ref:") ? value.slice(4) : value;
    const definition = menus[key] ?? resolveMenu?.(target, key, event);
    if (definition === undefined) throw new TypeError(`Unknown menu config: ${key}`);
    const menu = typeof definition === "function"
      ? definition(target, event)
      : definition;
    return { menu };
  }

  function onContextMenu(event: Event): void {
    if (!(event instanceof browserWindow.MouseEvent)) return;
    const target = getTarget(event.target);
    if (!target || destroyed) return;
    event.preventDefault();
    const mode = (() => {
      try {
        return resolveOverlayMode(target, "data-jscm-menu-mode");
      } catch (error) {
        reportError(error, target);
        return null;
      }
    })();
    if (!mode) return;

    try {
      const config = resolveDefinition(target, event);
      const positions = resolveOverlayPositions(
        target,
        "data-jscm-menu-position",
        fallbackPositions
      );
      const menu = getMenuInstance(target, mode);
      const result = isPromise(config.menu)
        ? config.menu.then((resolved) => resolved)
        : config.menu;
      menu.open(event, result, undefined, {
        target,
        position: positions
      });
    } catch (error) {
      reportError(error, target);
    }
  }

  function clearLongPress(): void {
    if (longPressTimer !== undefined) clearTimeout(longPressTimer);
    longPressTimer = undefined;
    activePointer = undefined;
  }

  function onPointerDown(event: PointerEvent): void {
    if (event.pointerType !== "touch" || longPressMs === false || longPressMs === 0) return;
    const target = getTarget(event.target);
    if (!target) return;
    clearLongPress();
    activePointer = {
      id: event.pointerId,
      target,
      x: event.clientX,
      y: event.clientY
    };
    longPressTimer = setTimeout(() => {
      longPressTimer = undefined;
      if (!activePointer || destroyed) return;
      suppressTarget = activePointer.target;
      suppressTimer = setTimeout(() => {
        suppressTarget = undefined;
        suppressTimer = undefined;
      }, 1000);
      const longPress = new browserWindow.MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: activePointer.x,
        clientY: activePointer.y
      });
      activePointer.target.dispatchEvent(longPress);
    }, longPressMs);
  }

  function onPointerMove(event: PointerEvent): void {
    if (!activePointer || event.pointerId !== activePointer.id) return;
    if (
      Math.abs(event.clientX - activePointer.x) > 10 ||
      Math.abs(event.clientY - activePointer.y) > 10
    ) clearLongPress();
  }

  function onClick(event: MouseEvent): void {
    const target = getTarget(event.target);
    if (!target || target !== suppressTarget) return;
    suppressTarget = undefined;
    if (suppressTimer !== undefined) clearTimeout(suppressTimer);
    suppressTimer = undefined;
    event.preventDefault();
    event.stopPropagation();
  }

  root.addEventListener("contextmenu", onContextMenu);
  root.addEventListener("pointerdown", onPointerDown);
  root.addEventListener("pointermove", onPointerMove);
  root.addEventListener("pointerup", clearLongPress);
  root.addEventListener("pointercancel", clearLongPress);
  root.addEventListener("click", onClick);

  return {
    remove(target) {
      if (sharedTarget === target) {
        shared?.close();
        sharedTarget = undefined;
      }
      instances.get(target)?.destroy();
      instances.delete(target);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      root.removeEventListener("contextmenu", onContextMenu);
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerup", clearLongPress);
      root.removeEventListener("pointercancel", clearLongPress);
      root.removeEventListener("click", onClick);
      clearLongPress();
      if (suppressTimer !== undefined) clearTimeout(suppressTimer);
      suppressTimer = undefined;
      suppressTarget = undefined;
      shared?.destroy();
      shared = undefined;
      sharedTarget = undefined;
      for (const menu of instances.values()) menu.destroy();
      instances.clear();
    }
  };
}
