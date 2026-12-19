/** Callback invoked when a menu item is activated. */
export type MenuAction = (
  data?: unknown,
  file?: File,
  checked?: boolean
) => void;

export type OverlayTheme = "none" | "default" | "glass";
export type OverlaySize = "small" | "normal" | "large";
export type OverlayColorScheme = "auto" | "light" | "dark";

export type MenuTheme = OverlayTheme;
export type MenuSize = OverlaySize;
export type ColorScheme = OverlayColorScheme;

/** Appearance options shared by overlay primitives. */
export interface OverlayAppearanceOptions {
  /** Visual theme selected by `data-jscm-theme`; default: `default`. */
  theme?: OverlayTheme;
  /** Control size. Default: `normal`. */
  size?: OverlaySize;
  /** Light / dark / system. Default: `auto`. */
  colorScheme?: OverlayColorScheme;
  /** CSS border radius. Defaults to the size's radius. */
  radius?: string;
  /** CSS inner spacing of the overlay surface. */
  padding?: string;
  /** CSS outer spacing of the overlay surface. */
  margin?: string;
}

export interface LayoutOptions {
  /** CSS inner spacing, for example "0.75rem 1rem". */
  padding?: string;
  /** CSS outer spacing, for example "0.5rem 0". */
  margin?: string;
  /** Draw a themed border on one edge or all edges. */
  border?: "top" | "right" | "bottom" | "left" | "all";
  /** Additional class names for host styling. */
  className?: string;
  /** Visual settings for this element. They do not change the menu or the workspace. */
  appearance?: ElementAppearance;
  /** Fill remaining space along the parent's flex axis. */
  grow?: boolean;
  /** Scroll overflowing content within the available height. */
  scroll?: boolean;
}

export interface LayoutElement extends HTMLDivElement {
  /** Dispose managed children and mounted content, then remove the element. */
  destroy(): void;
}

export type SerializableContent = string | { html: string };
export type ContentMount = (host: HTMLElement) => void | (() => void);
export type ExternalContent = SerializableContent | Node | ContentMount;

export interface RowOptions extends LayoutOptions {
  /** Use a responsive CSS grid with this many columns instead of flex. */
  columns?: number;
}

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
  /** Show the accessible label beside the icon. Defaults to false. */
  showLabel?: boolean;
  /** Defaults to "right". */
  position?: "left" | "right";
  disabled?: boolean;
  /** Request closing the owning overlay after activation; defaults to false. */
  closeOnActivate?: boolean;
}

export interface MenuInlineAction extends PublicMenuInlineAction {
  action?: (data?: unknown) => void;
}

/** A decorative icon or a named interactive icon. */
export type PublicRowIcon = PublicMenuInlineAction | {
  icon: string | MenuIcon;
  position?: "left" | "right";
  name?: never;
};

export type RowIcon = MenuInlineAction | Exclude<PublicRowIcon, PublicMenuInlineAction>;

/** A non-hierarchical content row shared by overlay primitives. */
export interface ContentRow extends RowOptions {
  label: string;
  detail?: string;
  icon?: string | MenuIcon;
  shortcut?: string;
  badge?: MenuBadge;
  icons?: RowIcon[];
  inlineActions?: MenuInlineAction[];
  /** Optional children in the same flex row, not a submenu. */
  items?: ContentItem[];
  /** Strings are text; HTML is sanitized. Functions are trusted application code. */
  content?: ExternalContent;
}

export interface ContentBlock extends LayoutOptions {
  type: "block";
  items?: ContentItem[];
  lines?: number;
  content?: ExternalContent;
}

export type ContentItem =
  | (ContentRow & { type?: never })
  | ContentBlock
  | MenuHeading
  | MenuSeparator;

interface MenuItemBase extends ContentRow {
  /** When true the item is not clickable. */
  disabled?: boolean;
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
  appearance?: ElementAppearance;
}

