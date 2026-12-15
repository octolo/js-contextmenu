import { createDialog } from "./dialog.ts";
import { createRowAction } from "../../core/content-row.ts";
import type { Lightbox, LightboxOptions } from "../../types.ts";

export function createLightbox(
  content: HTMLElement,
  options: LightboxOptions
): Lightbox {
  const {
    closeOnBackdrop = true,
    closeLabel: configuredCloseLabel,
    closeButton: showCloseButton = true,
    ...dialogOptions
  } = options;
  const closeLabel = configuredCloseLabel ?? "Close image viewer";
  if (typeof closeLabel !== "string" || !closeLabel.trim()) {
    throw new TypeError("Lightbox close label must be a non-empty string");
  }
  if (typeof showCloseButton !== "boolean") {
    throw new TypeError("Lightbox closeButton must be a boolean");
  }

  const dialog = createDialog(content, {
    ...dialogOptions,
    closeOnBackdrop
  });
  const layer = dialog.element.parentElement;
  if (!layer) {
    dialog.destroy();
    throw new Error("Lightbox dialog layer was not created");
  }

  layer.classList.add("jscm-lightbox-layer");
  dialog.element.classList.add("jscm-lightbox");
  dialog.element.dataset.jscmCloseButton = String(showCloseButton);
  const closeButton = createRowAction(content.ownerDocument, {
    name: "close", label: closeLabel, icon: "×"
  });
  closeButton.classList.add("jscm-lightbox-close");
  const onClose = (): void => dialog.close();
  closeButton.addEventListener("click", onClose);
  if (showCloseButton) dialog.element.prepend(closeButton);

  let destroyed = false;
  return {
    ...dialog,
    closeButton,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      closeButton.removeEventListener("click", onClose);
      dialog.destroy();
    }
  };
}
