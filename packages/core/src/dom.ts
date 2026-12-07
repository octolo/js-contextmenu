import type { ContextMenuClassNames, MenuAction, MenuIcon, MenuItem } from "./types.ts";

export const DEFAULT_CLASS_NAMES: ContextMenuClassNames = {
  root: "jscm-context-menu",
  sub: "jscm-sub-menu",
  hasSub: "jscm-has-sub-menu",
  active: "jscm-is-active",
  item: "jscm-item",
  disabled: "jscm-is-disabled",
  icon: "jscm-icon",
  label: "jscm-label",
  heading: "jscm-heading",
  custom: "jscm-custom",
  subIndicator: "jscm-sub-indicator",
  separator: "jscm-separator"
};

export function mergeClassNames(
  overrides?: Partial<ContextMenuClassNames>
): ContextMenuClassNames {
  if (!overrides) return { ...DEFAULT_CLASS_NAMES };
  return { ...DEFAULT_CLASS_NAMES, ...overrides };
}

export function resolveAction(item: MenuItem): MenuAction | undefined {
  if (
    item.type === "separator" ||
    item.type === "heading" ||
    item.type === "custom" ||
    item.type === "block"
  ) return undefined;
  return item.action ?? item.function;
}

/** Normalize `icon` string | { class, text } for rendering. */
export function resolveIcon(
  icon: string | MenuIcon | undefined,
  globalClass?: string
): { className: string; text: string } | null {
  if (icon == null || icon === "") return null;
  if (typeof icon === "string") {
    return { className: globalClass ?? "", text: icon };
  }
  const text = icon.text ?? "";
  const className = [globalClass, icon.class].filter(Boolean).join(" ");
  if (!text && !icon.class) return null;
  return { className, text };
}

export function iconPreview(icon: string | MenuIcon | undefined): string {
  if (icon == null || icon === "") return "";
  if (typeof icon === "string") return icon;
  return icon.text ?? "";
}

export function escapeText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function correctRootPosition(menu: HTMLElement): void {
  const rect = menu.getBoundingClientRect();
  let left = Number.parseFloat(menu.style.left) || 0;
  let top = Number.parseFloat(menu.style.top) || 0;
  if (rect.right > window.innerWidth) {
    left -= rect.right - window.innerWidth + 1;
  }
  if (rect.bottom > window.innerHeight) {
    top -= rect.bottom - window.innerHeight + 1;
  }
  if (left < 0) left = 0;
  if (top < 0) top = 0;
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

export function positionRoot(
  menu: HTMLElement,
  event: MouseEvent,
  anchor?: HTMLElement,
  offset = 0
): void {
  if (anchor) {
    positionAnchor(menu, anchor, offset, "below");
    return;
  }
  menu.style.removeProperty("--jscm-available-height");
  if (
    event.clientX === 0 &&
    event.clientY === 0 &&
    event.target instanceof HTMLElement
  ) {
    const targetRect = event.target.getBoundingClientRect();
    menu.style.left = `${targetRect.left}px`;
    menu.style.top = `${targetRect.bottom}px`;
  } else {
    menu.style.left = `${event.clientX}px`;
    menu.style.top = `${Math.max(0, event.clientY - 5)}px`;
  }
  correctRootPosition(menu);
}

export function positionAnchor(
  element: HTMLElement,
  anchor: HTMLElement,
  offset: number,
  preferred: "above" | "below"
): "above" | "below" {
  element.style.removeProperty("--jscm-available-height");
  const targetRect = anchor.getBoundingClientRect();
  const rect = element.getBoundingClientRect();
  const below = Math.max(0, window.innerHeight - targetRect.bottom - offset);
  const above = Math.max(0, targetRect.top - offset);
  const openAbove = preferred === "above"
    ? !(rect.height > above && below > above)
    : rect.height > below && above > below;
  const available = openAbove ? above : below;
  const height = Math.min(rect.height, available);
  let left = targetRect.left;
  if (left + rect.width > window.innerWidth) left = targetRect.right - rect.width;
  left = Math.max(0, Math.min(left, window.innerWidth - rect.width));
  let top = openAbove ? targetRect.top - offset - height : targetRect.bottom + offset;
  if (preferred === "above") top = Math.max(0, Math.min(top, window.innerHeight - height));
  element.style.left = `${left}px`;
  element.style.top = `${top}px`;
  element.style.setProperty("--jscm-available-height", `${available}px`);
  return openAbove ? "above" : "below";
}

export function isRtlElement(element: HTMLElement): boolean {
  const view = element.ownerDocument?.defaultView;
  if (!view || typeof view.getComputedStyle !== "function") return false;
  try {
    return view.getComputedStyle(element).direction === "rtl";
  } catch {
    return false;
  }
}

export function correctSubPosition(subMenu: HTMLElement): void {
  const rect = subMenu.getBoundingClientRect();
  const parent = subMenu.parentElement;
  if (!parent) return;
  const parentRect = parent.getBoundingClientRect();
  const rtl = isRtlElement(subMenu);
  const fitsForward = rtl
    ? parentRect.left - rect.width >= 0
    : parentRect.right + rect.width <= window.innerWidth;
  const left = fitsForward
    ? rtl
      ? parentRect.left - rect.width
      : parentRect.right
    : rtl
      ? Math.min(parentRect.right, Math.max(0, window.innerWidth - rect.width))
      : Math.max(0, parentRect.left - rect.width);
  const top = Math.min(
    Math.max(0, parentRect.top),
    Math.max(0, window.innerHeight - rect.height)
  );
  subMenu.style.left = `${left}px`;
  subMenu.style.right = "auto";
  subMenu.style.top = `${top}px`;
}

export function positionSubMenu(subMenu: HTMLElement): void {
  subMenu.style.left = "0px";
  subMenu.style.right = "auto";
  subMenu.style.top = "0px";
  correctSubPosition(subMenu);
}
