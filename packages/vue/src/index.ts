import { defineComponent, h, onBeforeUnmount, onMounted, shallowRef, watch } from "vue";
import type { PropType } from "vue";
import type { App, ObjectDirective } from "vue";
import {
  createContextMenu,
  createContextMenuDiscovery,
  createTooltipDiscovery
} from "@octolo/js-contextmenu";
import type {
  ContextMenu,
  ContextMenuDiscovery,
  ContextMenuDiscoveryOptions,
  ContextMenuOptions,
  MenuItem,
  TooltipDiscovery,
  TooltipDiscoveryOptions,
  TooltipPosition
} from "@octolo/js-contextmenu";

export type { MenuItem, ContextMenu, ContextMenuOptions } from "@octolo/js-contextmenu";
export type {
  ContextMenuDefinition,
  ContextMenuDiscoveryOptions,
  TooltipAction,
  TooltipDiscoveryOptions
} from "@octolo/js-contextmenu";

export interface ContextMenuDirectiveOptions {
  key: string;
  mode?: "shared" | "instance";
  position?: TooltipPosition | readonly TooltipPosition[];
}

export type ContextMenuDirectiveValue =
  | string
  | ContextMenuDirectiveOptions
  | null
  | undefined;

interface SavedMenuAttributes {
  menu: string | null;
  mode: string | null;
  position: string | null;
}

function updateOverlayAttributes(
  element: HTMLElement,
  prefix: "menu" | "tooltip",
  config: { mode?: "shared" | "instance"; position?: TooltipPosition | readonly TooltipPosition[] }
): void {
  const mode = `data-jscm-${prefix}-mode`;
  const position = `data-jscm-${prefix}-position`;
  if (config.mode === undefined) element.removeAttribute(mode);
  else element.setAttribute(mode, config.mode);
  if (config.position === undefined) element.removeAttribute(position);
  else element.setAttribute(position, typeof config.position === "string"
    ? config.position
    : config.position.join(","));
}

export function createContextMenuPlugin(options?: ContextMenuDiscoveryOptions) {
  return {
    install(app: App): void {
      let discovery: ContextMenuDiscovery | undefined;
      let mountedCount = 0;
      const savedAttributes = new WeakMap<HTMLElement, SavedMenuAttributes>();

      function updateTarget(
        element: HTMLElement,
        value: ContextMenuDirectiveValue
      ): void {
        if (value == null) {
          element.removeAttribute("data-jscm-menu");
          element.removeAttribute("data-jscm-menu-mode");
          element.removeAttribute("data-jscm-menu-position");
          return;
        }
        const config = typeof value === "string" ? { key: value } : value;
        if (typeof config.key !== "string" || config.key.trim() === "") {
          throw new TypeError("v-jscm-menu requires a menu key");
        }
        element.setAttribute("data-jscm-menu", config.key);
        updateOverlayAttributes(element, "menu", config);
      }

      function restoreTarget(element: HTMLElement): void {
        const original = savedAttributes.get(element);
        if (!original) return;
        if (original.menu === null) element.removeAttribute("data-jscm-menu");
        else element.setAttribute("data-jscm-menu", original.menu);
        if (original.mode === null) element.removeAttribute("data-jscm-menu-mode");
        else element.setAttribute("data-jscm-menu-mode", original.mode);
        if (original.position === null) {
          element.removeAttribute("data-jscm-menu-position");
        } else {
          element.setAttribute("data-jscm-menu-position", original.position);
        }
        savedAttributes.delete(element);
      }

      const directive: ObjectDirective<HTMLElement, ContextMenuDirectiveValue> = {
        mounted(element, binding) {
          savedAttributes.set(element, {
            menu: element.getAttribute("data-jscm-menu"),
            mode: element.getAttribute("data-jscm-menu-mode"),
            position: element.getAttribute("data-jscm-menu-position")
          });
          updateTarget(element, binding.value);
          discovery ??= createContextMenuDiscovery(element.ownerDocument.body, options);
          mountedCount += 1;
        },
        updated(element, binding) {
          const previous = [
            element.getAttribute("data-jscm-menu"),
            element.getAttribute("data-jscm-menu-mode"),
            element.getAttribute("data-jscm-menu-position")
          ];
          updateTarget(element, binding.value);
          const current = [
            element.getAttribute("data-jscm-menu"),
            element.getAttribute("data-jscm-menu-mode"),
            element.getAttribute("data-jscm-menu-position")
          ];
          if (previous.some((value, index) => value !== current[index])) {
            discovery?.remove(element);
          }
        },
        unmounted(element) {
          discovery?.remove(element);
          restoreTarget(element);
          mountedCount -= 1;
          if (mountedCount === 0) {
            discovery?.destroy();
            discovery = undefined;
          }
        }
      };

      app.directive("jscm-menu", directive);
    }
  };
}

export interface TooltipDirectiveOptions {
  text: string;
  mode?: "shared" | "instance";
  position?: TooltipPosition | readonly TooltipPosition[];
}

export type TooltipDirectiveValue = string | TooltipDirectiveOptions | null | undefined;

interface SavedTooltipAttributes {
  text: string | null;
  mode: string | null;
  position: string | null;
}