/** Wraps any menu items. `lines` limits how many rows stay visible. */
export interface MenuBlock {
  type: "block";
  appearance?: ElementAppearance;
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
  appearance?: ElementAppearance;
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

/** Visual overrides shared by menus, items, submenus and overlay surfaces. */
export interface MenuItemStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  /** CSS background color for the surface. Empty keeps the theme default. */
  background?: string;
  /** Opacity for `background` (0–1). Applies even when color is unset. */
  backgroundOpacity?: number;
  /** Surface backdrop blur length (for example `18px`). */
  backgroundBlur?: string;
  /** CSS border and separator color. */
  borderColor?: string;
  /** Opacity for `borderColor` (0–1). */
  borderColorOpacity?: number;
  /** Optional blur length associated with the border color config. */
  borderColorBlur?: string;
  /** Surface border width in pixels. Zero removes the border. */
  borderWidth?: number;
  /** Default CSS background color for notification badges. */
  badgeBackground?: string;
  /** Opacity for `badgeBackground` (0–1). */
  badgeBackgroundOpacity?: number;
  /** Optional blur length associated with the badge background config. */
  badgeBackgroundBlur?: string;
  /** Default CSS text color for notification badges. */
  badgeColor?: string;
  /** Opacity for `badgeColor` (0–1). */
  badgeColorOpacity?: number;
  /** Optional blur length associated with the badge color config. */
  badgeColorBlur?: string;
  /** CSS color for items in their normal state. */
  color?: string;
  /** Opacity for `color` (0–1). */
  colorOpacity?: number;
  /** Optional blur length associated with the text color config. */
  colorBlur?: string;
  /** CSS background color for hovered or active items. */
  hoverBackground?: string;
  /** Opacity for `hoverBackground` (0–1). */
  hoverBackgroundOpacity?: number;
  /** Surface blur length for hovered or active item fills. */
  hoverBackgroundBlur?: string;
  /** CSS text color for hovered or active items. */
  hoverColor?: string;
  /** Opacity for `hoverColor` (0–1). */
  hoverColorOpacity?: number;
  /** Optional blur length associated with the hover text color config. */
  hoverColorBlur?: string;
}

/** Appearance stored on one element: a row, heading, block or separator. */
export interface ElementAppearance {
  theme?: OverlayTheme;
  size?: OverlaySize;
  radius?: string;
  /** CSS inner spacing, for example "0.75rem 1rem". */
  padding?: string;
  /** CSS outer spacing, for example "0.5rem 0". */
  margin?: string;
  wrapLabels?: boolean;
  closeOnMouseLeave?: boolean;
  style?: MenuItemStyle;
}

export interface ContextMenuOptions extends OverlayAppearanceOptions {
  /** Extra class names merged over the defaults. */
  classNames?: Partial<ContextMenuClassNames>;
  /** Show item shortcut hints; default: false. */
  showShortcuts?: boolean;
  /** Wrap titles and subtitles instead of truncating them; default: false. */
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
  /** Close when focus leaves the root menu. Default: true. */
  closeOnBlur?: boolean;
  /** Close on pointerdown outside the menu and its trigger. Default: false. */
  closeOnOutside?: boolean;
  /** Host element for the menu DOM. Default: `document.body`. */
  mount?: HTMLElement;
  /** Ordered placements used for cursor and anchored menus. */
  position?: TooltipPosition | readonly TooltipPosition[];
  /** Called after the menu's open state changes. */
  onOpenChange?: (open: boolean) => void;
}

export interface DropdownMenuOptions extends Omit<
  ContextMenuOptions,
  "closeOnBlur" | "closeOnMouseLeave" | "closeOnOutside"
> {
  /** Gap between the dropdown menu and its trigger, in pixels. Default: 0. */
  offset?: number;
}

export type TooltipPosition =
  | "top"
  | "top-left"
  | "top-right"
  | "bottom"
  | "bottom-left"
  | "bottom-right"
  | "left"
  | "left-top"
  | "left-bottom"
  | "right"
  | "right-top"
  | "right-bottom";

