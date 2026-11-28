import {
  mergeClassNames,
  positionRoot,
  positionSubMenu,
  resolveAction,
  resolveIcon
} from "./dom.ts";
import type {
  AttachOptions,
  ColorScheme,
  ContextMenu,
  ContextMenuClassNames,
  ContextMenuOptions,
  MenuBadge,
  MenuItem,
  MenuItemStyle,
  MenuSize,
  MenuTheme
} from "./types.ts";

function validateColor(value: string | undefined, name: string): void {
  if (value !== undefined && !CSS.supports("color", value)) {
    throw new TypeError(`Invalid CSS color for ${name}: ${value}`);
  }
}

function throwCleanupErrors(errors: unknown[], message: string): void {
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new AggregateError(errors, message);
}

function applyItemStyle(element: HTMLElement, style: MenuItemStyle): void {
  const colors = [
    ["--jscm-custom-bg", style.background],
    ["--jscm-custom-border", style.borderColor],
    ["--jscm-custom-badge-bg", style.badgeBackground],
    ["--jscm-custom-badge-color", style.badgeColor],
    ["--jscm-item-color", style.color],
    ["--jscm-item-hover-bg", style.hoverBackground],
    ["--jscm-item-hover-color", style.hoverColor]
  ] as const;
  for (const [property, value] of colors) {
    validateColor(value, property);
  }
  for (const [property, value] of colors) {
    if (value !== undefined) element.style.setProperty(property, value);
  }
  if (style.bold) element.style.setProperty("--jscm-label-weight", "bold");
  if (style.italic) element.style.setProperty("--jscm-label-style", "italic");
  if (style.underline) element.style.setProperty("--jscm-label-decoration", "underline");
}

function createBadge(badge: MenuBadge): HTMLElement {
  validateColor(badge.color, "badge.color");
  validateColor(badge.backgroundColor, "badge.backgroundColor");
  const element = document.createElement("span");
  const text = badge.text === undefined ? "" : String(badge.text);
  element.className = text ? "jscm-badge" : "jscm-badge jscm-badge-dot";
  element.textContent = text;
  element.setAttribute("role", "img");
  element.setAttribute("aria-label", badge.ariaLabel ?? (text ? `Notification: ${text}` : "Notification"));
  if (text) element.title = text;
  if (badge.color !== undefined) element.style.color = badge.color;
  if (badge.backgroundColor !== undefined) element.style.backgroundColor = badge.backgroundColor;
  return element;
}

