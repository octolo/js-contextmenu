import { createRoot } from "react-dom/client";
import {
  ContextMenuTrigger
} from "../../react/src/index.tsx";
import type {
  FrameworkMenuPreviewConfig,
  FrameworkPreviewController
} from "./framework-preview-types.ts";

function renderPreview(config: FrameworkMenuPreviewConfig) {
  return (
    <ContextMenuTrigger
      className="demo-framework-trigger"
      items={config.items}
      options={config.options}
      openEvents={config.openEvents}
    >
      <button type="button">{config.label}</button>
    </ContextMenuTrigger>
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
