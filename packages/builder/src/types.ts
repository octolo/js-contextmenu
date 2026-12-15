import type {
  ColorScheme,
  ContextMenu,
  MenuActionItem,
  MenuCheckboxItem,
  MenuItem,
  MenuItemStyle,
  MenuSize,
  MenuTheme,
  PublicMenuActionItem,
  PublicMenuBlock,
  PublicMenuCheckboxItem,
  PublicMenuHeading,
  PublicMenuItem,
  PublicMenuRadioItem,
  PublicMenuSeparator,
  PublicContentItem
} from "@octolo/js-contextmenu";

export interface EditableActionItem extends Omit<PublicMenuActionItem, "id" | "subMenu" | "items"> {
  id: string;
  subMenu?: EditableItem[];
  items?: EditableItem[];
}

export interface EditableSeparator extends Omit<PublicMenuSeparator, "id"> {
  id: string;
}

export interface EditableBlock extends Omit<PublicMenuBlock, "id" | "items"> {
  id: string;
  items: EditableItem[];
}

export interface EditableHeading extends Omit<PublicMenuHeading, "id"> {
  id: string;
}

export interface EditableCheckboxItem extends Omit<PublicMenuCheckboxItem, "id"> {
  id: string;
}

export interface EditableRadioItem extends Omit<PublicMenuRadioItem, "id"> {
  id: string;
}

export type EditableItem =
  | EditableActionItem
  | EditableCheckboxItem
  | EditableRadioItem
  | EditableHeading
  | EditableSeparator
  | EditableBlock;
export type EditableCommand =
  | EditableActionItem
  | EditableCheckboxItem
  | EditableRadioItem
  | EditableHeading
  | EditableBlock;

export interface ContextMenuBuilderTheme {
  value: string;
  label: string;
}

export interface ContextMenuBuilderOptions {
  /** Create the internal preview; disable when an external playground owns it. */
  preview?: boolean;
  /** Edit one content row or a composition of rows/blocks without a menu preview. */
  contentMode?: "row" | "block";
  structureTitle?: string;
  structureTitleHref?: string;
  previewHint?: string;
  /** Add a click-triggered anchored dropdown to the preview. */
  previewDropdown?: { offset?: number };
  showShortcuts?: boolean;
  wrapLabels?: boolean;
  closeOnMouseLeave?: boolean;
  transformPreviewItems?: (items: MenuItem[], menu: ContextMenu) => MenuItem[];
  itemStyle?: MenuItemStyle;
  themes?: ContextMenuBuilderTheme[];
  theme?: MenuTheme | string;
  size?: MenuSize;
  radius?: string;
  colorScheme?: ColorScheme;
  onThemeChange?: (theme: string) => void;
  onColorSchemeChange?: (scheme: ColorScheme) => void;
  onSizeChange?: (size: MenuSize) => void;
  onRadiusChange?: (radius: string | undefined) => void;
  onItemStyleChange?: (style: MenuItemStyle) => void;
  onWrapLabelsChange?: (wrap: boolean) => void;
  onCloseOnMouseLeaveChange?: (close: boolean) => void;
}

export interface ContextMenuBuilder {
  getItems(): PublicMenuItem[];
  getItemStyle(): MenuItemStyle;
  getRadius(): string | undefined;
  getWrapLabels(): boolean;
  getCloseOnMouseLeave(): boolean;
  setItems(items: PublicMenuItem[]): void;
  setTheme(theme: MenuTheme | string): void;
  setSize(size: MenuSize): void;
  setRadius(radius?: string): void;
  setColorScheme(scheme: ColorScheme): void;
  setWrapLabels(wrap: boolean): void;
  setCloseOnMouseLeave(close: boolean): void;
  destroy(): void;
}

export interface ContentBuilder extends Omit<ContextMenuBuilder, "getItems" | "setItems"> {
  getItems(): PublicContentItem[];
  setItems(items: PublicContentItem[]): void;
}

export type {
  ColorScheme,
  MenuActionItem,
  MenuCheckboxItem,
  MenuItemStyle,
  MenuSize,
  MenuTheme,
  PublicMenuActionItem,
  PublicMenuCheckboxItem,
  PublicMenuHeading,
  PublicMenuRadioItem,
  PublicMenuItem
};
