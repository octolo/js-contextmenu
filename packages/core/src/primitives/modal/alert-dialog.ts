import { createDialog } from "./dialog.ts";
import { createActionButton } from "../../core/content-row.ts";
import { createLayoutElement } from "../../layout.ts";
import { validateRadius } from "../../core/appearance.ts";
import type {
  AlertDialog,
  AlertDialogOptions,
  Dialog,
  OverlayColorScheme,
  OverlaySize,
  OverlayTheme
} from "../../types.ts";

let nextId = 0;

function getLayoutButtons(
  doc: Document,
  options: AlertDialogOptions
): { cancel: HTMLButtonElement; confirm: HTMLButtonElement } | undefined {
  if (options.layout === undefined) return undefined;
  const view = doc.defaultView;
  if (!view || !(options.layout instanceof view.HTMLElement)) {
    throw new TypeError("Alert dialog layout must belong to the trigger's document");
  }
  if (options.content !== undefined) throw new TypeError("Use either alert dialog content or layout");
  const cancel = options.layout.querySelector('[data-jscm-action="cancel"]');
  const confirm = options.layout.querySelector('[data-jscm-action="confirm"]');
  if (!(cancel instanceof view.HTMLButtonElement) ||
    !(confirm instanceof view.HTMLButtonElement) || cancel.disabled || confirm.disabled) {
    throw new TypeError("Alert layouts require enabled cancel and confirm buttons");
  }
  return { cancel, confirm };
}

function validateAlertOptions(options: AlertDialogOptions): void {
  for (const [name, value] of [
    ["title", options.title],
    ["description", options.description],
    ["cancel label", options.cancelLabel],
    ["confirm label", options.confirmLabel]
  ]) {
    if (typeof value !== "string" || !value.trim()) {
      throw new TypeError(`Alert dialog ${name} must be a non-empty string`);
    }
  }
  if (typeof options.onConfirm !== "function") {
    throw new TypeError("Alert dialog onConfirm must be a function");
  }
  validateRadius(options.radius);
}

