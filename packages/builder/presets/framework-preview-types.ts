import type {
  ContextMenuOptions,
  MenuItem
} from "@octolo/js-contextmenu";

export interface FrameworkMenuPreviewConfig {
  items: MenuItem[];
  options: ContextMenuOptions;
  openEvents: string[];
  label: string;
}

export interface FrameworkPreviewController {
  update(config: FrameworkMenuPreviewConfig): void;
  destroy(): void;
}
