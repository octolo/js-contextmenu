import type {
  ColorScheme,
  ContextMenu,
  ElementAppearance,
  MenuActionItem,
  MenuCheckboxItem,
  MenuItem,
  MenuItemStyle,
  MenuSize,
  MenuTheme,
  PublicItemTrigger,
  PublicMenuActionItem,
  PublicMenuBlock,
  PublicMenuCheckboxItem,
  PublicMenuHeading,
  PublicMenuItem,
  PublicMenuRadioItem,
  PublicMenuSeparator,
  PublicContentItem
} from "@octolo/js-contextmenu";

export type TriggerKind =
  | "toast"
  | "snackbar"
  | "dialog"
  | "alert-dialog"
  | "popover"
  | "drawer";

export interface EditableItemTrigger {
  id: string;
  kind: TriggerKind;
  options?: Record<string, unknown>;
  items: EditableItem[];
}

export interface EditableActionItem extends Omit<
  PublicMenuActionItem, "id" | "subMenu" | "items" | "trigger"
> {
  id: string;
  subMenu?: EditableItem[];
  items?: EditableItem[];
  trigger?: EditableItemTrigger;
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

export interface EditableCheckboxItem extends Omit<PublicMenuCheckboxItem, "id" | "trigger"> {
  id: string;
  trigger?: EditableItemTrigger;
}

export interface EditableRadioItem extends Omit<PublicMenuRadioItem, "id" | "trigger"> {
  id: string;
  trigger?: EditableItemTrigger;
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
  | EditableSeparator
  | EditableBlock;

export interface ContextMenuBuilderTheme {
  value: string;
  label: string;
}

/** Appearance edited on one element from the Options tab. */
export interface AppearanceOverrides {
  theme?: string;
  size?: string;
  radius?: string;
  wrapLabels?: boolean;
  closeOnMouseLeave?: boolean;
  itemStyle?: MenuItemStyle;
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
  /** When set, "+" opens this instead of the built-in new-item editor. */
  onAdd?: (ownerId: string) => void;
  /** Appearance of the component surface. It is not copied onto the first child. */
  rootAppearance?: ElementAppearance;
}

export type BuilderAddKind =
  | "action"
  | "submenu"
  | "checkbox"
  | "radio"
  | "heading"
  | "separator"
  | "block";

export interface ContextMenuBuilder {
  getItems(): PublicMenuItem[];
  /** Appearance stored on the component, separate from every child. */
  getRootAppearance(): ElementAppearance;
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
  /** Insert a new item under an owner id (`"root"` or a node id). */
  insertUnder(ownerId: string, kind: BuilderAddKind): void;
  /** Attach an embedded trigger overlay to an actionable item. */
  setTrigger(ownerId: string, kind: TriggerKind): void;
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
  PublicItemTrigger,
  PublicMenuActionItem,
  PublicMenuCheckboxItem,
  PublicMenuHeading,
  PublicMenuRadioItem,
  PublicMenuItem
};