function normalizeItems(
  result: MenuItem[] | { items: MenuItem[]; data?: unknown }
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
  #theme: MenuTheme;
  #size: MenuSize;
  #colorScheme: ColorScheme;
  #data: unknown = undefined;
  #returnFocus: HTMLElement | null = null;
  #statefulItems = new WeakMap<
    HTMLLIElement,
    Extract<MenuItem, { type: "checkbox" | "radio" }>
  >();
  #customCleanups: Array<() => void> = [];
  #typeahead = "";
  #typeaheadTimer: ReturnType<typeof setTimeout> | undefined;
  #documentClosers = new Set<{ type: string; handler: EventListener }>();

  constructor(options: ContextMenuOptions = {}) {
    this.#classes = mergeClassNames(options.classNames);
    this.#iconClass = options.iconClass ?? "";
    this.#showShortcuts = options.showShortcuts ?? false;
    this.#wrapLabels = options.wrapLabels ?? false;
    this.#closeOnMouseLeave = options.closeOnMouseLeave !== false;
    this.#theme = options.theme ?? "default";
    this.#size = options.size ?? "normal";
    this.#colorScheme = options.colorScheme ?? "auto";
    this.element = document.createElement("ul");
    if (options.itemStyle) applyItemStyle(this.element, options.itemStyle);
    this.element.className = this.#classes.root;
    this.element.setAttribute("role", "menu");
    this.element.tabIndex = -1;
    this.element.addEventListener("keydown", (event) =>
      this.#onMenuKeyDown(event, this.element)
    );
    this.element.addEventListener("focusout", (event) => {
      if (
        this.isOpen() &&
        (!(event.relatedTarget instanceof HTMLElement) ||
          !this.element.contains(event.relatedTarget))
      ) {
        this.close();
      }
    });
    this.element.hidden = true;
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
    if (this.#wrapLabels) node.dataset.jscmWrapLabels = "true";
    if (this.#colorScheme === "auto") delete node.dataset.jscmColorScheme;
    else node.dataset.jscmColorScheme = this.#colorScheme;
  }

  #paintSubs(): void {
    for (const sub of this.element.querySelectorAll(`.${this.#classes.root}`)) {
      if (sub instanceof HTMLElement && sub !== this.element) this.#paint(sub);
    }
  }

  open(event: MouseEvent, items: MenuItem[], data?: unknown): void {
    this.#open(event, items, data, true);
  }

  #open(
    event: MouseEvent,
    items: MenuItem[],
    data: unknown,
    preventDefault: boolean
  ): void {
    if (preventDefault) event.preventDefault();
    event.stopPropagation();
    if (!this.isOpen()) {
      this.#returnFocus =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    }
    this.#data = data;
    this.#render(items);
    this.element.hidden = false;
    this.element.classList.add(this.#classes.active);
    positionRoot(this.element, event);
    this.#focusFirst(this.element);
  }

  close(): void {
    const activeElement = document.activeElement;
    const shouldRestoreFocus =
      activeElement instanceof HTMLElement &&
      this.element.contains(activeElement);
    const cleanupErrors = this.#disposeCustomItems();
    this.element.classList.remove(this.#classes.active);
    this.element.hidden = true;
    this.element.innerHTML = "";
    this.#data = undefined;
    this.#typeahead = "";
    if (this.#typeaheadTimer !== undefined) clearTimeout(this.#typeaheadTimer);
    this.#typeaheadTimer = undefined;
    if (shouldRestoreFocus) this.#returnFocus?.focus();
    this.#returnFocus = null;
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
    getItems: (event: MouseEvent) => MenuItem[] | { items: MenuItem[]; data?: unknown },
    options: AttachOptions = {}
  ): () => void {
    const openEvents = options.openEvents ?? ["contextmenu"];
    const closeEvents = options.closeEvents ?? ["click"];
    const preventDefault = options.preventDefault !== false;
    const longPressMs = options.longPressMs === false ? 0 : options.longPressMs ?? 500;
    let longPressTimer: ReturnType<typeof setTimeout> | undefined;
    let suppressClickTimer: ReturnType<typeof setTimeout> | undefined;
    let suppressNextClick = false;
    let longPressPointer: { id: number; x: number; y: number } | null = null;

    const onOpen = (event: Event) => {
      if (!(event instanceof MouseEvent)) return;
      clearLongPress();
      const packed = normalizeItems(getItems(event));
      this.#open(event, packed.items, packed.data, preventDefault);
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
        const packed = normalizeItems(getItems(event));
        this.#open(event, packed.items, packed.data, preventDefault);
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
    if (item.type === "custom") {
      li.className = this.#classes.custom ?? "jscm-custom";
      li.dataset.jscmCustom = "true";
      li.setAttribute("role", "presentation");
      li.addEventListener("click", (event) => event.stopPropagation());
      li.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          this.close();
        }
      });
      const cleanup = item.render(li, this.#data);
      if (cleanup !== undefined) {
        if (typeof cleanup !== "function") {
          throw new TypeError("Custom menu item render must return a cleanup function or undefined");
        }
        cleanups.push(cleanup);
      }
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

    li.className = this.#classes.item;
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
      li.appendChild(checkmark);
    }

    const resolved = resolveIcon(item.icon, this.#iconClass || undefined);
    if (resolved) {
      const icon = document.createElement("span");
      icon.className = [resolved.className, this.#classes.icon].filter(Boolean).join(" ");
      icon.textContent = resolved.text;
      icon.setAttribute("aria-hidden", "true");
      li.appendChild(icon);
    }

    const label = document.createElement("label");
    label.className = this.#classes.label;
    label.textContent = item.label;
    const badge = item.badge ? createBadge(item.badge) : null;

    const shortcut =
      this.#showShortcuts && item.shortcut
        ? document.createElement("span")
        : null;
    if (shortcut) {
      shortcut.className = "jscm-shortcut";
      shortcut.textContent = item.shortcut ?? "";
      shortcut.title = item.shortcut ?? "";
    }

    if (item.type === undefined && item.subMenu && item.subMenu.length > 0) {
      li.classList.add(this.#classes.hasSub);
      li.setAttribute("aria-haspopup", "menu");
      li.setAttribute("aria-expanded", "false");

      const indicator = document.createElement("span");
      indicator.className = `${this.#classes.icon} ${this.#classes.subIndicator}`;
      indicator.textContent = "▸";
      indicator.setAttribute("aria-hidden", "true");

      const sub = document.createElement("ul");
      sub.className = `${this.#classes.sub} ${this.#classes.root}`;
      sub.setAttribute("role", "menu");
      sub.tabIndex = -1;
      sub.addEventListener("keydown", (event) =>
        this.#onMenuKeyDown(event, sub)
      );
      this.#paint(sub);
      for (const child of item.subMenu) {
        sub.appendChild(this.#createItem(child, cleanups));
      }

      li.appendChild(label);
      if (badge) li.appendChild(badge);
      if (shortcut) li.appendChild(shortcut);
      li.appendChild(indicator);
      li.appendChild(sub);

      li.addEventListener("pointerenter", (event: PointerEvent) => {
        if (event.pointerType === "mouse" || event.pointerType === "pen") {
          this.#openSub(li, sub);
        }
      });
      li.addEventListener("pointerleave", (event: PointerEvent) => {
        if (event.pointerType === "mouse" || event.pointerType === "pen") {
          this.#closeSub(li);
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
      return li;
    }

    const action = resolveAction(item);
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
    } else if (action && (item.type === "checkbox" || item.type === "radio")) {
      li.addEventListener("click", (event) => {
        event.stopPropagation();
        if (item.disabled) return;
        const nextChecked =
          item.type === "checkbox"
            ? li.getAttribute("aria-checked") !== "true"
            : true;
        this.#updateChecked(li, item, nextChecked);
        action(this.#data, undefined, nextChecked);
        this.close();
      });
    } else if (action) {
      li.addEventListener("click", (event) => {
        event.stopPropagation();
        if (item.disabled) return;
        action(this.#data);
        this.close();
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
        this.close();
      });
    }

    li.appendChild(label);
    if (badge) li.appendChild(badge);
    if (shortcut) li.appendChild(shortcut);
    li.addEventListener("keydown", (event) => this.#onItemKeyDown(event, li));
    return li;
  }

  #updateChecked(
    itemElement: HTMLLIElement,
    item: Extract<MenuItem, { type: "checkbox" | "radio" }>,
    checked: boolean
  ): void {
    item.checked = checked;
    itemElement.setAttribute("aria-checked", String(checked));
    const mark = itemElement.querySelector(".jscm-checkmark");
    if (mark) mark.textContent = checked ? (item.type === "checkbox" ? "✓" : "●") : "";

    if (item.type !== "radio" || !item.radioGroup) return;
    const siblings = itemElement.parentElement?.children;
    if (!siblings) return;
    for (const sibling of siblings) {
      if (
        sibling instanceof HTMLLIElement &&
        sibling !== itemElement &&
        sibling.dataset.jscmRadioGroup === item.radioGroup
      ) {
        const siblingItem = this.#statefulItems.get(sibling);
        if (siblingItem) siblingItem.checked = false;
        sibling.setAttribute("aria-checked", "false");
        const siblingMark = sibling.querySelector(".jscm-checkmark");
        if (siblingMark) siblingMark.textContent = "";
      }
    }
  }

  #menuItems(menu: HTMLElement): HTMLLIElement[] {
    return Array.from(menu.children).filter(
      (child): child is HTMLLIElement =>
        child instanceof HTMLLIElement &&
        child.getAttribute("role")?.startsWith("menuitem") === true &&
        child.getAttribute("aria-disabled") !== "true"
    );
  }

  #focusFirst(menu: HTMLElement): void {
    for (const child of menu.children) {
      if (!(child instanceof HTMLLIElement)) continue;
      if (child.dataset.jscmCustom === "true") {
        const control = child.querySelector<HTMLElement>(
          'input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"]), [contenteditable="true"]'
        );
        if (control) {
          control.focus();
          return;
        }
      }
      if (
        child.getAttribute("role")?.startsWith("menuitem") === true &&
        child.getAttribute("aria-disabled") !== "true"
      ) {
        child.focus();
        return;
      }
    }
    menu.focus();
  }

  #onMenuKeyDown(event: KeyboardEvent, menu: HTMLElement): void {
    if (event.target !== menu) return;
    if (event.key === "Escape") {
      event.preventDefault();
      this.close();
    } else if (event.key === "Tab") {
      this.close();
    } else if (
      event.key === "ArrowLeft" &&
      menu !== this.element &&
      menu.parentElement instanceof HTMLLIElement
    ) {
      event.preventDefault();
      this.#closeSub(menu.parentElement);
      menu.parentElement.focus();
    }
  }

  #onItemKeyDown(event: KeyboardEvent, item: HTMLLIElement): void {
    if (event.target !== item) return;
    const menu = item.parentElement;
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
        const label = candidate
          ?.querySelector(`.${this.#classes.label}`)
          ?.textContent?.trim()
          .toLocaleLowerCase();
        if (label?.startsWith(this.#typeahead)) {
          candidate?.focus();
          break;
        }
      }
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
      case "ArrowRight": {
        const subMenu = item.querySelector(
          `:scope > .${this.#classes.sub}`
        );
        if (subMenu instanceof HTMLUListElement) {
          event.preventDefault();
          this.#openSub(item, subMenu);
          this.#focusFirst(subMenu);
        }
        return;
      }
      case "ArrowLeft": {
        if (menu !== this.element && menu.parentElement instanceof HTMLLIElement) {
          event.preventDefault();
          const owner = menu.parentElement;
          this.#closeSub(owner);
          owner.focus();
        }
        return;
      }
      case "Escape":
        event.preventDefault();
        this.close();
        return;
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
    if (items.length > 0 && nextIndex !== undefined) items[nextIndex]?.focus();
  }

  #closeSub(menuItem: HTMLLIElement): void {
    menuItem.classList.remove(this.#classes.active);
    menuItem.setAttribute("aria-expanded", "false");
  }

  #openSub(menuItem: HTMLLIElement, subMenu: HTMLUListElement): void {
    const siblings = menuItem.parentElement?.children;
    if (siblings) {
      for (const sibling of siblings) {
        if (sibling !== menuItem && sibling instanceof HTMLLIElement) {
          this.#closeSub(sibling);
        }
      }
    }
    menuItem.classList.add(this.#classes.active);
    menuItem.setAttribute("aria-expanded", "true");
    positionSubMenu(subMenu);
  }
}

/**
 * Create a framework-agnostic context menu mounted on `document.body`
 * (or `options.mount`). Call `destroy()` when finished.
 */
export function createContextMenu(options?: ContextMenuOptions): ContextMenu {
  return new ContextMenuImpl(options);
}
