import { createApp, h, reactive } from "vue";
import {
  ContextMenuTrigger
} from "../../vue/src/index.ts";
import type {
  FrameworkMenuPreviewConfig,
  FrameworkPreviewController
} from "./framework-preview-types.ts";

export function mountPreview(
  host: HTMLElement,
  config: FrameworkMenuPreviewConfig
): FrameworkPreviewController {
  const state = reactive({ config });
  const app = createApp({
    setup() {
      return () => h(
        ContextMenuTrigger,
        {
          class: "demo-framework-trigger",
          items: state.config.items,
          options: state.config.options,
          openEvents: state.config.openEvents
        },
        {
          default: () => h(
            "button",
            { type: "button", "data-workspace-kind": "menu" },
            state.config.label
          )
        }
      );
    }
  });
  app.mount(host);
  return {
    update(nextConfig) {
      state.config = nextConfig;
    },
    destroy() {
      app.unmount();
    }
  };
}
