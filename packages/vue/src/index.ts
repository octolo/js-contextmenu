import { defineComponent, h, onBeforeUnmount, onMounted, shallowRef, watch } from "vue";
import type { PropType } from "vue";
import { createContextMenu } from "@octolo/js-contextmenu";
import type { ContextMenu, ContextMenuOptions, MenuItem } from "@octolo/js-contextmenu";

export type { MenuItem, ContextMenu, ContextMenuOptions } from "@octolo/js-contextmenu";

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
