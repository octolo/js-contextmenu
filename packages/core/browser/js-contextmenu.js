"use strict";
var JSContextMenu = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/index.ts
  var index_exports = {};
  __export(index_exports, {
    DEFAULT_CLASS_NAMES: () => DEFAULT_CLASS_NAMES,
    createContextMenu: () => createContextMenu,
    escapeText: () => escapeText,
    iconPreview: () => iconPreview,
    mergeClassNames: () => mergeClassNames,
    resolveAction: () => resolveAction,
    resolveIcon: () => resolveIcon
  });

  // src/dom.ts
  var DEFAULT_CLASS_NAMES = {
    root: "jscm-context-menu",
    sub: "jscm-sub-menu",
    hasSub: "jscm-has-sub-menu",
    active: "jscm-is-active",
    item: "jscm-item",
    disabled: "jscm-is-disabled",
    icon: "jscm-icon",
    label: "jscm-label",
    heading: "jscm-heading",
    custom: "jscm-custom",
    subIndicator: "jscm-sub-indicator",
    separator: "jscm-separator"
  };
  function mergeClassNames(overrides) {
    if (!overrides) return { ...DEFAULT_CLASS_NAMES };
    return { ...DEFAULT_CLASS_NAMES, ...overrides };
  }
  function resolveAction(item) {
    if (item.type === "separator" || item.type === "heading" || item.type === "custom") return void 0;
    return item.action ?? item.function;
  }
  function resolveIcon(icon, globalClass) {
    if (icon == null || icon === "") return null;
    if (typeof icon === "string") {
      return { className: globalClass ?? "", text: icon };
    }
    const text = icon.text ?? "";
    const className = [globalClass, icon.class].filter(Boolean).join(" ");
    if (!text && !icon.class) return null;
    return { className, text };
  }
  function iconPreview(icon) {
    if (icon == null || icon === "") return "";
    if (typeof icon === "string") return icon;
    return icon.text ?? "";
  }
  function escapeText(value) {
    return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  }
  function correctRootPosition(menu) {
    const rect = menu.getBoundingClientRect();
    let left = Number.parseFloat(menu.style.left) || 0;
    let top = Number.parseFloat(menu.style.top) || 0;
    if (rect.right > window.innerWidth) {
      left -= rect.right - window.innerWidth + 1;
    }
    if (rect.bottom > window.innerHeight) {
      top -= rect.bottom - window.innerHeight + 1;
    }
    if (left < 0) left = 0;
    if (top < 0) top = 0;
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  }
  function positionRoot(menu, event) {
    if (event.clientX === 0 && event.clientY === 0 && event.target instanceof HTMLElement) {
      const targetRect = event.target.getBoundingClientRect();
      menu.style.left = `${targetRect.left}px`;
      menu.style.top = `${targetRect.bottom}px`;
    } else {
      menu.style.left = `${event.clientX}px`;
      menu.style.top = `${Math.max(0, event.clientY - 5)}px`;
    }
    correctRootPosition(menu);
  }
  function correctSubPosition(subMenu) {
    const rect = subMenu.getBoundingClientRect();
    const parent = subMenu.parentElement;
    if (!parent) return;
    const parentRect = parent.getBoundingClientRect();
    const openRight = parentRect.right + rect.width <= window.innerWidth;
    const left = openRight ? parentRect.right : Math.max(0, parentRect.left - rect.width);
    const top = Math.min(
      Math.max(0, parentRect.top),
      Math.max(0, window.innerHeight - rect.height)
    );
    subMenu.style.left = `${left}px`;
    subMenu.style.right = "auto";
    subMenu.style.top = `${top}px`;
  }
  function positionSubMenu(subMenu) {
    subMenu.style.left = "0px";
    subMenu.style.right = "auto";
    subMenu.style.top = "0px";
    correctSubPosition(subMenu);
  }

  // src/menu.ts
  function validateColor(value, name) {
    if (value !== void 0 && !CSS.supports("color", value)) {
      throw new TypeError(`Invalid CSS color for ${name}: ${value}`);
    }
  }
  function throwCleanupErrors(errors, message) {
    if (errors.length === 1) throw errors[0];
    if (errors.length > 1) throw new AggregateError(errors, message);
  }
  function applyItemStyle(element, style) {
    const colors = [
      ["--jscm-custom-bg", style.background],
      ["--jscm-custom-border", style.borderColor],
      ["--jscm-custom-badge-bg", style.badgeBackground],
      ["--jscm-custom-badge-color", style.badgeColor],
      ["--jscm-item-color", style.color],
      ["--jscm-item-hover-bg", style.hoverBackground],
      ["--jscm-item-hover-color", style.hoverColor]
    ];
    for (const [property, value] of colors) {
      validateColor(value, property);
    }
    for (const [property, value] of colors) {
      if (value !== void 0) element.style.setProperty(property, value);
    }
    if (style.bold) element.style.setProperty("--jscm-label-weight", "bold");
    if (style.italic) element.style.setProperty("--jscm-label-style", "italic");
    if (style.underline) element.style.setProperty("--jscm-label-decoration", "underline");
  }
  function createBadge(badge) {
    validateColor(badge.color, "badge.color");
    validateColor(badge.backgroundColor, "badge.backgroundColor");
    const element = document.createElement("span");
    const text = badge.text === void 0 ? "" : String(badge.text);
    element.className = text ? "jscm-badge" : "jscm-badge jscm-badge-dot";
    element.textContent = text;
    element.setAttribute("role", "img");
    element.setAttribute("aria-label", badge.ariaLabel ?? (text ? `Notification: ${text}` : "Notification"));
    if (text) element.title = text;
    if (badge.color !== void 0) element.style.color = badge.color;
    if (badge.backgroundColor !== void 0) element.style.backgroundColor = badge.backgroundColor;
    return element;
  }
  function normalizeItems(result) {
    if (Array.isArray(result)) return { items: result };
    return result;
  }
  var ContextMenuImpl = class {
    element;
    #classes;
    #iconClass;
    #showShortcuts;
    #wrapLabels;
    #closeOnMouseLeave;
    #theme;
    #size;
    #radius;
    #colorScheme;
    #data = void 0;
    #returnFocus = null;
    #statefulItems = /* @__PURE__ */ new WeakMap();
    #itemTargets = /* @__PURE__ */ new WeakMap();
    #itemActions = /* @__PURE__ */ new WeakMap();
    #customCleanups = [];
    #typeahead = "";
    #typeaheadTimer;
    #documentClosers = /* @__PURE__ */ new Set();
    constructor(options = {}) {
      this.#classes = mergeClassNames(options.classNames);
      this.#iconClass = options.iconClass ?? "";
      this.#showShortcuts = options.showShortcuts ?? false;
      this.#wrapLabels = options.wrapLabels ?? false;
      this.#closeOnMouseLeave = options.closeOnMouseLeave !== false;
      this.#theme = options.theme ?? "default";
      this.#size = options.size ?? "normal";
      this.#colorScheme = options.colorScheme ?? "auto";
      this.element = document.createElement("ul");
      this.setRadius(options.radius);
      if (options.itemStyle) applyItemStyle(this.element, options.itemStyle);
      this.element.className = this.#classes.root;
      this.element.setAttribute("role", "menu");
      this.element.tabIndex = -1;
      this.element.addEventListener(
        "keydown",
        (event) => this.#onMenuKeyDown(event, this.element)
      );
      this.element.addEventListener("focusout", (event) => {
        if (this.isOpen() && (!(event.relatedTarget instanceof HTMLElement) || !this.element.contains(event.relatedTarget))) {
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
      this.#paint(this.element);
      const mount = options.mount ?? document.body;
      mount.appendChild(this.element);
      if (this.#closeOnMouseLeave) {
        this.element.addEventListener("pointerleave", (event) => {
          if (event.pointerType === "mouse" || event.pointerType === "pen") {
            this.close();
          }
        });
      }
    }
    isOpen() {
      return this.element.classList.contains(this.#classes.active);
    }
    setTheme(theme) {
      this.#theme = theme;
      this.#paint(this.element);
      this.#paintSubs();
    }
    setSize(size) {
      this.#size = size;
      this.#paint(this.element);
      this.#paintSubs();
    }
    setRadius(radius) {
      if (radius !== void 0 && !CSS.supports("border-radius", radius)) {
        throw new TypeError(`Invalid CSS border radius: ${radius}`);
      }
      this.#radius = radius;
      for (const node of [this.element, ...this.element.querySelectorAll(`.${this.#classes.root}`)]) {
        if (radius === void 0) node.style.removeProperty("border-radius");
        else node.style.setProperty("border-radius", radius);
      }
    }
    setColorScheme(scheme) {
      this.#colorScheme = scheme;
      this.#paint(this.element);
      this.#paintSubs();
    }
    #paint(node) {
      node.classList.remove("small", "large");
      if (this.#size === "small" || this.#size === "large") node.classList.add(this.#size);
      node.dataset.jscmTheme = this.#theme;
      if (this.#radius !== void 0) node.style.setProperty("border-radius", this.#radius);
      if (this.#wrapLabels) node.dataset.jscmWrapLabels = "true";
      if (this.#colorScheme === "auto") delete node.dataset.jscmColorScheme;
      else node.dataset.jscmColorScheme = this.#colorScheme;
    }
    #paintSubs() {
      for (const sub of this.element.querySelectorAll(`.${this.#classes.root}`)) {
        if (sub instanceof HTMLElement && sub !== this.element) this.#paint(sub);
      }
    }
    open(event, items, data) {
      this.#open(event, items, data, true);
    }
    #open(event, items, data, preventDefault) {
      if (preventDefault) event.preventDefault();
      event.stopPropagation();
      if (!this.isOpen()) {
        this.#returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      }
      this.#data = data;
      this.#render(items);
      this.element.hidden = false;
      this.element.classList.add(this.#classes.active);
      positionRoot(this.element, event);
      this.#focusFirst(this.element);
    }
    close() {
      const activeElement = document.activeElement;
      const shouldRestoreFocus = activeElement instanceof HTMLElement && this.element.contains(activeElement);
      const cleanupErrors = this.#disposeCustomItems();
      this.element.classList.remove(this.#classes.active);
      this.element.hidden = true;
      this.element.innerHTML = "";
      this.#data = void 0;
      this.#typeahead = "";
      if (this.#typeaheadTimer !== void 0) clearTimeout(this.#typeaheadTimer);
      this.#typeaheadTimer = void 0;
      if (shouldRestoreFocus) this.#returnFocus?.focus();
      this.#returnFocus = null;
      throwCleanupErrors(cleanupErrors, "Failed to clean up custom menu content");
    }
    destroy() {
      this.#clearDocumentClosers();
      try {
        this.close();
      } finally {
        this.element.remove();
      }
    }
    attach(target, getItems, options = {}) {
      const openEvents = options.openEvents ?? ["contextmenu"];
      const closeEvents = options.closeEvents ?? ["click"];
      const preventDefault = options.preventDefault !== false;
      const longPressMs = options.longPressMs === false ? 0 : options.longPressMs ?? 500;
      let longPressTimer;
      let suppressClickTimer;
      let suppressNextClick = false;
      let longPressPointer = null;
      const onOpen = (event) => {
        if (!(event instanceof MouseEvent)) return;
        clearLongPress();
        const packed = normalizeItems(getItems(event));
        this.#open(event, packed.items, packed.data, preventDefault);
      };
      for (const type of openEvents) {
        target.addEventListener(type, onOpen);
      }
      const clearLongPress = (event) => {
        if (event && longPressPointer && event.pointerId !== longPressPointer.id) {
          return;
        }
        if (longPressTimer !== void 0) clearTimeout(longPressTimer);
        longPressTimer = void 0;
        longPressPointer = null;
      };
      const onPointerDown = (event) => {
        if (event.pointerType !== "touch" || longPressMs <= 0) return;
        clearLongPress();
        longPressPointer = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY
        };
        longPressTimer = setTimeout(() => {
          longPressTimer = void 0;
          suppressNextClick = true;
          suppressClickTimer = setTimeout(() => {
            suppressNextClick = false;
            suppressClickTimer = void 0;
          }, 1e3);
          const packed = normalizeItems(getItems(event));
          this.#open(event, packed.items, packed.data, preventDefault);
        }, longPressMs);
      };
      const onPointerMove = (event) => {
        if (!longPressPointer || event.pointerId !== longPressPointer.id) return;
        if (Math.abs(event.clientX - longPressPointer.x) > 10 || Math.abs(event.clientY - longPressPointer.y) > 10) {
          clearLongPress(event);
        }
      };
      const onClickAfterLongPress = (event) => {
        if (!suppressNextClick) return;
        suppressNextClick = false;
        if (suppressClickTimer !== void 0) clearTimeout(suppressClickTimer);
        suppressClickTimer = void 0;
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
      const closers = [];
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
        if (suppressClickTimer !== void 0) clearTimeout(suppressClickTimer);
        suppressClickTimer = void 0;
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
    #clearDocumentClosers() {
      for (const { type, handler } of this.#documentClosers) {
        document.removeEventListener(type, handler);
      }
      this.#documentClosers.clear();
    }
    #render(items) {
      const nextCleanups = [];
      let nodes;
      try {
        nodes = items.map((item) => this.#createItem(item, nextCleanups));
      } catch (error) {
        const cleanupErrors2 = this.#disposeCustomItems(nextCleanups);
        if (cleanupErrors2.length > 0) {
          throw new AggregateError(
            [error, ...cleanupErrors2],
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
    #disposeCustomItems(cleanups = this.#customCleanups) {
      const errors = [];
      for (const cleanup of cleanups.splice(0).reverse()) {
        try {
          cleanup();
        } catch (error) {
          errors.push(error);
        }
      }
      return errors;
    }
    #createItem(item, cleanups = this.#customCleanups) {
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
        if (cleanup !== void 0) {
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
      const role = item.type === "checkbox" ? "menuitemcheckbox" : item.type === "radio" ? "menuitemradio" : "menuitem";
      li.setAttribute("role", role);
      if (item.disabled) {
        li.classList.add(this.#classes.disabled);
        li.setAttribute("aria-disabled", "true");
      }
      const prefix = [];
      if (item.type === "checkbox" || item.type === "radio") {
        this.#statefulItems.set(li, item);
        li.setAttribute("aria-checked", String(item.checked));
        if (item.type === "radio") li.dataset.jscmRadioGroup = item.radioGroup;
        const checkmark = document.createElement("span");
        checkmark.className = "jscm-checkmark";
        checkmark.setAttribute("aria-hidden", "true");
        checkmark.textContent = item.checked ? item.type === "checkbox" ? "\u2713" : "\u25CF" : "";
        prefix.push(checkmark);
      }
      const resolved = resolveIcon(item.icon, this.#iconClass || void 0);
      if (resolved) {
        const icon = document.createElement("span");
        icon.className = [resolved.className, this.#classes.icon].filter(Boolean).join(" ");
        icon.textContent = resolved.text;
        icon.setAttribute("aria-hidden", "true");
        prefix.push(icon);
      }
      const label = document.createElement("label");
      label.className = this.#classes.label;
      label.textContent = item.label;
      const inlineActions = item.inlineActions ?? [];
      if (inlineActions.length > 0) {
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
      const createInlineAction = (inlineAction) => {
        const icon = resolveIcon(inlineAction.icon, this.#iconClass || void 0);
        if (!inlineAction.name.trim() || !inlineAction.label.trim() || !icon) {
          throw new TypeError("Inline actions require a name, label and icon");
        }
        const button = document.createElement("button");
        button.type = "button";
        button.className = "jscm-inline-action";
        button.setAttribute("role", "menuitem");
        button.setAttribute("aria-label", inlineAction.label);
        button.title = inlineAction.label;
        button.tabIndex = -1;
        button.disabled = Boolean(item.disabled || inlineAction.disabled);
        const iconElement = document.createElement("span");
        iconElement.className = [icon.className, this.#classes.icon].filter(Boolean).join(" ");
        iconElement.textContent = icon.text;
        iconElement.setAttribute("aria-hidden", "true");
        button.appendChild(iconElement);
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
        button.addEventListener("keydown", (event) => {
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
          if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End" || event.key === "Escape" || event.key === "Tab") {
            this.#onItemKeyDown(event, li, true);
          }
        });
        return button;
      };
      const buttons = inlineActions.map(createInlineAction);
      const leftButtons = buttons.filter((_button, index) => inlineActions[index]?.position === "left");
      const rightButtons = buttons.filter((_button, index) => inlineActions[index]?.position !== "left");
      this.#itemActions.set(li, [...leftButtons, ...rightButtons]);
      if (leftButtons.length) li.classList.add("jscm-has-left-actions");
      if (rightButtons.length) li.classList.add("jscm-has-right-actions");
      for (const button of leftButtons) li.appendChild(button);
      for (const element of prefix) li.appendChild(element);
      const badge = item.badge ? createBadge(item.badge) : null;
      const shortcut = this.#showShortcuts && item.shortcut ? document.createElement("span") : null;
      if (shortcut) {
        shortcut.className = "jscm-shortcut";
        shortcut.textContent = item.shortcut ?? "";
        shortcut.title = item.shortcut ?? "";
      }
      if (item.type === void 0 && item.subMenu && item.subMenu.length > 0) {
        li.classList.add(this.#classes.hasSub);
        li.setAttribute("aria-haspopup", "menu");
        li.setAttribute("aria-expanded", "false");
        if (inlineActions.length > 0) {
          label.setAttribute("aria-haspopup", "menu");
          label.setAttribute("aria-expanded", "false");
        }
        const indicator = document.createElement("span");
        indicator.className = `${this.#classes.icon} ${this.#classes.subIndicator}`;
        indicator.textContent = "\u25B8";
        indicator.setAttribute("aria-hidden", "true");
        const sub = document.createElement("ul");
        sub.className = `${this.#classes.sub} ${this.#classes.root}`;
        sub.setAttribute("role", "menu");
        sub.tabIndex = -1;
        sub.addEventListener(
          "keydown",
          (event) => this.#onMenuKeyDown(event, sub)
        );
        this.#paint(sub);
        for (const child of item.subMenu) {
          sub.appendChild(this.#createItem(child, cleanups));
        }
        li.appendChild(label);
        if (badge) li.appendChild(badge);
        if (shortcut) li.appendChild(shortcut);
        li.appendChild(indicator);
        for (const button of rightButtons) li.appendChild(button);
        li.appendChild(sub);
        li.addEventListener("pointerenter", (event) => {
          if (event.pointerType === "mouse" || event.pointerType === "pen") {
            this.#openSub(li, sub);
          }
        });
        li.addEventListener("pointerleave", (event) => {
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
      if (item.type === void 0 && item.input && action) {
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
          const nextChecked = item.type === "checkbox" ? li.getAttribute("aria-checked") !== "true" : true;
          this.#updateChecked(li, item, nextChecked);
          action(this.#data, void 0, nextChecked);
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
          const nextChecked = item.type === "checkbox" ? li.getAttribute("aria-checked") !== "true" : true;
          this.#updateChecked(li, item, nextChecked);
          this.close();
        });
      }
      li.appendChild(label);
      if (badge) li.appendChild(badge);
      if (shortcut) li.appendChild(shortcut);
      for (const button of rightButtons) li.appendChild(button);
      li.addEventListener("keydown", (event) => this.#onItemKeyDown(event, li));
      return li;
    }
    #updateChecked(itemElement, item, checked) {
      item.checked = checked;
      itemElement.setAttribute("aria-checked", String(checked));
      this.#itemTargets.get(itemElement)?.setAttribute("aria-checked", String(checked));
      const mark = itemElement.querySelector(".jscm-checkmark");
      if (mark) mark.textContent = checked ? item.type === "checkbox" ? "\u2713" : "\u25CF" : "";
      if (item.type !== "radio" || !item.radioGroup) return;
      const siblings = itemElement.parentElement?.children;
      if (!siblings) return;
      for (const sibling of siblings) {
        if (sibling instanceof HTMLLIElement && sibling !== itemElement && sibling.dataset.jscmRadioGroup === item.radioGroup) {
          const siblingItem = this.#statefulItems.get(sibling);
          if (siblingItem) siblingItem.checked = false;
          sibling.setAttribute("aria-checked", "false");
          this.#itemTargets.get(sibling)?.setAttribute("aria-checked", "false");
          const siblingMark = sibling.querySelector(".jscm-checkmark");
          if (siblingMark) siblingMark.textContent = "";
        }
      }
    }
    #menuItems(menu) {
      return Array.from(menu.children).filter(
        (child) => child instanceof HTMLLIElement && (child.getAttribute("role")?.startsWith("menuitem") === true || this.#itemTargets.has(child)) && child.getAttribute("aria-disabled") !== "true"
      );
    }
    #focusFirst(menu) {
      for (const child of menu.children) {
        if (!(child instanceof HTMLLIElement)) continue;
        if (child.dataset.jscmCustom === "true") {
          const control = child.querySelector(
            'input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"]), [contenteditable="true"]'
          );
          if (control) {
            control.focus();
            return;
          }
        }
        if ((child.getAttribute("role")?.startsWith("menuitem") === true || this.#itemTargets.has(child)) && child.getAttribute("aria-disabled") !== "true") {
          this.#focusItem(child);
          return;
        }
      }
      menu.focus();
    }
    #onMenuKeyDown(event, menu) {
      if (event.target !== menu) return;
      if (event.key === "Escape") {
        event.preventDefault();
        this.close();
      } else if (event.key === "Tab") {
        this.close();
      } else if (event.key === "ArrowLeft" && menu !== this.element && menu.parentElement instanceof HTMLLIElement) {
        event.preventDefault();
        this.#closeSub(menu.parentElement);
        this.#focusItem(menu.parentElement);
      }
    }
    #focusItem(item) {
      (this.#itemTargets.get(item) ?? item).focus();
    }
    #onItemKeyDown(event, item, fromAction = false) {
      if (!fromAction && event.target !== (this.#itemTargets.get(item) ?? item)) return;
      if (fromAction) event.stopPropagation();
      const menu = item.parentElement;
      if (!menu) return;
      const items = this.#menuItems(menu);
      const index = items.indexOf(item);
      let nextIndex;
      if (event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const character = event.key.toLocaleLowerCase();
        this.#typeahead = this.#typeahead === character ? character : this.#typeahead + character;
        event.preventDefault();
        if (this.#typeaheadTimer !== void 0) clearTimeout(this.#typeaheadTimer);
        this.#typeaheadTimer = setTimeout(() => {
          this.#typeahead = "";
          this.#typeaheadTimer = void 0;
        }, 700);
        for (let offset = 1; offset <= items.length; offset += 1) {
          const candidate = items[(index + offset) % items.length];
          const label = candidate?.querySelector(`.${this.#classes.label}`)?.textContent?.trim().toLocaleLowerCase();
          if (label?.startsWith(this.#typeahead)) {
            if (candidate) this.#focusItem(candidate);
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
          const action = this.#itemActions.get(item)?.find((button) => !button.disabled);
          if (action) {
            event.preventDefault();
            action.focus();
            return;
          }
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
            this.#focusItem(owner);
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
      const next = nextIndex === void 0 ? void 0 : items[nextIndex];
      if (next) this.#focusItem(next);
    }
    #closeSub(menuItem) {
      menuItem.classList.remove(this.#classes.active);
      menuItem.setAttribute("aria-expanded", "false");
      const target = this.#itemTargets.get(menuItem);
      if (target?.getAttribute("aria-haspopup") === "menu") target.setAttribute("aria-expanded", "false");
    }
    #openSub(menuItem, subMenu) {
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
      this.#itemTargets.get(menuItem)?.setAttribute("aria-expanded", "true");
      positionSubMenu(subMenu);
    }
  };
  function createContextMenu(options) {
    return new ContextMenuImpl(options);
  }
  return __toCommonJS(index_exports);
})();
