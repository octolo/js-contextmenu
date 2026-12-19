import { createDialog } from "./dialog.ts";
import type {
  Dialog,
  Drawer,
  DrawerOptions,
  DrawerSide
} from "../../types.ts";

const drawerSides: readonly DrawerSide[] = ["left", "right", "bottom"];

export function createDrawer(
  content: HTMLElement,
  options: DrawerOptions
): Drawer {
  const { side = "right", ...dialogOptions } = options;
  if (!drawerSides.includes(side)) {
    throw new TypeError("Drawer side must be left, right, or bottom");
  }

  const dialog: Dialog = createDialog(content, dialogOptions);
  const layer = dialog.element.parentElement;
  if (!layer) {
    dialog.destroy();
    throw new Error("Drawer dialog layer was not created");
  }
  layer.classList.add("jso-drawer-layer", `jso-drawer-layer-${side}`);
  dialog.element.classList.add("jso-drawer", `jso-drawer-${side}`);
  return dialog;
}