export type OverlayMode = "shared" | "instance";

export interface ContextMenuOpenOptions {
  /** Trigger associated with the opened menu. */
  target?: HTMLElement;
  /** Source configuration included in `jscm:menu-select`. */
  menu?: unknown;
  /** Per-open placement priority. */
  position?: readonly TooltipPosition[];
}

export type ContextMenuDefinition =
  | MenuItemsResult
  | ((target: HTMLElement, event: MouseEvent) => MenuItemsResult | Promise<MenuItemsResult>);

export interface ContextMenuDiscoveryOptions extends ContextMenuOptions {
  /** Named configurations; values can be items, results, or dynamic factories. */
  menus?: Readonly<Record<string, ContextMenuDefinition>>;
  /** Resolve a menu key when it is not present in `menus`. */
  getMenu?: (
    target: HTMLElement,
    key: string,
    event: MouseEvent
  ) => ContextMenuDefinition | undefined;
  /** Resolve action identifiers found in inline JSON menu definitions. */
  actions?: Readonly<Record<string, MenuAction>>;
  /** Delay before opening a discovered menu on touch. Default: 500 ms. */
  longPressMs?: number | false;
}

export interface ContextMenuDiscovery {
  /** Remove a target's instance menu without stopping discovery. */
  remove(target: HTMLElement): void;
  destroy(): void;
}

export interface TooltipOptions extends OverlayAppearanceOptions {
  /** Delay before showing the tooltip, in milliseconds. Default: 500. */
  delay?: number;
  /** Gap between the tooltip and its target, in pixels. Default: 8. */
  offset?: number;
  /** Ordered placements to try. Default: `["top", "bottom"]`. */
  position?: TooltipPosition | readonly TooltipPosition[];
  /** Wrap titles and subtitles instead of truncating them; default: false. */
  wrapLabels?: boolean;
  /** Visual overrides shared with menu item styling. */
  itemStyle?: MenuItemStyle;
}

export interface PopoverOptions extends OverlayAppearanceOptions {
  /** Accessible name for the non-modal dialog. */
  label: string;
  /** Gap between the popover and its trigger, in pixels. Default: 8. */
  offset?: number;
  /** Ordered placements. Default: bottom-left, top-left, bottom-right, top-right. */
  position?: TooltipPosition | readonly TooltipPosition[];
  /** Visual overrides for the popover surface. */
  itemStyle?: MenuItemStyle;
}

export interface HoverCardOptions extends PopoverOptions {
  /** Delay before opening on pointer hover. Defaults to 300 ms. */
  openDelay?: number;
  /** Delay before closing after pointer or focus leaves. Defaults to 150 ms. */
  closeDelay?: number;
}

export interface DialogOptions extends OverlayAppearanceOptions {
  /** Accessible name for the modal dialog. */
  label: string;
  /** Close when the backdrop is pressed. Defaults to false. */
  closeOnBackdrop?: boolean;
  /** Close on Escape. Defaults to true; false also protects underlying modals. */
  closeOnEscape?: boolean;
  /** Called after the open state changes. */
  onOpenChange?: (open: boolean) => void;
  /** Visual overrides for the dialog surface. */
  itemStyle?: MenuItemStyle;
}

export interface AlertDialogOptions extends Omit<
  DialogOptions,
  "label" | "closeOnBackdrop"
> {
  /** Visible heading and accessible name. */
  title: string;
  /** Plain-text explanation announced with the alert dialog. */
  description: string;
  /** Optional structured content between the explanation and action buttons. */
  content?: HTMLElement;
  /** Complete composition with data-jscm-action="cancel"/"confirm" buttons. */
  layout?: HTMLElement;
  /** Label for the non-destructive dismissal button. */
  cancelLabel: string;
  /** Label for the confirmation button. */
  confirmLabel: string;
  /** Synchronous action invoked by the confirmation button. */
  onConfirm: () => void;
}