export function createTooltipPlugin(options?: TooltipDiscoveryOptions) {
  return {
    install(app: App): void {
      let discovery: TooltipDiscovery | undefined;
      let mountedCount = 0;
      const savedAttributes = new WeakMap<HTMLElement, SavedTooltipAttributes>();

      function updateTarget(element: HTMLElement, value: TooltipDirectiveValue): void {
        if (value == null) {
          element.removeAttribute("data-jscm-tooltip");
          element.removeAttribute("data-jscm-tooltip-mode");
          element.removeAttribute("data-jscm-tooltip-position");
          return;
        }
        const config = typeof value === "string" ? { text: value } : value;
        if (typeof config.text !== "string") {
          throw new TypeError("v-jscm-tooltip requires tooltip text");
        }
        element.setAttribute("data-jscm-tooltip", config.text);
        updateOverlayAttributes(element, "tooltip", config);
      }

      function restoreTarget(element: HTMLElement): void {
        const original = savedAttributes.get(element);
        if (!original) return;
        if (original.text === null) element.removeAttribute("data-jscm-tooltip");
        else element.setAttribute("data-jscm-tooltip", original.text);
        if (original.mode === null) element.removeAttribute("data-jscm-tooltip-mode");
        else element.setAttribute("data-jscm-tooltip-mode", original.mode);
        if (original.position === null) element.removeAttribute("data-jscm-tooltip-position");
        else element.setAttribute("data-jscm-tooltip-position", original.position);
        savedAttributes.delete(element);
      }

      const directive: ObjectDirective<HTMLElement, TooltipDirectiveValue> = {
        mounted(element, binding) {
          savedAttributes.set(element, {
            text: element.getAttribute("data-jscm-tooltip"),
            mode: element.getAttribute("data-jscm-tooltip-mode"),
            position: element.getAttribute("data-jscm-tooltip-position")
          });
          updateTarget(element, binding.value);
          discovery ??= createTooltipDiscovery(element.ownerDocument.body, options);
          mountedCount += 1;
        },
        updated(element, binding) {
          updateTarget(element, binding.value);
        },
        unmounted(element) {
          discovery?.remove(element);
          restoreTarget(element);
          mountedCount -= 1;
          if (mountedCount === 0) {
            discovery?.destroy();
            discovery = undefined;
          }
        }
      };

      app.directive("jscm-tooltip", directive);
    }
  };
}

export function useContextMenu(options?: ContextMenuOptions) {
  const menu = shallowRef<ContextMenu | null>(null);

  function ensure(): ContextMenu {
    if (!menu.value) menu.value = createContextMenu(options);
    return menu.value;
  }

  function open(event: MouseEvent, items: MenuItem[], data?: unknown): void {
    ensure().open(event, items, data);
  }

  function close(): void {
    menu.value?.close();
  }

  function destroy(): void {
    menu.value?.destroy();
    menu.value = null;
  }

  onBeforeUnmount(destroy);

  return { menu, open, close, destroy, ensure };
}

type MixinHost = {
  _jscm: ContextMenu | null;
};

/**
 * Vue mixin compatible with the historical Octolo `CtxMenuOpen` API.
 * Prefer `useContextMenu` in new code.
 */
export const contextMenuMixin = {
  data(): MixinHost {
    return {
      _jscm: null
    };
  },
  beforeUnmount(this: MixinHost) {
    this._jscm?.destroy();
    this._jscm = null;
  },
  methods: {
    CtxMenuOpen(
      this: MixinHost,
      event: MouseEvent,
      payload: {
        menu: MenuItem[];
        menu_data?: unknown;
        /** @deprecated Accepted for source compatibility; this mixin ignores it. */
        listeners_open?: string[];
        /** @deprecated Accepted for source compatibility; this mixin ignores it. */
        listeners_close?: string[];
      }
    ): void {
      if (!this._jscm) this._jscm = createContextMenu();
      this._jscm.open(event, payload.menu, payload.menu_data);
    },
    ContextualMenuClose(this: MixinHost): void {
      this._jscm?.close();
    }
  }
};

export const ContextMenuTrigger = defineComponent({
  name: "ContextMenuTrigger",
  props: {
    items: { type: Array as PropType<MenuItem[]>, required: true },
    data: { type: null as unknown as PropType<unknown>, required: false },
    tag: { type: String, default: "div" },
    openEvents: {
      type: Array as PropType<string[]>,
      default: () => ["contextmenu"]
    },
    options: { type: Object as PropType<ContextMenuOptions>, required: false }
  },
  setup(props, { slots, attrs }) {
    const host = shallowRef<HTMLElement | null>(null);
    let menu: ContextMenu | null = null;
    let unbind: (() => void) | null = null;

    function release(): void {
      unbind?.();
      unbind = null;
      menu?.destroy();
      menu = null;
    }

    function bind(): void {
      if (!host.value) return;
      release();
      menu = createContextMenu(props.options);
      unbind = menu.attach(
        host.value,
        () => ({ items: props.items, data: props.data }),
        { openEvents: props.openEvents }
      );
    }

    onMounted(bind);
    watch(() => [props.items, props.data, props.openEvents, props.options], bind, {
      deep: true
    });
    onBeforeUnmount(release);

    return () =>
      h(
        props.tag,
        {
          ...attrs,
          ref: (el: unknown) => {
            host.value = el instanceof HTMLElement ? el : null;
          }
        },
        slots.default?.()
      );
  }
});
