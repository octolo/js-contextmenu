import { createElement } from "react";
import { createRoot } from "react-dom/client";
import {
  ContextMenuTrigger
} from "../../react/src/index.tsx";
import type {
  FrameworkMenuPreviewConfig,
  FrameworkPreviewController
} from "./framework-preview-types.ts";

function renderPreview(config: FrameworkMenuPreviewConfig) {
  return createElement(
    ContextMenuTrigger,
    {
      className: "demo-framework-trigger",
      items: config.items,
      options: config.options,
      openEvents: config.openEvents
    },
    createElement(
      "button",
      { type: "button", "data-workspace-kind": "menu" },
      config.label
    )
  );
}

export function mountPreview(
  host: HTMLElement,
  config: FrameworkMenuPreviewConfig
): FrameworkPreviewController {
  const root = createRoot(host);
  root.render(renderPreview(config));
  return {
    update(nextConfig) {
      root.render(renderPreview(nextConfig));
    },
    destroy() {
      root.unmount();
    }
  };
}
