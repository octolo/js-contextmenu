import { createToast } from "./toast.ts";
import { createActionButton } from "../../core/content-row.ts";
import type { ContentRow, Snackbar, SnackbarOptions } from "../../types.ts";

export function createSnackbar(
  message: string | ContentRow,
  options: SnackbarOptions = {}
): Snackbar {
  const { action, ...toastOptions } = options;
  if (
    action !== undefined &&
    (
      typeof action !== "object" ||
      action === null ||
      typeof action.label !== "string" ||
      !action.label.trim() ||
      typeof action.onAction !== "function"
    )
  ) {
    throw new TypeError("Snackbar action requires a label and callback");
  }

  const toast = createToast(message, {
    ...toastOptions,
    position: toastOptions.position ?? "bottom-center",
    role: "status"
  });
  if (action === undefined) return toast;

  const actionButton = createActionButton(toast.element.ownerDocument, action.label);
  actionButton.classList.add("jscm-snackbar-action");
  toast.element.insertBefore(actionButton, toast.element.querySelector(".jscm-toast-dismiss"));
  actionButton.addEventListener("click", () => {
    if (!toast.isOpen()) return;
    action.onAction();
    toast.close();
  });

  return Object.assign(toast, { actionButton });
}