export type DrawerSide = "left" | "right" | "bottom";

export interface DrawerOptions extends DialogOptions {
  /** Viewport edge for the panel. Defaults to `right`. */
  side?: DrawerSide;
}

export interface LightboxOptions extends DialogOptions {
  /** Omit the built-in close control when the composition supplies its own. */
  closeButton?: boolean;
  /** Accessible name for the close button. */
  closeLabel?: string;
}

export type ToastPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export type ToastLevel = "info" | "success" | "warning" | "error";

export interface ToastOptions extends OverlayAppearanceOptions {
  /** Automatically dismiss after this many milliseconds. Zero disables it. */
  duration?: number;
  /** Screen corner or edge for this toast. Defaults to `bottom-right`. */
  position?: ToastPosition;
  /** Announcement priority. Alerts persist unless a duration is specified. */
  role?: "status" | "alert";
  /** Accessible name for the dismiss button. */
  closeLabel?: string;
  /** Optional semantic accent; announcement priority remains controlled by role. */
  level?: ToastLevel;
  /** Show the remaining auto-dismiss time. Persistent messages have no bar. */
  progress?: boolean;
  /**
   * Progress-bar color, independent from `level` accent (border/icon).
   * Omit to reuse the level accent, or `currentColor` when no level is set.
   */
  progressColor?: string;
  /** Visual overrides for the toast surface. */
  itemStyle?: MenuItemStyle;
}

export interface SnackbarAction {
  /** Visible label for the action button. */
  label: string;
  /** Synchronous callback invoked when the action is pressed. */
  onAction: () => void;
}

export interface SnackbarOptions extends Omit<ToastOptions, "role"> {
  /** Optional action displayed beside the message. */
  action?: SnackbarAction;
}

export type TooltipAction = PublicMenuInlineAction;

export interface TooltipDiscoveryOptions extends TooltipOptions {
  /** Resolve plain text or a structured content row for a target. */
  getContent?: (target: HTMLElement) => string | ContentRow;
  /** Actions rendered beside a discovered tooltip. */
  getActions?: (target: HTMLElement) => TooltipAction[];
}

export interface TooltipDiscovery {
  /** Remove a target's pending or open tooltip without stopping discovery. */
  remove(target: HTMLElement): void;
  destroy(): void;
}

export type MoveBounds = "viewport" | HTMLElement;

export interface MoveOptions {
  /** Element users drag or focus to move the overlay. Defaults to the overlay. */
  handle?: HTMLElement;
  /** Viewport or containing element that constrains movement. */
  bounds?: MoveBounds;
  /** Keyboard movement in pixels. Defaults to 10. */
  step?: number;
}

export interface MoveInteraction {
  /** Remove listeners and restore styles and accessibility attributes. */
  destroy(): void;
}

export interface Tooltip {
  readonly element: HTMLElement;
  setTheme(theme: OverlayTheme): void;
  setSize(size: OverlaySize): void;
  setColorScheme(scheme: OverlayColorScheme): void;
  setRadius(radius?: string): void;
  destroy(): void;
}

export interface Popover {
  readonly element: HTMLElement;
  open(): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
  setTheme(theme: OverlayTheme): void;
  setSize(size: OverlaySize): void;
  setColorScheme(scheme: OverlayColorScheme): void;
  setRadius(radius?: string): void;
  destroy(): void;
}

export type HoverCard = Popover;

export interface Dialog {
  readonly element: HTMLElement;
  open(): void;
  close(): void;
  isOpen(): boolean;
  setTheme(theme: OverlayTheme): void;
  setSize(size: OverlaySize): void;
  setColorScheme(scheme: OverlayColorScheme): void;
  setRadius(radius?: string): void;
  destroy(): void;
}

export interface Lightbox extends Dialog {
  readonly closeButton: HTMLButtonElement;
}

