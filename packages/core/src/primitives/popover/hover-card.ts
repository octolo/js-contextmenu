import { createPopoverWithBehavior } from "./popover.ts";
import type { HoverCard, HoverCardOptions } from "../../types.ts";

export function createHoverCard(
  trigger: HTMLElement,
  content: HTMLElement,
  options: HoverCardOptions
): HoverCard {
  const {
    openDelay: configuredOpenDelay,
    closeDelay: configuredCloseDelay,
    ...popoverOptions
  } = options;
  const openDelay = configuredOpenDelay ?? 300;
  const closeDelay = configuredCloseDelay ?? 150;
  const ownerWindow = trigger.ownerDocument.defaultView;
  if (!ownerWindow) {
    throw new TypeError("HoverCard requires a document with a window");
  }
  const view = ownerWindow;
  if (!Number.isFinite(openDelay) || openDelay < 0) {
    throw new TypeError("HoverCard open delay must be a non-negative finite number");
  }
  if (!Number.isFinite(closeDelay) || closeDelay < 0) {
    throw new TypeError("HoverCard close delay must be a non-negative finite number");
  }

  const popover = createPopoverWithBehavior(
    trigger,
    content,
    popoverOptions,
    { triggerClick: "open", focusOnOpen: false }
  );
  popover.element.classList.add("jscm-hover-card");

  let pointerOnTrigger = false;
  let pointerOnCard = false;
  let focusWithin = false;
  let destroyed = false;
  let openTimer: number | undefined;
  let closeTimer: number | undefined;

  function clearOpenTimer(): void {
    if (openTimer === undefined) return;
    view.clearTimeout(openTimer);
    openTimer = undefined;
  }

  function clearCloseTimer(): void {
    if (closeTimer === undefined) return;
    view.clearTimeout(closeTimer);
    closeTimer = undefined;
  }

  function scheduleClose(): void {
    if (!popover.isOpen() || closeTimer !== undefined) return;
    closeTimer = view.setTimeout(() => {
      closeTimer = undefined;
      if (!destroyed && !pointerOnTrigger && !pointerOnCard && !focusWithin) {
        popover.close();
      }
    }, closeDelay);
  }

  function scheduleOpen(): void {
    if (popover.isOpen() || openTimer !== undefined) return;
    openTimer = view.setTimeout(() => {
      openTimer = undefined;
      if (!destroyed && (pointerOnTrigger || pointerOnCard)) popover.open();
    }, openDelay);
  }

  function onTriggerPointerEnter(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    pointerOnTrigger = true;
    clearCloseTimer();
    scheduleOpen();
  }

  function onTriggerPointerLeave(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    pointerOnTrigger = false;
    if (pointerOnCard || focusWithin) return;
    clearOpenTimer();
    scheduleClose();
  }

  function onCardPointerEnter(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    pointerOnCard = true;
    clearCloseTimer();
  }

  function onCardPointerLeave(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    pointerOnCard = false;
    if (pointerOnTrigger || focusWithin) return;
    scheduleClose();
  }

  function onFocusIn(): void {
    focusWithin = true;
    clearOpenTimer();
    clearCloseTimer();
    popover.open();
  }

  function onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;
    if (
      next instanceof view.Node &&
      (trigger.contains(next) || popover.element.contains(next))
    ) return;
    focusWithin = false;
    if (pointerOnTrigger || pointerOnCard) return;
    scheduleClose();
  }

  trigger.addEventListener("pointerenter", onTriggerPointerEnter);
  trigger.addEventListener("pointerleave", onTriggerPointerLeave);
  trigger.addEventListener("focusin", onFocusIn);
  trigger.addEventListener("focusout", onFocusOut);
  popover.element.addEventListener("pointerenter", onCardPointerEnter);
  popover.element.addEventListener("pointerleave", onCardPointerLeave);
  popover.element.addEventListener("focusin", onFocusIn);
  popover.element.addEventListener("focusout", onFocusOut);

  return {
    ...popover,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      clearOpenTimer();
      clearCloseTimer();
      trigger.removeEventListener("pointerenter", onTriggerPointerEnter);
      trigger.removeEventListener("pointerleave", onTriggerPointerLeave);
      trigger.removeEventListener("focusin", onFocusIn);
      trigger.removeEventListener("focusout", onFocusOut);
      popover.element.removeEventListener("pointerenter", onCardPointerEnter);
      popover.element.removeEventListener("pointerleave", onCardPointerLeave);
      popover.element.removeEventListener("focusin", onFocusIn);
      popover.element.removeEventListener("focusout", onFocusOut);
      popover.destroy();
    }
  };
}