export function createAlertDialog(
  trigger: HTMLElement,
  options: AlertDialogOptions
): AlertDialog {
  validateAlertOptions(options);
  const {
    title,
    description,
    content: customContent,
    layout,
    cancelLabel,
    confirmLabel,
    onConfirm: confirmAction,
    onOpenChange,
    ...appearance
  } = options;
  const doc = trigger.ownerDocument;
  if (!doc.defaultView || !doc.body) {
    throw new TypeError("Alert dialog requires a document with a window and body");
  }
  if (customContent !== undefined && !(customContent instanceof doc.defaultView.HTMLElement)) {
    throw new TypeError("Alert dialog content must be an HTMLElement from the trigger's document");
  }
  const layoutButtons = getLayoutButtons(doc, options);

  const content = doc.createElement("div");
  content.className = "jscm-alert-dialog-content";
  const heading = doc.createElement("h2");
  heading.className = "jscm-alert-dialog-title";
  heading.textContent = title;
  const descriptionElement = doc.createElement("p");
  descriptionElement.className = "jscm-alert-dialog-description";
  descriptionElement.textContent = description;
  do {
    nextId += 1;
    descriptionElement.id = `jscm-alert-description-${nextId}`;
  } while (doc.getElementById(descriptionElement.id));

  let cancelButton = createActionButton(doc, cancelLabel);
  cancelButton.classList.add("jscm-alert-dialog-button", "jscm-alert-dialog-cancel");
  cancelButton.autofocus = true;

  let confirmButton = createActionButton(doc, confirmLabel);
  confirmButton.classList.add("jscm-alert-dialog-button", "jscm-alert-dialog-confirm");

  const actions = createLayoutElement(
    "jscm-row jscm-alert-dialog-actions",
    [cancelButton, confirmButton], {}, undefined, doc
  );
  content.append(heading, descriptionElement);
  const placeholder = doc.createComment("jscm-alert-dialog-content");
  if (customContent) {
    customContent.parentNode?.insertBefore(placeholder, customContent);
    content.append(customContent);
  }
  content.append(actions);
  const layoutPlaceholder = doc.createComment("jscm-alert-dialog-layout");
  let previousAutofocus = false;
  if (layout && layoutButtons) {
    cancelButton = layoutButtons.cancel;
    confirmButton = layoutButtons.confirm;
    previousAutofocus = cancelButton.autofocus;
    cancelButton.autofocus = true;
    layout.parentNode?.insertBefore(layoutPlaceholder, layout);
    descriptionElement.hidden = true;
    content.replaceChildren(descriptionElement, layout);
  }

  const previousHasPopup = trigger.getAttribute("aria-haspopup");
  const previousExpanded = trigger.getAttribute("aria-expanded");
  const previousControls = trigger.getAttribute("aria-controls");
  const controlIds = (previousControls ?? "").split(/\s+/).filter(Boolean);
  let dialog: Dialog;
  try {
    dialog = createDialog(content, {
      ...appearance,
      label: title,
      closeOnBackdrop: false,
      onOpenChange(open) {
        trigger.setAttribute("aria-expanded", String(open));
        if (open && layout) cancelButton.focus({ preventScroll: true });
        onOpenChange?.(open);
      }
    });
  } catch (error) {
    restoreContent();
    throw error;
  }
  dialog.element.setAttribute("role", "alertdialog");
  dialog.element.setAttribute("aria-describedby", descriptionElement.id);

  if (controlIds.includes(dialog.element.id)) {
    let replacementId: string;
    do {
      nextId += 1;
      replacementId = `jscm-alert-dialog-${nextId}`;
    } while (controlIds.includes(replacementId) || doc.getElementById(replacementId));
    dialog.element.id = replacementId;
  }

  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-controls", [
    ...controlIds,
    dialog.element.id
  ].join(" "));

  function onTriggerClick(event: MouseEvent): void {
    event.preventDefault();
    dialog.open();
  }

  function onCancel(): void {
    dialog.close();
  }

  function onConfirmClick(): void {
    confirmAction();
    dialog.close();
  }

  trigger.addEventListener("click", onTriggerClick);
  cancelButton.addEventListener("click", onCancel);
  confirmButton.addEventListener("click", onConfirmClick);
  let destroyed = false;

  function restoreContent(): void {
    if (customContent) placeholder.replaceWith(customContent);
    if (layout) {
      cancelButton.autofocus = previousAutofocus;
      layoutPlaceholder.replaceWith(layout);
    }
  }

  function restoreAttribute(
    name: string,
    previous: string | null,
    current: string
  ): void {
    if (trigger.getAttribute(name) !== current) return;
    if (previous === null) trigger.removeAttribute(name);
    else trigger.setAttribute(name, previous);
  }

  return {
    element: dialog.element,
    cancelButton,
    confirmButton,
    open() {
      dialog.open();
    },
    close() {
      dialog.close();
    },
    isOpen() {
      return dialog.isOpen();
    },
    setTheme(theme: OverlayTheme) {
      dialog.setTheme(theme);
    },
    setSize(size: OverlaySize) {
      dialog.setSize(size);
    },
    setColorScheme(scheme: OverlayColorScheme) {
      dialog.setColorScheme(scheme);
    },
    setRadius(radius?: string) {
      dialog.setRadius(radius);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      trigger.removeEventListener("click", onTriggerClick);
      cancelButton.removeEventListener("click", onCancel);
      confirmButton.removeEventListener("click", onConfirmClick);
      dialog.destroy();
      restoreContent();
      restoreAttribute("aria-haspopup", previousHasPopup, "dialog");
      restoreAttribute("aria-expanded", previousExpanded, "false");
      const remainingControls = (
        trigger.getAttribute("aria-controls") ?? ""
      ).split(/\s+/).filter((id) => id && id !== dialog.element.id);
      if (remainingControls.length) {
        trigger.setAttribute("aria-controls", remainingControls.join(" "));
      } else {
        trigger.removeAttribute("aria-controls");
      }
    }
  };
}
