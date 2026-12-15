import type { LayoutElement, LayoutOptions, RowOptions } from "./types.ts";

const cleanups = new WeakMap<Element, (() => void)[]>();

export function addLayoutCleanup(element: HTMLElement, cleanup: () => void): void {
  const callbacks = cleanups.get(element);
  if (!callbacks) throw new TypeError("Expected a managed layout element");
  callbacks.push(cleanup);
}

export function destroyContent(element: Element): void {
  const callbacks = cleanups.get(element);
  if (!callbacks) return;
  cleanups.delete(element);
  const errors: unknown[] = [];
  for (const cleanup of callbacks.reverse()) {
    try { cleanup(); } catch (error) { errors.push(error); }
  }
  for (const child of [...element.children]) {
    try { destroyContent(child); } catch (error) { errors.push(error); }
  }
  element.remove();
  if (errors.length) throw new AggregateError(errors, "Content cleanup failed");
}

export function createLayoutElement(
  className: string,
  children: readonly Node[],
  options: LayoutOptions,
  columns?: number,
  doc = document
): LayoutElement {
  for (const value of [options.grow, options.scroll]) {
    if (value !== undefined && typeof value !== "boolean") {
      throw new TypeError("Layout grow and scroll must be booleans");
    }
  }
  const element = Object.assign(doc.createElement("div"), {
    destroy() { destroyContent(element); }
  });
  applyLayoutSpacing(element, options);
  cleanups.set(element, []);
  element.className = [
    className, options.className,
    options.grow ? "jscm-grow" : "",
    options.scroll ? "jscm-scroll" : ""
  ].filter(Boolean).join(" ");
  if (columns !== undefined) {
    if (!Number.isSafeInteger(columns) || columns < 1) {
      throw new TypeError("columns must be a positive safe integer");
    }
    element.dataset.jscmColumns = String(columns);
    element.style.setProperty("--jscm-columns", String(columns));
  }
  for (const child of children) element.appendChild(child);
  return element;
}

export function applyLayoutSpacing(element: HTMLElement, options: LayoutOptions): void {
  for (const name of ["padding", "margin"] as const) {
    const value = options[name];
    if (value === undefined) continue;
    if (typeof value !== "string") {
      throw new TypeError(`Layout ${name} must be a CSS spacing string`);
    }
    element.style[name] = value;
    if (!element.style[name]) {
      throw new TypeError(`Layout ${name} must be a valid CSS spacing`);
    }
  }
  if (options.border === undefined) return;
  if (!["top", "right", "bottom", "left", "all"].includes(options.border)) {
    throw new TypeError("Layout border must be an edge or all");
  }
  element.dataset.jscmBorder = options.border;
}

export function createRow(
  children: readonly Node[] = [],
  options: RowOptions = {}
): LayoutElement {
  return createLayoutElement("jscm-row", children, options, options.columns);
}

export function createBlock(
  children: readonly Node[] = [],
  options: LayoutOptions = {}
): LayoutElement {
  return createLayoutElement("jscm-block", children, options);
}
