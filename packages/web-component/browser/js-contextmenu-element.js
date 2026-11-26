"use strict";
var JSContextMenuElement = (() => {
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
    JSContextMenuElement: () => JSContextMenuElement
  });

  // js-contextmenu-global:@octolo/js-contextmenu
  var api = globalThis.JSContextMenu;
  var createContextMenu = api.createContextMenu;
  var DEFAULT_CLASS_NAMES = api.DEFAULT_CLASS_NAMES;
  var escapeText = api.escapeText;
  var iconPreview = api.iconPreview;
  var mergeClassNames = api.mergeClassNames;
  var resolveAction = api.resolveAction;
  var resolveIcon = api.resolveIcon;

  // src/index.ts
  var TAG_NAME = "js-contextmenu";
  var JSContextMenuElement = class extends HTMLElement {
    #menu = null;
    #unbind = null;
    #items = [];
    #data = void 0;
    #options = void 0;
    #openEvents = ["contextmenu"];
    get items() {
      return this.#items;
    }
    set items(value) {
      this.#items = Array.isArray(value) ? value : [];
      this.#bind();
    }
    get data() {
      return this.#data;
    }
    set data(value) {
      this.#data = value;
    }
    get options() {
      return this.#options;
    }
    set options(value) {
      this.#options = value;
      this.#bind();
    }
    get openEvents() {
      return this.#openEvents;
    }
    set openEvents(value) {
      this.#openEvents = value.length > 0 ? value : ["contextmenu"];
      this.#bind();
    }
    open(event) {
      this.#ensure().open(event, this.#items, this.#data);
    }
    close() {
      this.#menu?.close();
    }
    connectedCallback() {
      this.#bind();
    }
    disconnectedCallback() {
      this.#release();
    }
    #ensure() {
      if (!this.#menu) this.#menu = createContextMenu(this.#options);
      return this.#menu;
    }
    #bind() {
      if (!this.isConnected) return;
      this.#unbind?.();
      this.#unbind = null;
      this.#menu?.destroy();
      this.#menu = createContextMenu(this.#options);
      this.#unbind = this.#menu.attach(
        this,
        () => ({ items: this.#items, data: this.#data }),
        { openEvents: this.#openEvents }
      );
    }
    #release() {
      this.#unbind?.();
      this.#unbind = null;
      this.#menu?.destroy();
      this.#menu = null;
    }
  };
  if (typeof customElements !== "undefined" && !customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, JSContextMenuElement);
  }
  return __toCommonJS(index_exports);
})();
