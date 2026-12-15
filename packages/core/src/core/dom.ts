import type {
  ContextMenuClassNames,
  MenuAction,
  MenuIcon,
  MenuItem,
  TooltipPosition
} from "../types.ts";
import { positionElement, rectAtPoint } from "./positioning.ts";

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

export function positionRoot(
  menu: HTMLElement,
  event: MouseEvent,
  anchor?: HTMLElement,
  offset = 0,
  positions?: readonly TooltipPosition[]
): void {
  if (anchor) {
    const fallback = positions ?? [
      "bottom-left",
      "bottom-right",
      "top-left",
      "top-right"
    ];
    positionElement(menu, anchor.getBoundingClientRect(), offset, fallback, {
      constrainHeight: true
    });
    return;
  }
  const fallback = positions ?? [
    "bottom-right",
    "top-right",
    "bottom-left",
    "top-left"
  ];
  if (
    event.clientX === 0 &&
    event.clientY === 0 &&
    event.target instanceof HTMLElement
  ) {
    const targetRect = event.target.getBoundingClientRect();
    positionElement(menu, rectAtPoint(targetRect.left, targetRect.bottom), 0, fallback);
  } else {
    positionElement(
      menu,
      rectAtPoint(event.clientX, Math.max(0, event.clientY - 5)),
      0,
      fallback
    );
  }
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
  const parent = subMenu.parentElement;
  if (!parent) return;
  const rtl = isRtlElement(subMenu);
  const positions = rtl
    ? ["left-top", "right-top"] as const
    : ["right-top", "left-top"] as const;
  positionElement(subMenu, parent.getBoundingClientRect(), 0, positions, {
    constrainHeight: true
  });
  subMenu.style.right = "auto";
}

export function positionSubMenu(subMenu: HTMLElement): void {
  subMenu.style.left = "0px";
  subMenu.style.right = "auto";
  subMenu.style.top = "0px";
  correctSubPosition(subMenu);
}
