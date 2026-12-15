import { createContextMenu } from "./menu.ts";
import type {
  ContextMenuDefinition,
  DropdownMenu,
  DropdownMenuOptions
} from "../../types.ts";

let nextId = 0;

export function createDropdownMenu(
  trigger: HTMLElement,
  items: ContextMenuDefinition,
  options: DropdownMenuOptions = {}
): DropdownMenu {
  const { offset = 0, onOpenChange, ...menuOptions } = options;
  if (!Number.isFinite(offset) || offset < 0) {
    throw new TypeError("Dropdown menu offset must be a non-negative finite number");
  }

  const doc = trigger.ownerDocument;
  if (typeof document === "undefined" || doc !== document) {
    throw new TypeError("Dropdown menu trigger must use the current document");
  }
  const previousHasPopup = trigger.getAttribute("aria-haspopup");
  const previousExpanded = trigger.getAttribute("aria-expanded");
  const previousControls = trigger.getAttribute("aria-controls");
  const reservedControlIds = new Set(
    (previousControls ?? "").split(/\s+/).filter(Boolean)
  );
  let menuElement: HTMLElement | undefined;
  let closeMenu: (() => void) | undefined;
  const onDocumentFocusIn = (event: FocusEvent): void => {
    const path = event.composedPath();
    if (path.includes(trigger) || (menuElement && path.includes(menuElement))) return;
    closeMenu?.();
  };
  const menu = createContextMenu({
    ...menuOptions,
    closeOnBlur: false,
    closeOnMouseLeave: false,
    closeOnOutside: true,
    onOpenChange(open) {
      if (open) doc.addEventListener("focusin", onDocumentFocusIn);
      else doc.removeEventListener("focusin", onDocumentFocusIn);
      trigger.setAttribute("aria-expanded", String(open));
      onOpenChange?.(open);
    }
  });
  menuElement = menu.element;
  closeMenu = () => menu.close();

  do {
    nextId += 1;
    menu.element.id = `jscm-dropdown-menu-${nextId}`;
  } while (doc.getElementById(menu.element.id) !== menu.element ||
    reservedControlIds.has(menu.element.id));

  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-controls", [
    ...(previousControls ?? "").split(/\s+/).filter(Boolean),
    menu.element.id
  ].join(" "));

  const unbind = menu.attach(
    trigger,
    (event) => typeof items === "function" ? items(trigger, event) : items,
    {
      openEvents: ["click"],
      position: "anchor",
      offset,
      closeEvents: [],
      preventDefault: true,
      longPressMs: false
    }
  );

  function onTriggerClick(event: MouseEvent): void {
    if (!menu.isOpen()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    menu.close();
  }

  trigger.addEventListener("click", onTriggerClick, true);

  function restoreAttribute(name: string, previous: string | null, current: string): void {
    if (trigger.getAttribute(name) !== current) return;
    if (previous === null) trigger.removeAttribute(name);
    else trigger.setAttribute(name, previous);
  }

  return {
    element: menu.element,
    close() {
      menu.close();
    },
    isOpen() {
      return menu.isOpen();
    },
    setTheme(theme) {
      menu.setTheme(theme);
    },
    setSize(size) {
      menu.setSize(size);
    },
    setRadius(radius) {
      menu.setRadius(radius);
    },
    setColorScheme(scheme) {
      menu.setColorScheme(scheme);
    },
    destroy() {
      unbind();
      trigger.removeEventListener("click", onTriggerClick, true);
      try {
        menu.destroy();
      } finally {
        restoreAttribute("aria-haspopup", previousHasPopup, "menu");
        restoreAttribute("aria-expanded", previousExpanded, "false");
        const remainingControls = (
          trigger.getAttribute("aria-controls") ?? ""
        ).split(/\s+/).filter((id) => id && id !== menu.element.id);
        if (remainingControls.length) {
          trigger.setAttribute("aria-controls", remainingControls.join(" "));
        } else {
          trigger.removeAttribute("aria-controls");
        }
      }
    }
  };
}
