import {
  applyItemStyle,
  validateRadius
} from "../../core/appearance.ts";
import {
  createBadge,
  createRowAction,
  createRowVisual,
  rowIcons,
  rowIconPosition,
  writeLabel
} from "../../core/content-row.ts";
import {
  isRtlElement,
  mergeClassNames,
  positionRoot,
  positionSubMenu,
  resolveAction
} from "../../core/dom.ts";
import { registerOverlay } from "../../core/overlay-manager.ts";
import { normalizePositions } from "../../core/positioning.ts";
import { applyLayoutSpacing } from "../../layout.ts";
import type {
  AttachOptions,
  ColorScheme,
  ContextMenu,
  ContextMenuClassNames,
  ContextMenuOpenOptions,
  ContextMenuOptions,
  MenuItem,
  MenuItemsResult,
  MenuInlineAction,
  MenuSize,
  MenuSubMenuLoader,
  MenuTheme,
  TooltipPosition
} from "../../types.ts";

const SUBMENU_INTENT_MS = 300;
type EntryVisitor = (item: HTMLLIElement) => boolean | void;
const defaultMenuPositions: TooltipPosition[] = [
  "bottom-left",
  "top-left",
  "bottom-right",
  "top-right"
];

function isPromise<T>(value: T | Promise<T>): value is Promise<T> {
  return typeof (value as Promise<T> | null)?.then === "function";
}

function hasClass(element: Element, name: string): boolean {
  if (element.classList.contains(name)) return true;
  const className = element.className;
  return typeof className === "string" && className.split(/\s+/).includes(name);
}

function assertScrollLines(lines: number): void {
  if (!Number.isInteger(lines) || lines < 1) {
    throw new TypeError("Block lines must be an integer of at least 1");
  }
}

function sanitizeHref(value: string): string | null {
  const text = value.trim();
  if (!text || /^[\u0000-\u0020]*(javascript|vbscript|data):/i.test(text)) return null;
  return text;
}

function followHref(href: string, target?: string): void {
  const url = sanitizeHref(href);
  if (!url) return;
  const destination = target && target !== "_self" ? target : "_self";
  if (destination !== "_self") {
    window.open(url, destination, "noopener,noreferrer");
    return;
  }
  if (typeof window.location?.assign === "function") window.location.assign(url);
}

function throwCleanupErrors(errors: unknown[], message: string): void {
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new AggregateError(errors, message);
}

function normalizeItems(
  result: MenuItemsResult
): { items: MenuItem[]; data?: unknown } {
  if (Array.isArray(result)) return { items: result };
  return result;
}

class ContextMenuImpl implements ContextMenu {
  readonly element: HTMLElement;
  readonly #classes: ContextMenuClassNames;
  readonly #iconClass: string;
  readonly #showShortcuts: boolean;
  readonly #wrapLabels: boolean;
  readonly #closeOnMouseLeave: boolean;
  readonly #closeOnBlur: boolean;
  readonly #closeOnOutside: boolean;
  readonly #onOpenChange: ContextMenuOptions["onOpenChange"];
  readonly #positions: TooltipPosition[];
  #theme: MenuTheme;
  #size: MenuSize;
  #radius: string | undefined;
  #colorScheme: ColorScheme;
  #data: unknown = undefined;
  #menuConfig: unknown = undefined;
  #currentItems: MenuItem[] = [];
  #triggerTarget: HTMLElement | null = null;
  #returnFocus: HTMLElement | null = null;
  #statefulItems = new WeakMap<
    HTMLLIElement,
    Extract<MenuItem, { type: "checkbox" | "radio" }>
  >();
  #itemTargets = new WeakMap<HTMLLIElement, HTMLElement>();
  #itemActions = new WeakMap<HTMLLIElement, HTMLButtonElement[]>();
  #customCleanups: Array<() => void> = [];
  #typeahead = "";
  #typeaheadTimer: ReturnType<typeof setTimeout> | undefined;
  #documentClosers = new Set<{ type: string; handler: EventListener }>();
  #unregisterOverlay: (() => void) | undefined;
  #pointer: { x: number; y: number } | null = null;
  #velocity: { x: number; y: number; dx: number; dy: number; at: number } | null = null;
  #subTimers = new Map<HTMLLIElement, ReturnType<typeof setTimeout>>();
  #subLoaders = new WeakMap<HTMLUListElement, MenuSubMenuLoader>();
  #subGeneration = new WeakMap<HTMLUListElement, number>();
  #openGeneration = 0;

  constructor(options: ContextMenuOptions = {}) {
    this.#classes = mergeClassNames(options.classNames);
    this.#iconClass = options.iconClass ?? "";
    this.#showShortcuts = options.showShortcuts ?? false;
    this.#wrapLabels = options.wrapLabels ?? false;
    this.#closeOnMouseLeave = options.closeOnMouseLeave !== false;
    this.#closeOnBlur = options.closeOnBlur !== false;
    this.#closeOnOutside = options.closeOnOutside ?? false;
    this.#onOpenChange = options.onOpenChange;
    this.#positions = normalizePositions(options.position, defaultMenuPositions);
    this.#theme = options.theme ?? "default";
    this.#size = options.size ?? "normal";
    this.#colorScheme = options.colorScheme ?? "auto";
    this.element = document.createElement("ul");
    this.setRadius(options.radius);
    if (options.itemStyle) applyItemStyle(this.element, options.itemStyle);
    this.element.className = this.#classes.root;
    this.element.setAttribute("role", "menu");
    this.element.tabIndex = -1;
    this.element.addEventListener("keydown", (event) =>
      this.#onMenuKeyDown(event, this.element)
    );
    this.element.addEventListener("focusout", (event) => {
      if (
        this.#closeOnBlur &&
        this.isOpen() &&
        (!(event.relatedTarget instanceof HTMLElement) ||
          !this.element.contains(event.relatedTarget))
      ) {
        this.close();
      }
    });
    this.element.hidden = true;
    this.element.addEventListener("scroll", (event) => {
      const target = event.target;
      if (target instanceof HTMLElement) {
        target.style.setProperty("--jscm-scroll-top", `${target.scrollTop || 0}px`);
      }
    }, true);
    this.element.addEventListener("pointermove", (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      if (this.#pointer) {
        this.#velocity = {
          x: event.clientX,
          y: event.clientY,
          dx: event.clientX - this.#pointer.x,
          dy: event.clientY - this.#pointer.y,
          at: Date.now()
        };
      }
      this.#pointer = { x: event.clientX, y: event.clientY };
    }, true);
    this.#paint(this.element);
    const mount = options.mount ?? document.body;
    mount.appendChild(this.element);

