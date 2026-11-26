/** Callback invoked when a menu item is activated. */
export type MenuAction = (
  data?: unknown,
  file?: File,
  checked?: boolean
) => void;

export type MenuTheme = "default" | "line";
export type MenuSize = "small" | "normal" | "large";
export type ColorScheme = "auto" | "light" | "dark";

/**
 * Icon descriptor, same idea as js-dynamic-form `CheckboxIcon`.
 * Prefer a Unicode/HTML symbol in `text` by default. Optional `class`
 * lets the host page plug Material Symbols, Font Awesome, etc.
 */
export interface MenuIcon {
  class?: string;
  text?: string;
}

/** A notification dot or a badge with text. */
export interface MenuBadge {
  /** Omit or leave empty for a dot. Zero is displayed. */
  text?: string | number;
  /** CSS text color for a badge. */
  color?: string;
  /** CSS background color for a badge or dot. */
  backgroundColor?: string;
  /** Accessible description; defaults to "Notification" and the text. */
  ariaLabel?: string;
}

interface MenuItemBase {
  /** Visible label. */
  label: string;
  /** Icon shown before the label. */
  icon?: string | MenuIcon;
  /** When true the item is not clickable. */
  disabled?: boolean;
  /** Optional shortcut hint displayed beside the label. */
  shortcut?: string;
  /** Optional notification indicator. */
  badge?: MenuBadge;
  /** Preferred action handler. */
  action?: MenuAction;
  /** Legacy Octolo name for `action`. */
  function?: MenuAction;
}

export interface MenuActionItem extends MenuItemBase {
  type?: never;
  /** Nested items; opens a submenu on hover. */
  subMenu?: MenuItem[];
  /**
   * When true, activating the item opens a hidden file input.
   * The action then receives `(data, file)`.
   */
  input?: boolean;
}

export interface MenuCheckboxItem extends MenuItemBase {
  type: "checkbox";
  checked: boolean;
}

export interface MenuRadioItem extends MenuItemBase {
  type: "radio";
  checked: boolean;
  radioGroup: string;
}

export interface MenuSeparator {
  type: "separator";
}

export type MenuItem =
  | MenuActionItem
  | MenuCheckboxItem
  | MenuRadioItem
  | MenuSeparator;

export interface ContextMenuClassNames {
  root: string;
  sub: string;
  hasSub: string;
  active: string;
  item: string;
  disabled: string;
  icon: string;
  label: string;
  subIndicator: string;
  separator: string;
}

/** Visual overrides shared by all menu items and submenus. */
export interface MenuItemStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  /** CSS color for items in their normal state. */
  color?: string;
  /** CSS background color for hovered or active items. */
  hoverBackground?: string;
  /** CSS text color for hovered or active items. */
  hoverColor?: string;
}

export interface ContextMenuOptions {
  /** Extra class names merged over the defaults. */
  classNames?: Partial<ContextMenuClassNames>;
  /** Show item shortcut hints; default: false. */
  showShortcuts?: boolean;
  /** Wrap labels instead of truncating them; default: false. */
  wrapLabels?: boolean;
  /** Optional visual overrides for all items. */
  itemStyle?: MenuItemStyle;
  /**
   * Optional CSS class applied to every icon element
   * (in addition to each item’s own `icon.class`).
   * No default: icons are Unicode symbols unless the host opts in.
   */
  iconClass?: string;
  /** Close when the pointer leaves the root menu. Default: true. */
  closeOnMouseLeave?: boolean;
  /** Host element for the menu DOM. Default: `document.body`. */
  mount?: HTMLElement;
  /** Visual theme selected by `data-jscm-theme`; default: `default`. */
  theme?: MenuTheme;
  /** Control size. Default: `normal`. */
  size?: MenuSize;
  /** Light / dark / system. Default: `auto`. */
  colorScheme?: ColorScheme;
}

export interface AttachOptions {
  /** DOM events that open the menu. Default: `["contextmenu"]`. */
  openEvents?: string[];
  /** DOM events on document that close the menu. Default: `["click"]`. */
  closeEvents?: string[];
  /** Prevent the browser default for open events. Default: true. */
  preventDefault?: boolean;
  /** Open on a touch long-press; set false to disable. Default: 500 ms. */
  longPressMs?: number | false;
}

export interface ContextMenu {
  readonly element: HTMLElement;
  open(event: MouseEvent, items: MenuItem[], data?: unknown): void;
  close(): void;
  destroy(): void;
  isOpen(): boolean;
  setTheme(theme: MenuTheme): void;
  setSize(size: MenuSize): void;
  setColorScheme(scheme: ColorScheme): void;
  /**
   * Bind open/close listeners on a target.
   * Returns an unbind function.
   */
  attach(
    target: HTMLElement,
    getItems: (event: MouseEvent) => MenuItem[] | { items: MenuItem[]; data?: unknown },
    options?: AttachOptions
  ): () => void;
}

interface PublicMenuItemBase {
  label: string;
  icon?: string | MenuIcon;
  disabled?: boolean;
  shortcut?: string;
  badge?: MenuBadge;
}

export interface PublicMenuActionItem extends PublicMenuItemBase {
  type?: never;
  input?: boolean;
  subMenu?: PublicMenuItem[];
  /** Stable id used by the builder; stripped from runtime configs if unused. */
  id?: string;
}

export interface PublicMenuCheckboxItem extends PublicMenuItemBase {
  type: "checkbox";
  checked: boolean;
  id?: string;
}

export interface PublicMenuRadioItem extends PublicMenuItemBase {
  type: "radio";
  checked: boolean;
  radioGroup: string;
  id?: string;
}

export interface PublicMenuSeparator {
  type: "separator";
  /** Stable id used by the builder; stripped from runtime configs if unused. */
  id?: string;
}

export type PublicMenuItem =
  | PublicMenuActionItem
  | PublicMenuCheckboxItem
  | PublicMenuRadioItem
  | PublicMenuSeparator;
