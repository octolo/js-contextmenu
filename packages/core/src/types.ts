/** Callback invoked when a menu item is activated. */
export type MenuAction = (
  data?: unknown,
  file?: File,
  checked?: boolean
) => void;

export type MenuTheme = "default" | "glass";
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

/** An independent icon action on a menu row. */
export interface PublicMenuInlineAction {
  /** Identifier included in the action event. */
  name: string;
  /** Accessible name and tooltip. */
  label: string;
  icon: string | MenuIcon;
  /** Defaults to "right". */
  position?: "left" | "right";
  disabled?: boolean;
  /** Close the menu after activation; defaults to false. */
  closeOnActivate?: boolean;
}

export interface MenuInlineAction extends PublicMenuInlineAction {
  action?: (data?: unknown) => void;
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
  /** Independent icon actions displayed alongside the label. */
  inlineActions?: MenuInlineAction[];
  /** Muted second line under the label. */
  detail?: string;
  /** Draw the label as a destructive action. */
  danger?: boolean;
  /** Preferred action handler. */
  action?: MenuAction;
  /** Legacy Octolo name for `action`. */
  function?: MenuAction;
}

/** Items supplied when a menu or submenu opens. */
export type MenuItemsResult = MenuItem[] | { items: MenuItem[]; data?: unknown };

/** Loads submenu items the first time that submenu opens. */
export type MenuSubMenuLoader = (data?: unknown) => MenuItem[] | Promise<MenuItem[]>;

export interface MenuActionItem extends MenuItemBase {
  type?: never;
  /**
   * Nested items, or a loader called the first time the submenu opens.
   * Opens on hover, click and keyboard.
   */
  subMenu?: MenuItem[] | MenuSubMenuLoader;
  /**
   * When true, activating the item opens a hidden file input.
   * The action then receives `(data, file)`.
   */
  input?: boolean;
  /** Navigate here when the item is activated. `javascript:` URLs are ignored. */
  href?: string;
  /** Browsing context for `href`. `_blank` opens a new tab. */
  target?: string;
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

/** Wraps any menu items. `lines` limits how many rows stay visible. */
export interface MenuBlock {
  type: "block";
  items?: MenuItem[];
  /**
   * Maximum number of visible rows. Further rows scroll inside the block.
   * An integer greater than or equal to 1.
   */
  lines?: number;
}

export interface MenuHeading {
  type: "heading";
  /** Visible, non-interactive section title. */
  label: string;
}

export interface MenuCustomItem {
  type: "custom";
  /**
   * Mount content into the item. Return a cleanup callback for resources that
   * should be released when the menu closes or is rendered again.
   */
  render: (container: HTMLElement, data?: unknown) => void | (() => void);
}

export type MenuItem =
  | MenuActionItem
  | MenuCheckboxItem
  | MenuRadioItem
  | MenuCustomItem
  | MenuHeading
  | MenuSeparator
  | MenuBlock;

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
  heading?: string;
  custom?: string;
}

/** Visual overrides shared by menus, items and submenus. */
export interface MenuItemStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  /** CSS background color for menus and submenus. */
  background?: string;
  /** CSS border and separator color for menus and submenus. */
  borderColor?: string;
  /** Default CSS background color for notification badges. */
  badgeBackground?: string;
  /** Default CSS text color for notification badges. */
  badgeColor?: string;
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
  /** CSS border radius for menus and submenus. Defaults to the size's radius. */
  radius?: string;
  /** Light / dark / system. Default: `auto`. */
  colorScheme?: ColorScheme;
}

export type TooltipPosition = "top" | "bottom" | "left" | "right";

export interface TooltipOptions {
  /** Delay before showing the tooltip, in milliseconds. Default: 500. */
  delay?: number;
  /** Gap between the tooltip and its target, in pixels. Default: 8. */
  offset?: number;
  /** Preferred side of the target. Default: `top`. */
  position?: TooltipPosition;
  theme?: MenuTheme;
  size?: MenuSize;
  colorScheme?: ColorScheme;
  /** CSS border radius. Defaults to the size's radius. */
  radius?: string;
  /** Visual overrides shared with menu item styling. */
  itemStyle?: Pick<MenuItemStyle, "background" | "borderColor" | "color" | "bold" | "italic" | "underline">;
}

export interface Tooltip {
  readonly element: HTMLElement;
  setTheme(theme: MenuTheme): void;
  setSize(size: MenuSize): void;
  setColorScheme(scheme: ColorScheme): void;
  setRadius(radius?: string): void;
  destroy(): void;
}

export interface AttachOptions {
  /** DOM events that open the menu. Default: `["contextmenu"]`. */
  openEvents?: string[];
  /** Position at the event or relative to the attached element. Default: `event`. */
  position?: "event" | "anchor";
  /** Gap in pixels between the attached element and an anchored menu. Default: 0. */
  offset?: number;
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
  /** Set a CSS border radius, or omit it to restore the size's default. */
  setRadius(radius?: string): void;
  setColorScheme(scheme: ColorScheme): void;
  /**
   * Bind open/close listeners on a target.
   * Returns an unbind function.
   */
  attach(
    target: HTMLElement,
    getItems: (event: MouseEvent) => MenuItemsResult | Promise<MenuItemsResult>,
    options?: AttachOptions
  ): () => void;
}

interface PublicMenuItemBase {
  label: string;
  icon?: string | MenuIcon;
  disabled?: boolean;
  shortcut?: string;
  badge?: MenuBadge;
  inlineActions?: PublicMenuInlineAction[];
  /** Muted second line under the label. */
  detail?: string;
  /** Draw the label as a destructive action. */
  danger?: boolean;
}

export interface PublicMenuActionItem extends PublicMenuItemBase {
  type?: never;
  input?: boolean;
  subMenu?: PublicMenuItem[];
  /** Navigate here when the item is activated. `javascript:` URLs are ignored. */
  href?: string;
  /** Browsing context for `href`. `_blank` opens a new tab. */
  target?: string;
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

/** Wraps any menu items. `lines` limits how many rows stay visible. */
export interface PublicMenuBlock {
  type: "block";
  items?: PublicMenuItem[];
  /** Maximum number of visible rows. An integer greater than or equal to 1. */
  lines?: number;
  /** Stable id used by the builder; stripped from runtime configs if unused. */
  id?: string;
}

export interface PublicMenuHeading {
  type: "heading";
  label: string;
  /** Stable id used by the builder; stripped from runtime configs if unused. */
  id?: string;
}

export type PublicMenuItem =
  | PublicMenuActionItem
  | PublicMenuCheckboxItem
  | PublicMenuRadioItem
  | PublicMenuHeading
  | PublicMenuSeparator
  | PublicMenuBlock;