    if (this.#closeOnMouseLeave) {
      this.element.addEventListener("pointerleave", (event: PointerEvent) => {
        if (event.pointerType === "mouse" || event.pointerType === "pen") {
          this.close();
        }
      });
    }
  }

  isOpen(): boolean {
    return this.element.classList.contains(this.#classes.active);
  }

  setTheme(theme: MenuTheme): void {
    this.#theme = theme;
    this.#paint(this.element);
    this.#paintSubs();
  }

  setSize(size: MenuSize): void {
    this.#size = size;
    this.#paint(this.element);
    this.#paintSubs();
    if (this.isOpen()) this.#limitScrollZones(this.element);
  }

  setRadius(radius?: string): void {
    validateRadius(radius);
    this.#radius = radius;
    for (const node of [this.element, ...this.element.querySelectorAll<HTMLElement>(`.${this.#classes.root}`)]) {
      if (radius === undefined) node.style.removeProperty("border-radius");
      else node.style.setProperty("border-radius", radius);
    }
  }

  setColorScheme(scheme: ColorScheme): void {
    this.#colorScheme = scheme;
    this.#paint(this.element);
    this.#paintSubs();
  }

  #paint(node: HTMLElement): void {
    node.classList.remove("small", "large");
    if (this.#size === "small" || this.#size === "large") node.classList.add(this.#size);
    node.dataset.jscmTheme = this.#theme;
    if (this.#radius !== undefined) node.style.setProperty("border-radius", this.#radius);
    if (this.#wrapLabels) node.dataset.jscmWrapLabels = "true";
    if (this.#colorScheme === "auto") delete node.dataset.jscmColorScheme;
    else node.dataset.jscmColorScheme = this.#colorScheme;
  }

  #paintSubs(): void {
    for (const sub of this.element.querySelectorAll(`.${this.#classes.root}`)) {
      if (sub instanceof HTMLElement && sub !== this.element) this.#paint(sub);
    }
  }

  open(
    event: MouseEvent,
    result: MenuItemsResult | Promise<MenuItemsResult>,
    data?: unknown,
    options?: ContextMenuOpenOptions
  ): void {
    const menuResult = Array.isArray(result)
      ? data === undefined ? result : { items: result, data }
      : result;
    this.#requestOpen(event, menuResult, true, undefined, 0, options);
  }

  #open(
    event: MouseEvent,
    items: MenuItem[],
    data: unknown,
    preventDefault: boolean,
    anchor?: HTMLElement,
    offset?: number,
    options?: ContextMenuOpenOptions
  ): void {
    if (preventDefault) event.preventDefault();
    event.stopPropagation();
    const wasOpen = this.isOpen();
    if (!wasOpen) {
      this.#returnFocus =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    }
    this.#data = data;
    this.#currentItems = items;
    this.#menuConfig = options?.menu ?? items;
    this.#triggerTarget = options?.target ?? this.#eventTarget(event);
    this.#render(items);
    this.element.hidden = false;
    this.element.classList.add(this.#classes.active);
    positionRoot(
      this.element,
      event,
      anchor,
      offset,
      options?.position ?? this.#positions
    );
    this.#limitScrollZones(this.element);
    this.#focusFirst(this.element);
    this.#unregisterOverlay?.();
    const outside = this.#closeOnOutside
      ? [this.element, ...(this.#triggerTarget ? [this.#triggerTarget] : [])]
      : undefined;
    this.#unregisterOverlay = registerOverlay(
      this.element.ownerDocument,
      () => this.close(),
      outside
        ? { outside, dismissOutside: () => this.#close(false) }
        : undefined
    );
    if (!wasOpen) this.#onOpenChange?.(true);
  }

  close(): void {
    this.#close(true);
  }

  #close(restoreFocus: boolean): void {
    const wasOpen = this.isOpen();
    this.#openGeneration += 1;
    this.#unregisterOverlay?.();
    this.#unregisterOverlay = undefined;
    this.#clearSubTimers();
    const activeElement = document.activeElement;
    const shouldRestoreFocus =
      activeElement instanceof HTMLElement &&
      this.element.contains(activeElement);
    const cleanupErrors = this.#disposeCustomItems();
    this.element.classList.remove(this.#classes.active);
    this.element.hidden = true;
    this.element.innerHTML = "";
    this.#data = undefined;
    this.#menuConfig = undefined;
    this.#currentItems = [];
    this.#triggerTarget = null;
    this.#typeahead = "";
    if (this.#typeaheadTimer !== undefined) clearTimeout(this.#typeaheadTimer);
    this.#typeaheadTimer = undefined;
    if (restoreFocus && shouldRestoreFocus) this.#returnFocus?.focus();
    this.#returnFocus = null;
    if (wasOpen && this.#onOpenChange) {
      try {
        this.#onOpenChange(false);
      } catch (error) {
        cleanupErrors.push(error);
      }
    }
    throwCleanupErrors(cleanupErrors, "Failed to clean up custom menu content");
  }

  destroy(): void {
    this.#clearDocumentClosers();
    try {
      this.close();
    } finally {
      this.element.remove();
    }
  }

  attach(
    target: HTMLElement,
    getItems: (event: MouseEvent) => MenuItemsResult | Promise<MenuItemsResult>,
    options: AttachOptions = {}
  ): () => void {
    const openEvents = options.openEvents ?? ["contextmenu"];
    const closeEvents = options.closeEvents ?? ["click"];
    const preventDefault = options.preventDefault !== false;
    const anchor = options.position === "anchor" ? target : undefined;
    const offset = options.offset ?? 0;
    if (!Number.isFinite(offset) || offset < 0) {
      throw new TypeError("Menu offset must be a non-negative finite number");
    }
    const longPressMs = options.longPressMs === false ? 0 : options.longPressMs ?? 500;
    let longPressTimer: ReturnType<typeof setTimeout> | undefined;
    let suppressClickTimer: ReturnType<typeof setTimeout> | undefined;
    let suppressNextClick = false;
    let longPressPointer: { id: number; x: number; y: number } | null = null;

    const onOpen = (event: Event) => {
      if (!(event instanceof MouseEvent)) return;
      clearLongPress();
      this.#requestOpen(
        event,
        getItems(event),
        preventDefault,
        anchor,
        offset,
        { target }
      );
    };

    for (const type of openEvents) {
      target.addEventListener(type, onOpen);
    }

    const clearLongPress = (event?: PointerEvent) => {
      if (
        event &&
        longPressPointer &&
        event.pointerId !== longPressPointer.id
      ) {
        return;
      }
      if (longPressTimer !== undefined) clearTimeout(longPressTimer);
      longPressTimer = undefined;
      longPressPointer = null;
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || longPressMs <= 0) return;
      clearLongPress();
      longPressPointer = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY
      };
      longPressTimer = setTimeout(() => {
        longPressTimer = undefined;
        suppressNextClick = true;
        suppressClickTimer = setTimeout(() => {
          suppressNextClick = false;
          suppressClickTimer = undefined;
        }, 1000);
        this.#requestOpen(
          event,
          getItems(event),
          preventDefault,
          anchor,
          offset,
          { target }
        );
      }, longPressMs);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!longPressPointer || event.pointerId !== longPressPointer.id) return;
      if (
        Math.abs(event.clientX - longPressPointer.x) > 10 ||
        Math.abs(event.clientY - longPressPointer.y) > 10
      ) {
        clearLongPress(event);
      }
    };
    const onClickAfterLongPress = (event: MouseEvent) => {
      if (!suppressNextClick) return;
      suppressNextClick = false;
      if (suppressClickTimer !== undefined) clearTimeout(suppressClickTimer);
      suppressClickTimer = undefined;
      event.preventDefault();
      event.stopPropagation();
    };
    if (longPressMs > 0) {
      target.addEventListener("pointerdown", onPointerDown);
      target.addEventListener("pointerup", clearLongPress);
      target.addEventListener("pointercancel", clearLongPress);
      target.addEventListener("pointermove", onPointerMove);
      target.addEventListener("click", onClickAfterLongPress);
    }

    const onClose = () => this.close();
    const closers: Array<{ type: string; handler: EventListener }> = [];
    for (const type of closeEvents) {
      document.addEventListener(type, onClose);
      const closer = { type, handler: onClose };
      closers.push(closer);
      this.#documentClosers.add(closer);
    }

    return () => {
      for (const type of openEvents) {
        target.removeEventListener(type, onOpen);
      }
      clearLongPress();
      if (suppressClickTimer !== undefined) clearTimeout(suppressClickTimer);
      suppressClickTimer = undefined;
      if (longPressMs > 0) {
        target.removeEventListener("pointerdown", onPointerDown);
        target.removeEventListener("pointerup", clearLongPress);
        target.removeEventListener("pointercancel", clearLongPress);
        target.removeEventListener("pointermove", onPointerMove);
        target.removeEventListener("click", onClickAfterLongPress);
      }
      for (const closer of closers) {
        document.removeEventListener(closer.type, closer.handler);
        this.#documentClosers.delete(closer);
      }
    };
  }

  #clearDocumentClosers(): void {
    for (const { type, handler } of this.#documentClosers) {
      document.removeEventListener(type, handler);
    }
    this.#documentClosers.clear();
  }

  #render(items: MenuItem[]): void {
    const nextCleanups: Array<() => void> = [];
    let nodes: HTMLLIElement[];
    try {
      nodes = items.map((item) => this.#createItem(item, nextCleanups));
    } catch (error) {
      const cleanupErrors = this.#disposeCustomItems(nextCleanups);
      if (cleanupErrors.length > 0) {
        throw new AggregateError(
          [error, ...cleanupErrors],
          "Failed to render context menu and clean up custom content"
        );
      }
      throw error;
    }
    const cleanupErrors = this.#disposeCustomItems();
    if (cleanupErrors.length > 0) {
      const nextErrors = this.#disposeCustomItems(nextCleanups);
      throwCleanupErrors(
        [...cleanupErrors, ...nextErrors],
        "Failed to clean up custom menu content"
      );
    }
    this.#customCleanups = nextCleanups;
    this.element.innerHTML = "";
    for (const node of nodes) this.element.appendChild(node);
    this.element.style.setProperty("--jscm-scroll-top", `${this.element.scrollTop || 0}px`);
  }

  #disposeCustomItems(cleanups = this.#customCleanups): unknown[] {
    const errors: unknown[] = [];
    for (const cleanup of cleanups.splice(0).reverse()) {
      try {
        cleanup();
      } catch (error) {
        errors.push(error);
      }
    }
    return errors;
  }

  #createItem(
    item: MenuItem,
    cleanups: Array<() => void> = this.#customCleanups
  ): HTMLLIElement {
    const li = document.createElement("li");
    if (item.type === "block") {
      this.#createBlock(li, item, cleanups);
      return li;
    }
    if (item.type === "custom") {
      this.#createCustom(li, item, cleanups);
      return li;
    }
    if (item.type === "heading") {
      li.className = this.#classes.heading ?? "jscm-heading";
      li.setAttribute("role", "presentation");
      li.textContent = item.label;
      return li;
    }
    if (item.type === "separator") {
      li.className = this.#classes.separator;
      li.setAttribute("role", "separator");
      li.setAttribute("aria-orientation", "horizontal");
      return li;
    }
    this.#createCommandItem(li, item, cleanups);
    return li;
  }

  #createCommandItem(
    li: HTMLLIElement,
    item: Extract<MenuItem, { type?: undefined | "checkbox" | "radio" }>,
    cleanups: Array<() => void>
  ): void {
    const role = this.#initializeCommand(li, item);
    const prefix = this.#createPrefix(li, item);
    const label = document.createElement("label");
    label.className = this.#classes.label;
    writeLabel(label, item.label, item.detail);
    const icons = rowIcons(item);
    const actions = icons.filter((icon): icon is MenuInlineAction => icon.name !== undefined);
    this.#configureItemLabel(li, label, item, role, actions.length);
    const visuals = icons.map((icon) => ({
      position: rowIconPosition(icon),
      button: icon.name === undefined ? null : this.#createInlineAction(icon, item, li, label),
      icon
    }));
    const left = visuals.filter((visual) => visual.position === "left");
    const right = visuals.filter((visual) => visual.position === "right");
    this.#itemActions.set(li, [...left, ...right].flatMap(({ button }) => button ? [button] : []));
    if (left.length) li.classList.add("jscm-has-left-actions");
    if (right.length) li.classList.add("jscm-has-right-actions");
    const element = (visual: typeof visuals[number]) => visual.button ??
      createRowVisual(document, visual.icon, this.#classes.icon, this.#iconClass || undefined);
    for (const visual of left) li.appendChild(element(visual));
    for (const element of prefix) li.appendChild(element);
    const badge = item.badge ? createBadge(item.badge) : null;
    const shortcut = this.#createShortcut(item);

    const subMenuSource = item.type === undefined ? item.subMenu : undefined;
    const subMenuLoader = typeof subMenuSource === "function" ? subMenuSource : null;
    const subMenuItems = Array.isArray(subMenuSource) ? subMenuSource : null;
    if (subMenuLoader || (subMenuItems && subMenuItems.length > 0)) {
      this.#createSubmenu(li, item, label, badge, shortcut, right.map(element),
        subMenuLoader, subMenuItems, cleanups, actions.length > 0);
      return;
    }

    this.#bindItemAction(li, item, label);
    li.appendChild(label);
    if (badge) li.appendChild(badge);
    if (shortcut) li.appendChild(shortcut);
    for (const visual of right) li.appendChild(element(visual));
    li.addEventListener("keydown", (event) => this.#onItemKeyDown(event, li));
  }

  #initializeCommand(
    li: HTMLLIElement,
    item: Extract<MenuItem, { type?: undefined | "checkbox" | "radio" }>
  ): string {
    li.className = `${this.#classes.item} jscm-row`;
    applyLayoutSpacing(li, item);
    li.tabIndex = -1;
    const role =
      item.type === "checkbox"
        ? "menuitemcheckbox"
        : item.type === "radio"
          ? "menuitemradio"
          : "menuitem";
    li.setAttribute("role", role);

    if (item.disabled) {
      li.classList.add(this.#classes.disabled);
      li.setAttribute("aria-disabled", "true");
    }
    if (item.danger) li.classList.add("jscm-is-danger");
    return role;
  }

  #createShortcut(
    item: Extract<MenuItem, { type?: undefined | "checkbox" | "radio" }>
  ): HTMLSpanElement | null {
    const shortcut =
      this.#showShortcuts && item.shortcut
        ? document.createElement("span")
        : null;
    if (shortcut) {
      shortcut.className = "jscm-shortcut";
      shortcut.textContent = item.shortcut ?? "";
      shortcut.title = item.shortcut ?? "";
    }
    return shortcut;
  }

  #configureItemLabel(
    li: HTMLLIElement,
    label: HTMLLabelElement,
    item: Extract<MenuItem, { type?: undefined | "checkbox" | "radio" }>,
    role: string,
    actionCount: number
  ): void {
    if (actionCount === 0) return;
    li.classList.add("jscm-has-inline-actions");
    li.setAttribute("role", "group");
    li.tabIndex = -1;
    label.setAttribute("role", role);
    label.tabIndex = -1;
    if (item.disabled) label.setAttribute("aria-disabled", "true");
    if (item.type === "checkbox" || item.type === "radio") {
      label.setAttribute("aria-checked", String(item.checked));
    }
    this.#itemTargets.set(li, label);
  }

  #createBlock(
    li: HTMLLIElement,
    item: Extract<MenuItem, { type: "block" }>,
    cleanups: Array<() => void>
  ): void {
    if (item.lines !== undefined) assertScrollLines(item.lines);
    li.className = "jscm-block";
    li.dataset.jscmBlock = "true";
    li.setAttribute("role", "group");
    const viewport = document.createElement("ul");
    viewport.className = "jscm-block-items";
    viewport.setAttribute("role", "presentation");
    if (item.lines !== undefined) {
      viewport.dataset.jscmScrollLines = String(item.lines);
      viewport.style.setProperty("--jscm-scroll-lines", String(item.lines));
    }
    for (const child of item.items ?? []) {
      viewport.appendChild(this.#createItem(child, cleanups));
    }
    li.appendChild(viewport);
  }

  #createCustom(
    li: HTMLLIElement,
    item: Extract<MenuItem, { type: "custom" }>,
    cleanups: Array<() => void>
  ): void {
    li.className = this.#classes.custom ?? "jscm-custom";
    li.dataset.jscmCustom = "true";
    li.setAttribute("role", "presentation");
    li.addEventListener("click", (event) => event.stopPropagation());
    const cleanup = item.render(li, this.#data);
    if (cleanup !== undefined) {
      if (typeof cleanup !== "function") {
        throw new TypeError("Custom menu item render must return a cleanup function or undefined");
      }
      cleanups.push(cleanup);
    }
  }

  #createPrefix(
    li: HTMLLIElement,
    item: Extract<MenuItem, { type?: undefined | "checkbox" | "radio" }>
  ): HTMLElement[] {
    const prefix: HTMLElement[] = [];
    if (item.type === "checkbox" || item.type === "radio") {
      this.#statefulItems.set(li, item);
      li.setAttribute("aria-checked", String(item.checked));
      if (item.type === "radio") li.dataset.jscmRadioGroup = item.radioGroup;
      const checkmark = document.createElement("span");
      checkmark.className = "jscm-checkmark";
      checkmark.setAttribute("aria-hidden", "true");
      checkmark.textContent = item.checked
        ? item.type === "checkbox"
          ? "✓"
          : "●"
        : "";
      prefix.push(checkmark);
    }

    const icon = item.icon ? createRowVisual(
      document, { icon: item.icon }, this.#classes.icon, this.#iconClass || undefined
    ) : null;
    if (icon) prefix.push(icon);

    return prefix;
  }

  #createInlineAction(
    inlineAction: NonNullable<Extract<MenuItem, { type?: undefined }>["inlineActions"]>[number],
    item: Extract<MenuItem, { type?: undefined | "checkbox" | "radio" }>,
    li: HTMLLIElement,
    label: HTMLLabelElement
  ): HTMLButtonElement {
      const button = createRowAction(
        document, inlineAction, this.#classes.icon, this.#iconClass || undefined
      );
      button.setAttribute("role", "menuitem");
      button.tabIndex = -1;
      button.disabled = Boolean(item.disabled || inlineAction.disabled);
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        if (button.disabled) return;
        const data = this.#data;
        this.element.dispatchEvent(new CustomEvent("contextmenu:action", {
          bubbles: true,
          detail: { name: inlineAction.name, item, data }
        }));
        inlineAction.action?.(data);
        if (inlineAction.closeOnActivate) this.close();
      });
      button.addEventListener("keydown", (event) =>
        this.#onInlineActionKeyDown(event, li, label, button)
      );
      return button;
  }

  #onInlineActionKeyDown(
    event: KeyboardEvent, li: HTMLLIElement, label: HTMLLabelElement,
    button: HTMLButtonElement
  ): void {
    if (event.key === "Enter" || event.key === " ") {
      event.stopPropagation();
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      event.stopPropagation();
      const enabled = (this.#itemActions.get(li) ?? []).filter((candidate) => !candidate.disabled);
      const index = enabled.indexOf(button);
      const next = enabled[index + (event.key === "ArrowRight" ? 1 : -1)];
      (next ?? label).focus();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp" ||
        event.key === "Home" || event.key === "End" ||
        event.key === "Tab") {
      this.#onItemKeyDown(event, li, true);
    }
  }

  #createSubmenu(
    li: HTMLLIElement,
    item: Extract<MenuItem, { type?: undefined | "checkbox" | "radio" }>,
    label: HTMLLabelElement,
    badge: HTMLElement | null,
    shortcut: HTMLSpanElement | null,
    rightButtons: HTMLElement[],
    subMenuLoader: MenuSubMenuLoader | null,
    subMenuItems: MenuItem[] | null,
    cleanups: Array<() => void>,
    hasInlineActions: boolean
  ): void {
      li.classList.add(this.#classes.hasSub);
      li.setAttribute("aria-haspopup", "menu");
      li.setAttribute("aria-expanded", "false");
      if (hasInlineActions) {
        label.setAttribute("aria-haspopup", "menu");
        label.setAttribute("aria-expanded", "false");
      }

      const indicator = createRowVisual(
        document, { icon: { class: "jscm-caret", text: "›" } }, this.#classes.icon
      );
      indicator.className += ` ${this.#classes.subIndicator}`;

      const sub = document.createElement("ul");
      sub.className = `${this.#classes.sub} ${this.#classes.root}`;
      sub.setAttribute("role", "menu");
      sub.tabIndex = -1;
      sub.addEventListener("keydown", (event) =>
        this.#onMenuKeyDown(event, sub)
      );
      this.#paint(sub);
      if (subMenuLoader) this.#subLoaders.set(sub, subMenuLoader);
      for (const child of subMenuItems ?? []) {
        sub.appendChild(this.#createItem(child, cleanups));
      }

      li.appendChild(label);
      if (badge) li.appendChild(badge);
      if (shortcut) li.appendChild(shortcut);
      li.appendChild(indicator);
      for (const button of rightButtons) li.appendChild(button);
      li.appendChild(sub);

      li.addEventListener("pointerenter", (event: PointerEvent) => {
        if (
          item.disabled ||
          (event.pointerType !== "mouse" && event.pointerType !== "pen")
        ) return;
        this.#clearSubTimer(li);
        const openSub = this.#openSiblingSubmenu(li);
        if (openSub && this.#aimingAt(openSub)) {
          this.#scheduleSub(li, () => this.#openSub(li, sub));
          return;
        }
        this.#openSub(li, sub);
      });
      li.addEventListener("pointerleave", (event: PointerEvent) => {
        if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
        const related = event.relatedTarget;
        if (related instanceof Node && li.contains(related)) return;
        if (li.classList.contains(this.#classes.active) && this.#aimingAt(sub)) {
          this.#scheduleSub(li, () => this.#closeSub(li));
          return;
        }
        this.#closeSub(li);
      });
      sub.addEventListener("pointerenter", () => {
        this.#clearSubTimer(li);
        const siblings = li.parentElement?.children;
        if (!siblings) return;
        for (const sibling of siblings) {
          if (sibling instanceof HTMLLIElement) this.#clearSubTimer(sibling);
        }
      });
      li.addEventListener("click", (event) => {
        event.stopPropagation();
        if (item.disabled) return;
        if (li.classList.contains(this.#classes.active)) {
          this.#closeSub(li);
        } else {
          this.#openSub(li, sub);
        }
      });
      li.addEventListener("keydown", (event) => this.#onItemKeyDown(event, li));
  }

  #bindItemAction(
    li: HTMLLIElement,
    item: Extract<MenuItem, { type?: undefined | "checkbox" | "radio" }>,
    label: HTMLLabelElement
  ): void {
    const action = resolveAction(item);
    const href = item.type === undefined ? item.href : undefined;
    const hrefTarget = item.type === undefined ? item.target : undefined;
    if (item.type === undefined && item.input && action) {
      const input = document.createElement("input");
      input.type = "file";
      input.className = "jscm-file-input";
      input.addEventListener("change", () => {
        const file = input.files?.[0];
        if (!file) return;
        action(this.#data, file);
        this.close();
      });
      label.appendChild(input);
      li.addEventListener("click", (event) => {
        event.stopPropagation();
        input.click();
      });
    } else if (item.type === "checkbox" || item.type === "radio") {
      li.addEventListener("click", (event) => {
        event.stopPropagation();
        if (item.disabled) return;
        const nextChecked =
          item.type === "checkbox"
            ? li.getAttribute("aria-checked") !== "true"
            : true;
        this.#updateChecked(li, item, nextChecked);
        if (action) action(this.#data, undefined, nextChecked);
        else this.#dispatchMenuSelect(item, nextChecked);
      });
    } else {
      li.addEventListener("click", (event) => {
        event.stopPropagation();
        if (item.disabled) return;
        if (action) action(this.#data);
        else this.#dispatchMenuSelect(item);
        if (href) followHref(href, hrefTarget);
        this.close();
      });
    }

  }

  #updateChecked(
    itemElement: HTMLLIElement,
    item: Extract<MenuItem, { type: "checkbox" | "radio" }>,
    checked: boolean
  ): void {
    item.checked = checked;
    itemElement.setAttribute("aria-checked", String(checked));
    this.#itemTargets.get(itemElement)?.setAttribute("aria-checked", String(checked));
    const mark = itemElement.querySelector(".jscm-checkmark");
    if (mark) mark.textContent = checked ? (item.type === "checkbox" ? "✓" : "●") : "";

    if (item.type !== "radio" || !item.radioGroup) return;
    const menu = this.#ownerMenu(itemElement);
    if (!menu) return;
    this.#forEachEntry(menu, (sibling) => {
      if (sibling === itemElement || sibling.dataset.jscmRadioGroup !== item.radioGroup) return;
      const siblingItem = this.#statefulItems.get(sibling);
      if (siblingItem) siblingItem.checked = false;
      sibling.setAttribute("aria-checked", "false");
      this.#itemTargets.get(sibling)?.setAttribute("aria-checked", "false");
      const siblingMark = sibling.querySelector(".jscm-checkmark");
      if (siblingMark) siblingMark.textContent = "";
    });
  }

  #eventTarget(event: MouseEvent): HTMLElement | null {
    const view = this.element.ownerDocument?.defaultView;
    const target = event.target;
    if (view?.Element && target instanceof view.Element) {
      return target instanceof view.HTMLElement ? target : target.parentElement;
    }
    return target instanceof HTMLElement ? target : null;
  }

  #dispatchMenuSelect(item: MenuItem, checked?: boolean): void {
    const target = this.#triggerTarget ?? this.element;
    const view = target.ownerDocument?.defaultView;
    const EventConstructor = view?.CustomEvent ?? CustomEvent;
    target.dispatchEvent(new EventConstructor("jscm:menu-select", {
      bubbles: true,
      detail: {
        menu: this.#menuConfig ?? this.#currentItems,
        item,
        data: this.#data,
        target,
        ...(checked === undefined ? {} : { checked })
      }
    }));
  }

  #ownerMenu(node: HTMLElement): HTMLElement | null {
    let current = node.parentElement;
    while (current) {
      if (hasClass(current, this.#classes.root)) return current;
      current = current.parentElement;
    }
    return null;
  }

  #forEachEntry(menu: HTMLElement, visit: EntryVisitor): void {
    this.#walkEntries(menu, visit);
  }

  #walkEntries(parent: Element, visit: EntryVisitor): boolean {
    for (const child of parent.children) {
      if (!(child instanceof HTMLLIElement)) continue;
      if (child.dataset.jscmBlock === "true") {
        const viewport = child.children[0];
        if (viewport instanceof HTMLElement && this.#walkEntries(viewport, visit)) return true;
        continue;
      }
      if (visit(child)) return true;
    }
    return false;
  }

  #isNavigable(item: HTMLLIElement): boolean {
    return (
      (item.getAttribute("role")?.startsWith("menuitem") === true ||
        this.#itemTargets.has(item)) &&
      item.getAttribute("aria-disabled") !== "true"
    );
  }

  #menuItems(menu: HTMLElement): HTMLLIElement[] {
    const items: HTMLLIElement[] = [];
    this.#forEachEntry(menu, (child) => {
      if (this.#isNavigable(child)) items.push(child);
    });
    return items;
  }

  #focusFirst(menu: HTMLElement): void {
    const customControl =
      'input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';
    let focused = false;
    this.#forEachEntry(menu, (child) => {
      if (child.dataset.jscmCustom === "true") {
        const control = child.querySelector<HTMLElement>(customControl);
        if (!control) return;
        control.focus();
        focused = true;
        return true;
      }
      if (!this.#isNavigable(child)) return;
      this.#focusItem(child);
      focused = true;
      return true;
    });
    if (!focused) menu.focus();
  }

  #limitScrollZones(root: HTMLElement): void {
    const visit = (node: Element) => {
      if (node instanceof HTMLElement && node.dataset.jscmScrollLines) this.#capScrollZone(node);
      for (const child of node.children) {
        if (child instanceof HTMLElement) visit(child);
      }
    };
    visit(root);
  }

  #capScrollZone(viewport: HTMLElement): void {
    const lines = Number(viewport.dataset.jscmScrollLines);
    if (!Number.isInteger(lines) || lines < 1) return;
    let row: HTMLElement | null = null;
    for (const child of viewport.children) {
      if (child instanceof HTMLElement && hasClass(child, this.#classes.item)) {
        row = child;
        break;
      }
    }
    if (!row) {
      const first = viewport.children[0];
      row = first instanceof HTMLElement ? first : null;
    }
    if (!row) return;
    const height = row.getBoundingClientRect().height;
    if (!(height > 0)) return;
    viewport.style.setProperty("max-height", `${height * lines}px`);
  }

  #revealItem(item: HTMLLIElement): void {
    const itemRect = item.getBoundingClientRect();
    if (itemRect.height <= 0) return;
    let viewport = item.parentElement;
    while (viewport instanceof HTMLElement) {
      const viewRect = viewport.getBoundingClientRect();
      if (viewRect.height > 0) {
        if (itemRect.top < viewRect.top) {
          viewport.scrollTop -= viewRect.top - itemRect.top;
        } else if (itemRect.bottom > viewRect.bottom) {
          viewport.scrollTop += itemRect.bottom - viewRect.bottom;
        }
      }
      if (hasClass(viewport, this.#classes.root)) return;
      viewport = viewport.parentElement;
    }
  }

  #onMenuKeyDown(event: KeyboardEvent, menu: HTMLElement): void {
    if (event.target !== menu) return;
    if (event.key === "Tab") {
      this.close();
    } else if (
      event.key === (isRtlElement(menu) ? "ArrowRight" : "ArrowLeft") &&
      menu !== this.element &&
      menu.parentElement instanceof HTMLLIElement
    ) {
      event.preventDefault();
      this.#closeSub(menu.parentElement);
      this.#focusItem(menu.parentElement);
    }
  }

  #focusItem(item: HTMLLIElement): void {
    (this.#itemTargets.get(item) ?? item).focus();
    this.#revealItem(item);
  }

  #handleTypeahead(event: KeyboardEvent, items: HTMLLIElement[], index: number): void {
    const character = event.key.toLocaleLowerCase();
    this.#typeahead =
      this.#typeahead === character ? character : this.#typeahead + character;
    event.preventDefault();
    if (this.#typeaheadTimer !== undefined) clearTimeout(this.#typeaheadTimer);
    this.#typeaheadTimer = setTimeout(() => {
      this.#typeahead = "";
      this.#typeaheadTimer = undefined;
    }, 700);
    for (let offset = 1; offset <= items.length; offset += 1) {
      const candidate = items[(index + offset) % items.length];
      const label = (
        candidate?.querySelector(".jscm-label-text") ??
        candidate?.querySelector(`.${this.#classes.label}`)
      )?.textContent?.trim().toLocaleLowerCase();
      if (label?.startsWith(this.#typeahead)) {
        if (candidate) this.#focusItem(candidate);
        break;
      }
    }
  }

  #onHorizontalKey(event: KeyboardEvent, item: HTMLLIElement, menu: HTMLElement): void {
    const forward = isRtlElement(menu) ? "ArrowLeft" : "ArrowRight";
    if (event.key === forward) {
      const action = this.#itemActions.get(item)?.find((button) => !button.disabled);
      if (action) {
        event.preventDefault();
        action.focus();
        return;
      }
      const subMenu = item.querySelector(`:scope > .${this.#classes.sub}`);
      if (subMenu instanceof HTMLUListElement) {
        event.preventDefault();
        this.#openSub(item, subMenu);
        this.#focusFirst(subMenu);
      }
      return;
    }
    if (menu !== this.element && menu.parentElement instanceof HTMLLIElement) {
      event.preventDefault();
      const owner = menu.parentElement;
      this.#closeSub(owner);
      this.#focusItem(owner);
    }
  }

  #onItemKeyDown(event: KeyboardEvent, item: HTMLLIElement, fromAction = false): void {
    if (!fromAction && event.target !== (this.#itemTargets.get(item) ?? item)) return;
    if (fromAction) event.stopPropagation();
    const menu = this.#ownerMenu(item);
    if (!menu) return;
    const items = this.#menuItems(menu);
    const index = items.indexOf(item);
    let nextIndex: number | undefined;

    if (
      event.key.length === 1 &&
      event.key !== " " &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      this.#handleTypeahead(event, items, index);
      return;
    }

    switch (event.key) {
      case "ArrowDown":
        nextIndex = (index + 1) % items.length;
        break;
      case "ArrowUp":
        nextIndex = (index - 1 + items.length) % items.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = items.length - 1;
        break;
      case "ArrowRight":
      case "ArrowLeft": {
        this.#onHorizontalKey(event, item, menu);
        return;
      }
      case "Tab":
        this.close();
        return;
      case "Enter":
      case " ":
        event.preventDefault();
        {
          const subMenu = item.querySelector(
            `:scope > .${this.#classes.sub}`
          );
          if (subMenu instanceof HTMLUListElement) {
            this.#openSub(item, subMenu);
            this.#focusFirst(subMenu);
          } else {
            item.click();
          }
        }
        return;
      default:
        return;
    }
    event.preventDefault();
    const next = nextIndex === undefined ? undefined : items[nextIndex];
    if (next) this.#focusItem(next);
  }

  #requestOpen(
    event: MouseEvent,
    result: MenuItemsResult | Promise<MenuItemsResult>,
    preventDefault: boolean,
    anchor?: HTMLElement,
    offset?: number,
    options?: ContextMenuOpenOptions
  ): void {
    const generation = ++this.#openGeneration;
    const apply = (value: MenuItemsResult) => {
      if (generation !== this.#openGeneration) return;
      const packed = normalizeItems(value);
      this.#open(event, packed.items, packed.data, preventDefault, anchor, offset, {
        ...options,
        menu: options?.menu ?? value
      });
    };
    if (isPromise(result)) {
      if (preventDefault) event.preventDefault();
      event.stopPropagation();
      void Promise.resolve(result)
        .then(apply)
        .catch((error: unknown) => {
          if (generation !== this.#openGeneration) return;
          this.element.dispatchEvent(new CustomEvent("contextmenu:error", {
            bubbles: true,
            detail: { error }
          }));
        });
      return;
    }
    apply(result);
  }

  #clearSubTimer(item: HTMLLIElement): void {
    const timer = this.#subTimers.get(item);
    if (timer === undefined) return;
    clearTimeout(timer);
    this.#subTimers.delete(item);
  }

  #clearSubTimers(): void {
    for (const timer of this.#subTimers.values()) clearTimeout(timer);
    this.#subTimers.clear();
  }

  #scheduleSub(item: HTMLLIElement, run: () => void): void {
    this.#clearSubTimer(item);
    const timer = setTimeout(() => {
      this.#subTimers.delete(item);
      run();
    }, SUBMENU_INTENT_MS);
    this.#subTimers.set(item, timer);
  }

  #aimingAt(sub: HTMLElement): boolean {
    const velocity = this.#velocity;
    if (!velocity || Date.now() - velocity.at > 180) return false;
    const rect = sub.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const rtl = isRtlElement(sub);
    if (rtl ? velocity.dx >= -0.5 : velocity.dx <= 0.5) return false;
    const edge = rtl ? rect.right : rect.left;
    const yAtEdge = velocity.y + (velocity.dy / velocity.dx) * (edge - velocity.x);
    const slack = 12;
    return yAtEdge >= rect.top - slack && yAtEdge <= rect.bottom + slack;
  }

  #openSiblingSubmenu(item: HTMLLIElement): HTMLElement | null {
    const menu = this.#ownerMenu(item);
    if (!menu) return null;
    let found: HTMLElement | null = null;
    this.#forEachEntry(menu, (sibling) => {
      if (found || sibling === item || !sibling.classList.contains(this.#classes.active)) return;
      const sub = sibling.querySelector(`:scope > .${this.#classes.sub}`);
      if (sub instanceof HTMLElement) found = sub;
    });
    return found;
  }

  #statusItem(text: string): HTMLLIElement {
    const li = document.createElement("li");
    li.className = `${this.#classes.item} ${this.#classes.disabled}`;
    li.setAttribute("role", "menuitem");
    li.setAttribute("aria-disabled", "true");
    const label = document.createElement("label");
    label.className = this.#classes.label;
    label.textContent = text;
    li.appendChild(label);
    return li;
  }

  #loadSubmenu(
    menuItem: HTMLLIElement,
    subMenu: HTMLUListElement,
    loader: MenuSubMenuLoader
  ): void {
    if (subMenu.dataset.jscmLoaded === "true" || subMenu.dataset.jscmLoading === "true") return;
    subMenu.dataset.jscmLoading = "true";
    subMenu.setAttribute("aria-busy", "true");
    subMenu.replaceChildren(this.#statusItem("Loading…"));
    const generation = (this.#subGeneration.get(subMenu) ?? 0) + 1;
    this.#subGeneration.set(subMenu, generation);
    void Promise.resolve()
      .then(() => loader(this.#data))
      .then((items) => {
        if (this.#subGeneration.get(subMenu) !== generation) return;
        if (!menuItem.classList.contains(this.#classes.active)) return;
        subMenu.replaceChildren(...items.map((child) => this.#createItem(child)));
        delete subMenu.dataset.jscmLoading;
        subMenu.dataset.jscmLoaded = "true";
        subMenu.setAttribute("aria-busy", "false");
        positionSubMenu(subMenu);
        this.#limitScrollZones(subMenu);
      })
      .catch(() => {
        if (this.#subGeneration.get(subMenu) !== generation) return;
        subMenu.replaceChildren(this.#statusItem("Unable to load"));
        delete subMenu.dataset.jscmLoading;
        subMenu.setAttribute("aria-busy", "false");
      });
  }

  #closeSub(menuItem: HTMLLIElement): void {
    menuItem.classList.remove(this.#classes.active);
    menuItem.setAttribute("aria-expanded", "false");
    const target = this.#itemTargets.get(menuItem);
    if (target?.getAttribute("aria-haspopup") === "menu") target.setAttribute("aria-expanded", "false");
  }

  #openSub(menuItem: HTMLLIElement, subMenu: HTMLUListElement): void {
    const menu = this.#ownerMenu(menuItem);
    if (menu) {
      this.#forEachEntry(menu, (sibling) => {
        if (sibling === menuItem) return;
        this.#clearSubTimer(sibling);
        this.#closeSub(sibling);
      });
    }
    this.#clearSubTimer(menuItem);
    menuItem.classList.add(this.#classes.active);
    menuItem.setAttribute("aria-expanded", "true");
    this.#itemTargets.get(menuItem)?.setAttribute("aria-expanded", "true");
    const loader = this.#subLoaders.get(subMenu);
    if (loader) this.#loadSubmenu(menuItem, subMenu, loader);
    positionSubMenu(subMenu);
    this.#limitScrollZones(subMenu);
  }
}

/**
 * Create a framework-agnostic context menu mounted on `document.body`
 * (or `options.mount`). Call `destroy()` when finished.
 */
export function createContextMenu(options?: ContextMenuOptions): ContextMenu {
  return new ContextMenuImpl(options);
}
