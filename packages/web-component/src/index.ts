import { createContextMenu } from "@octolo/js-contextmenu";
import type { ContextMenu, ContextMenuOptions, MenuItem } from "@octolo/js-contextmenu";

const TAG_NAME = "js-contextmenu";

export class JSContextMenuElement extends HTMLElement {
  #menu: ContextMenu | null = null;
  #unbind: (() => void) | null = null;
  #items: MenuItem[] = [];
  #data: unknown = undefined;
  #options: ContextMenuOptions | undefined = undefined;
  #openEvents: string[] = ["contextmenu"];

  get items(): MenuItem[] {
    return this.#items;
  }

  set items(value: MenuItem[]) {
    this.#items = Array.isArray(value) ? value : [];
    this.#bind();
  }

  get data(): unknown {
    return this.#data;
  }

  set data(value: unknown) {
    this.#data = value;
  }

  get options(): ContextMenuOptions | undefined {
    return this.#options;
  }

  set options(value: ContextMenuOptions | undefined) {
    this.#options = value;
    this.#bind();
  }

  get openEvents(): string[] {
    return this.#openEvents;
  }

  set openEvents(value: string[]) {
    this.#openEvents = value.length > 0 ? value : ["contextmenu"];
    this.#bind();
  }

  open(event: MouseEvent): void {
    this.#ensure().open(event, this.#items, this.#data);
  }

  close(): void {
    this.#menu?.close();
  }

  connectedCallback(): void {
    this.#bind();
  }

  disconnectedCallback(): void {
    this.#release();
  }

  #ensure(): ContextMenu {
    if (!this.#menu) this.#menu = createContextMenu(this.#options);
    return this.#menu;
  }

  #bind(): void {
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

  #release(): void {
    this.#unbind?.();
    this.#unbind = null;
    this.#menu?.destroy();
    this.#menu = null;
  }
}

export interface JSContextMenuElement {
  items: MenuItem[];
  data: unknown;
  options: ContextMenuOptions | undefined;
  openEvents: string[];
  open(event: MouseEvent): void;
  close(): void;
}

if (typeof customElements !== "undefined" && !customElements.get(TAG_NAME)) {
  customElements.define(TAG_NAME, JSContextMenuElement);
}