export interface AlertDialog extends Dialog {
  readonly cancelButton: HTMLButtonElement;
  readonly confirmButton: HTMLButtonElement;
}

export type Drawer = Dialog;

export interface Toast {
  readonly element: HTMLElement;
  close(): void;
  destroy(): void;
  isOpen(): boolean;
  setTheme(theme: OverlayTheme): void;
  setSize(size: OverlaySize): void;
  setColorScheme(scheme: OverlayColorScheme): void;
  setRadius(radius?: string): void;
}

export interface Snackbar extends Toast {
  readonly actionButton?: HTMLButtonElement;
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
  open(
    event: MouseEvent,
    items: MenuItemsResult | Promise<MenuItemsResult>,
    data?: unknown,
    options?: ContextMenuOpenOptions
  ): void;
  close(): void;
  destroy(): void;
  isOpen(): boolean;
  setTheme(theme: OverlayTheme): void;
  setSize(size: OverlaySize): void;
  /** Set a CSS border radius, or omit it to restore the size's default. */
  setRadius(radius?: string): void;
  setColorScheme(scheme: OverlayColorScheme): void;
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

export interface DropdownMenu {
  readonly element: HTMLElement;
  close(): void;
  isOpen(): boolean;
  setTheme(theme: OverlayTheme): void;
  setSize(size: OverlaySize): void;
  setRadius(radius?: string): void;
  setColorScheme(scheme: OverlayColorScheme): void;
  destroy(): void;
}

/** Overlay opened when a menu or content item is activated. */
export interface PublicItemTrigger {
  kind: string;
  options?: Record<string, unknown>;
  items?: PublicMenuItem[];
}

interface PublicMenuItemBase extends LayoutOptions {
  label: string;
  icon?: string | MenuIcon;
  disabled?: boolean;
  shortcut?: string;
  badge?: MenuBadge;
  icons?: PublicRowIcon[];
  inlineActions?: PublicMenuInlineAction[];
  /** Muted second line under the label. */
  detail?: string;
  /** Draw the label as a destructive action. */
  danger?: boolean;
  /** Serializable external content for content-mode builders. */
  content?: SerializableContent;
  /** Embedded overlay opened when this item is activated. */
  trigger?: PublicItemTrigger;
}

export interface PublicMenuActionItem extends PublicMenuItemBase {
  type?: never;
  input?: boolean;
  subMenu?: PublicMenuItem[];
  /** Content-mode children, laid out inline instead of opening a submenu. */
  items?: PublicMenuItem[];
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
  appearance?: ElementAppearance;
}

/** Wraps any menu items. `lines` limits how many rows stay visible. */
export interface PublicMenuBlock extends LayoutOptions {
  type: "block";
  items?: PublicMenuItem[];
  /** Maximum number of visible rows. An integer greater than or equal to 1. */
  lines?: number;
  /** Stable id used by the builder; stripped from runtime configs if unused. */
  id?: string;
  content?: SerializableContent;
}

export interface PublicMenuHeading {
  type: "heading";
  label: string;
  /** Stable id used by the builder; stripped from runtime configs if unused. */
  id?: string;
  appearance?: ElementAppearance;
}

export type PublicMenuItem =
  | PublicMenuActionItem
  | PublicMenuCheckboxItem
  | PublicMenuRadioItem
  | PublicMenuHeading
  | PublicMenuSeparator
  | PublicMenuBlock;

export type PublicContentRow = Omit<
  PublicMenuActionItem,
  "subMenu" | "href" | "target" | "input" | "disabled" | "danger" | "items"
> & { items?: PublicContentItem[] };

export interface PublicContentBlock extends Omit<PublicMenuBlock, "items"> {
  items?: PublicContentItem[];
}

export type PublicContentItem =
  | PublicContentRow
  | PublicContentBlock
  | PublicMenuHeading
  | PublicMenuSeparator;
