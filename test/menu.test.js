import assert from "node:assert/strict";
import { after, beforeEach, describe, it } from "node:test";

class FakeElement extends EventTarget {
  classList = {
    values: new Set(),
    add: (...values) => {
      for (const value of values) this.classList.values.add(value);
    },
    remove: (...values) => {
      for (const value of values) this.classList.values.delete(value);
    },
    contains: (value) => this.classList.values.has(value)
  };
  dataset = {};
  style = {
    setProperty(name, value) {
      this[name] = value;
    },
    removeProperty(name) {
      delete this[name];
    }
  };
  hidden = false;
  children = [];
  attributes = new Map();
  parentElement = null;
  #html = "";

  set innerHTML(value) {
    this.#html = value;
    if (value === "") this.children = [];
  }

  get innerHTML() {
    return this.#html;
  }

  appendChild(child) {
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  replaceChildren(...nodes) {
    this.children = [];
    for (const node of nodes) this.appendChild(node);
  }

  contains(child) {
    if (this === child) return true;
    return this.children.some(
      (candidate) => candidate === child || candidate.contains(child)
    );
  }

  focus() {
    globalThis.document.activeElement = this;
  }

  click() {
    this.dispatchEvent(new FakeMouseEvent("click", { bubbles: true, cancelable: true }));
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  getBoundingClientRect() {
    const left = Number.parseFloat(this.style.left) || 0;
    const top = Number.parseFloat(this.style.top) || 0;
    return {
      left,
      top,
      right: left + 100,
      bottom: top + 100,
      width: 100,
      height: 100
    };
  }

  querySelectorAll() {
    return [];
  }

  querySelector(selector) {
    const className = selector.replace(":scope > .", "").replace(".", "");
    for (const child of this.children) {
      if (child.className?.split(" ").includes(className)) return child;
      const nested = child.querySelector(selector);
      if (nested) return nested;
    }
    return null;
  }

  remove() {
    if (this.parentElement) {
      this.parentElement.children = this.parentElement.children.filter(
        (child) => child !== this
      );
      this.parentElement = null;
    }
    if (globalThis.document.activeElement === this) {
      globalThis.document.activeElement = globalThis.document.body;
    }
  }

  setAttribute(name, value) {
    this.attributes.set(name, value);
  }
}

class FakeMouseEvent extends Event {
  constructor(type, init = {}) {
    super(type, init);
    this.clientX = init.clientX ?? 10;
    this.clientY = init.clientY ?? 10;
    this.detail = init.detail ?? 0;
  }
}

class FakeKeyboardEvent extends Event {
  constructor(type, init = {}) {
    super(type, init);
    this.key = init.key ?? "";
  }
}

class FakeCustomEvent extends Event {
  constructor(type, init = {}) {
    super(type, init);
    this.detail = init.detail;
  }
}

class FakePointerEvent extends FakeMouseEvent {
  constructor(type, init = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
    this.pointerType = init.pointerType ?? "touch";
  }
}

const previousGlobals = {
  document: globalThis.document,
  HTMLElement: globalThis.HTMLElement,
  HTMLLIElement: globalThis.HTMLLIElement,
  HTMLUListElement: globalThis.HTMLUListElement,
  MouseEvent: globalThis.MouseEvent,
  CustomEvent: globalThis.CustomEvent,
  PointerEvent: globalThis.PointerEvent,
  CSS: globalThis.CSS,
  window: globalThis.window
};

const fakeDocument = new EventTarget();
fakeDocument.createElement = () => {
  const element = new FakeElement();
  element.ownerDocument = fakeDocument;
  return element;
};
fakeDocument.body = new FakeElement();
fakeDocument.activeElement = fakeDocument.body;

beforeEach(() => {
  globalThis.document = fakeDocument;
  globalThis.HTMLElement = FakeElement;
  globalThis.HTMLLIElement = FakeElement;
  globalThis.HTMLUListElement = FakeElement;
  globalThis.MouseEvent = FakeMouseEvent;
  globalThis.CustomEvent = FakeCustomEvent;
  globalThis.CSS = {
    supports: (_property, value) =>
      value !== "not-a-color" &&
      value !== "not-a-radius" &&
      value !== "blur(not-a-blur)"
  };
  globalThis.window = { innerWidth: 1000, innerHeight: 800 };
});

const { createBlock, createContextMenu, createRow } = await import("../packages/core/dist/index.js");

after(() => {
  for (const key of Object.keys(previousGlobals)) {
    if (previousGlobals[key] === undefined) delete globalThis[key];
    else globalThis[key] = previousGlobals[key];
  }
});

describe("context menu event bindings", () => {
  it("creates lightweight row and block layout elements", () => {
    const title = new FakeElement();
    const actions = new FakeElement();
    const body = new FakeElement();
    const row = createRow([title, actions], { columns: 2, className: "header" });
    const block = createBlock([body], { className: "body" });

    assert.equal(row.className, "jso-row header");
    assert.equal(row.dataset.jsoColumns, "2");
    assert.equal(row.style["--jso-columns"], "2");
    assert.deepEqual(row.children, [title, actions]);
    assert.equal(block.className, "jso-block body");
    assert.deepEqual(block.children, [body]);
    assert.throws(
      () => createRow([], { columns: 0 }),
      /columns must be a positive safe integer/
    );
  });

  it("renders independent inline actions, emits events and optionally closes", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    const data = { id: 1 };
    const calls = [];
    const events = [];
    const item = {
      label: "File",
      action: () => calls.push("row"),
      inlineActions: [
        { name: "edit", label: "Edit", icon: "✎", position: "left", action: (value) => calls.push(value) },
        { name: "disabled", label: "Disabled", icon: "×", disabled: true, action: () => calls.push("disabled") },
        { name: "delete", label: "Delete", icon: { class: "icon-delete" }, closeOnActivate: true }
      ]
    };
    menu.element.addEventListener("contextmenu:action", (event) => events.push(event.detail));
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [item], data);
    const row = menu.element.children[0];
    const [edit, label, disabled, remove] = row.children;
    assert.equal(row.getAttribute("role"), "group");
    assert.equal(label.getAttribute("role"), "menuitem");
    assert.equal(edit.getAttribute("aria-label"), "Edit");
    assert.equal(disabled.disabled, true);
    edit.click();
    disabled.click();
    assert.deepEqual(calls, [data]);
    assert.deepEqual(events, [{ name: "edit", item, data }]);
    assert.equal(menu.isOpen(), true);
    remove.click();
    assert.deepEqual(events[1], { name: "delete", item, data });
    assert.equal(menu.isOpen(), false);
    menu.destroy();
  });

  it("renders decorative and named icons from the same list", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    const calls = [];
    const events = [];
    const item = {
      label: "File",
      icons: [
        { icon: "★" },
        { icon: "✎", name: "edit", label: "Edit", action: () => calls.push("edit") },
        { icon: "!", position: "right" }
      ]
    };
    menu.element.addEventListener("contextmenu:action", (event) => events.push(event.detail.name));
    menu.open(new FakeMouseEvent("contextmenu"), [item]);
    const [decorative, label, action, trailing] = menu.element.children[0].children;
    assert.equal(decorative.getAttribute("aria-hidden"), "true");
    assert.equal(trailing.getAttribute("aria-hidden"), "true");
    assert.equal(label.getAttribute("role"), "menuitem");
    assert.equal(action.getAttribute("aria-label"), "Edit");
    action.click();
    assert.deepEqual(calls, ["edit"]);
    assert.deepEqual(events, ["edit"]);
    menu.destroy();
  });

  it("navigates inline actions with the keyboard without stealing submenu navigation", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { label: "Parent", subMenu: [{
        label: "Child",
        inlineActions: [
          { name: "a", label: "A", icon: "A" },
          { name: "b", label: "B", icon: "B", disabled: true },
          { name: "c", label: "C", icon: "C" }
        ]
      }] },
      { label: "Next" }
    ]);
    const parent = menu.element.children[0];
    parent.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowRight" }));
    const child = parent.querySelector(":scope > .jso-sub-menu").children[0];
    const [label, first, , last] = child.children;
    assert.equal(fakeDocument.activeElement, label);
    const right = new FakeKeyboardEvent("keydown", { key: "ArrowRight" });
    Object.defineProperty(right, "target", { value: label });
    child.dispatchEvent(right);
    assert.equal(fakeDocument.activeElement, first);
    first.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowRight" }));
    assert.equal(fakeDocument.activeElement, last);
    last.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowLeft" }));
    assert.equal(fakeDocument.activeElement, first);
    first.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowLeft" }));
    assert.equal(fakeDocument.activeElement, label);
    label.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "Escape" }));
    menu.destroy();
  });

  it("rejects inline actions without an identifier, label or icon", () => {
    const menu = createContextMenu();
    for (const action of [
      { label: "Action", icon: "x" },
      { name: "", label: "Action", icon: "x" },
      { name: "action", label: "", icon: "x" },
      { name: "action", label: "Action", icon: "" }
    ]) {
      assert.throws(() => menu.open(new FakeMouseEvent("contextmenu"), [
        { label: "Item", inlineActions: [action] }
      ]), /require a name, label and icon/);
    }
    menu.destroy();
  });

  it("keeps decorative icons out of keyboard navigation", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    menu.open(new FakeMouseEvent("contextmenu"), [{
      label: "File",
      icons: [
        { icon: "★" },
        { name: "edit", label: "Edit", icon: "✎" },
        { icon: "!", position: "right" },
        { name: "delete", label: "Delete", icon: "×" }
      ]
    }]);
    const row = menu.element.children[0];
    const [icon, label, edit, trailing, remove] = row.children;
    assert.equal(icon.getAttribute("aria-hidden"), "true");
    assert.equal(trailing.getAttribute("aria-hidden"), "true");
    edit.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowRight" }));
    assert.equal(fakeDocument.activeElement, remove);
    remove.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowLeft" }));
    assert.equal(fakeDocument.activeElement, edit);
    edit.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowLeft" }));
    assert.equal(fakeDocument.activeElement, label);
    menu.destroy();
  });

  it("places inline actions outside item icons, checkmarks, badges and submenu indicators", () => {
    const menu = createContextMenu({ showShortcuts: true });
    const inlineActions = [
      { name: "left", label: "Left", icon: "L", position: "left" },
      { name: "right", label: "Right", icon: "R" }
    ];
    menu.open(new FakeMouseEvent("contextmenu"), [
      { type: "checkbox", label: "Check", icon: "C", checked: false, badge: { text: 1 }, shortcut: "C", inlineActions },
      { label: "Parent", icon: "P", badge: { text: 2 }, shortcut: "P", inlineActions, subMenu: [{ label: "Child" }] }
    ]);
    const [checkbox, parent] = menu.element.children;
    assert.deepEqual(checkbox.children.map((child) => child.className), [
      "jso-action jso-inline-action", "jso-checkmark", "jso-inline-icon", "jso-label",
      "jso-badge", "jso-shortcut", "jso-action jso-inline-action"
    ]);
    assert.deepEqual(parent.children.map((child) => child.className), [
      "jso-action jso-inline-action", "jso-inline-icon", "jso-label", "jso-badge", "jso-shortcut",
      "jso-inline-icon jso-sub-indicator", "jso-action jso-inline-action", "jso-sub-menu jso-context-menu"
    ]);
    assert.equal(parent.classList.contains("jso-has-left-actions"), true);
    assert.equal(parent.classList.contains("jso-has-right-actions"), true);
    menu.destroy();
  });

  it("keeps checked and disabled row state in sync with inline controls", () => {
    const menu = createContextMenu();
    menu.open(new FakeMouseEvent("contextmenu"), [
      { type: "checkbox", label: "Check", checked: false, inlineActions: [
        { name: "edit", label: "Edit", icon: "E" }
      ] },
      { label: "Disabled", disabled: true, inlineActions: [
        { name: "delete", label: "Delete", icon: "D" }
      ] }
    ]);
    const [checkbox, disabled] = menu.element.children;
    const label = checkbox.querySelector(".jso-label");
    assert.equal(label.getAttribute("aria-checked"), "false");
    assert.equal(disabled.children[1].disabled, true);
    checkbox.click();
    assert.equal(label.getAttribute("aria-checked"), "true");
    menu.destroy();
  });

  it("enables label wrapping for root and nested menus only when requested", () => {
    const defaultMenu = createContextMenu();
    assert.equal(defaultMenu.element.dataset.jsoWrapLabels, undefined);
    defaultMenu.destroy();

    const menu = createContextMenu({ wrapLabels: true, showShortcuts: true });
    const longLabel = "An exceptionally long label that should wrap without truncation";
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      {
        label: longLabel,
        badge: { text: 2 },
        shortcut: "Ctrl+Shift+R",
        subMenu: [{ label: "UnbrokenWord".repeat(12) }]
      }
    ]);

    const parent = menu.element.children[0];
    const submenu = parent.querySelector(":scope > .jso-sub-menu");
    assert.equal(menu.element.dataset.jsoWrapLabels, "true");
    assert.equal(submenu.dataset.jsoWrapLabels, "true");
    assert.equal(parent.querySelector(".jso-label").textContent, longLabel);
    assert.equal(parent.querySelector(".jso-badge").textContent, "2");
    assert.equal(parent.querySelector(".jso-shortcut").textContent, "Ctrl+Shift+R");
    menu.setSize("small");
    assert.equal(menu.element.dataset.jsoWrapLabels, "true");
    menu.destroy();
  });

  it("renders dots and text badges on items and submenus", () => {
    const menu = createContextMenu({ showShortcuts: true });
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { label: "Inbox", badge: { text: 0, color: "white", backgroundColor: "red" }, shortcut: "I" },
      {
        label: "More",
        badge: { ariaLabel: "New updates", backgroundColor: "green" },
        subMenu: [{ type: "checkbox", label: "Alerts", checked: false, badge: { text: "New" } }]
      },
      { label: "Plain" }
    ]);

    const [inbox, parent, plain] = menu.element.children;
    const count = inbox.querySelector(".jso-badge");
    assert.equal(count.textContent, "0");
    assert.equal(count.getAttribute("aria-label"), "Notification: 0");
    assert.equal(count.style.color, "white");
    assert.equal(count.style.backgroundColor, "red");
    assert.equal(inbox.querySelector(".jso-shortcut").textContent, "I");
    const dot = parent.querySelector(".jso-badge");
    assert.equal(dot.className, "jso-badge jso-badge-dot");
    assert.equal(dot.getAttribute("aria-label"), "New updates");
    const submenu = parent.querySelector(":scope > .jso-sub-menu");
    const nestedBadge = submenu.children[0].querySelector(".jso-badge");
    assert.equal(nestedBadge.textContent, "New");
    assert.equal(nestedBadge.getAttribute("aria-label"), "Notification: New");
    assert.equal(plain.querySelector(".jso-badge"), null);
    menu.destroy();
  });

  it("rejects invalid badge colors without replacing an open menu", () => {
    const menu = createContextMenu();
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { label: "Existing" }
    ]);
    const existing = menu.element.children[0];
    assert.throws(
      () => menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
        { label: "Bad", badge: { backgroundColor: "not-a-color" } }
      ]),
      /Invalid CSS color for badge.backgroundColor/
    );
    assert.equal(menu.element.children[0], existing);
    menu.destroy();
  });

  it("keeps item styling available to submenus across appearance changes", () => {
    const menu = createContextMenu({
      itemStyle: {
        bold: true,
        italic: true,
        underline: true,
        background: "#fff5eb",
        borderColor: "#8a3600",
        badgeBackground: "#8a3600",
        badgeColor: "white",
        color: "#8a3600",
        hoverBackground: "#ffe3c2",
        hoverColor: "#8a3600"
      }
    });
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { label: "Parent", subMenu: [{ label: "Child" }] }
    ]);

    assert.equal(menu.element.style["--jso-label-weight"], "bold");
    assert.equal(menu.element.style["--jso-label-style"], "italic");
    assert.equal(menu.element.style["--jso-label-decoration"], "underline");
    assert.equal(menu.element.style["--jso-custom-bg"], "#fff5eb");
    assert.equal(menu.element.style["--jso-custom-border"], "#8a3600");
    assert.equal(menu.element.style["--jso-custom-badge-bg"], "#8a3600");
    assert.equal(menu.element.style["--jso-custom-badge-color"], "white");
    assert.equal(menu.element.style["--jso-item-color"], "#8a3600");
    assert.equal(menu.element.style["--jso-item-hover-bg"], "#ffe3c2");
    assert.equal(menu.element.style["--jso-item-hover-color"], "#8a3600");
    const subMenu = menu.element.children[0].querySelector(":scope > .jso-sub-menu");
    assert.equal(subMenu.style["--jso-item-color"], "#8a3600");
    assert.equal(subMenu.style["--jso-custom-bg"], "#fff5eb");
    assert.equal(subMenu.parentElement.parentElement, menu.element);
    menu.setSize("large");
    menu.setColorScheme("dark");
    assert.equal(menu.element.style["--jso-item-color"], "#8a3600");
    assert.equal(menu.element.style["--jso-item-hover-bg"], "#ffe3c2");
    assert.equal(subMenu.style["--jso-item-color"], "#8a3600");
    assert.equal(subMenu.style["--jso-custom-bg"], "#fff5eb");
    menu.destroy();
  });

  it("applies zero border width and rejects invalid widths", () => {
    const menu = createContextMenu({ itemStyle: { borderWidth: 0 } });
    menu.open(new FakeMouseEvent("contextmenu"), [{
      label: "Parent", subMenu: [{ label: "Child" }]
    }]);
    assert.equal(menu.element.style["--jso-custom-border-width"], "0px");
    menu.destroy();
    for (const borderWidth of [-1, Number.NaN, Number.POSITIVE_INFINITY, "0"]) {
      assert.throws(() => createContextMenu({ itemStyle: { borderWidth } }),
        /Border width must be a non-negative finite number/);
    }
  });

  it("preserves theme defaults and rejects invalid configured colors", () => {
    const menu = createContextMenu({ itemStyle: { bold: false } });
    assert.equal(menu.element.style["--jso-label-weight"], undefined);
    assert.equal(menu.element.style["--jso-item-color"], undefined);
    menu.destroy();

    const empty = createContextMenu({
      itemStyle: { background: "", hoverBackground: "", color: "" }
    });
    assert.equal(empty.element.style["--jso-custom-bg"], undefined);
    assert.equal(empty.element.style["--jso-item-hover-bg"], undefined);
    assert.equal(empty.element.style["--jso-item-color"], undefined);
    empty.destroy();

    const count = fakeDocument.body.children.length;
    assert.throws(
      () => createContextMenu({ itemStyle: { hoverBackground: "not-a-color" } }),
      /Invalid CSS color/
    );
    assert.throws(
      () => createContextMenu({ itemStyle: { background: "not-a-color" } }),
      /Invalid CSS color/
    );
    assert.equal(fakeDocument.body.children.length, count);
  });

  it("applies surface opacity and blur without requiring a color", () => {
    const menu = createContextMenu({
      itemStyle: {
        backgroundOpacity: 0.72,
        backgroundBlur: "18px",
        hoverBackgroundOpacity: 0.4
      }
    });
    assert.equal(menu.element.style["--jso-custom-bg"], undefined);
    assert.equal(menu.element.style["--jso-custom-bg-opacity"], "0.72");
    assert.equal(
      menu.element.style["--jso-resolved-bg"],
      "color-mix(in srgb, var(--jso-custom-bg, var(--jso-bg)) 72%, transparent)"
    );
    assert.equal(menu.element.style["--jso-custom-bg-blur"], "18px");
    assert.equal(menu.element.style["--jso-item-hover-bg-opacity"], "0.4");
    assert.match(
      menu.element.style["--jso-resolved-item-hover-bg"],
      /color-mix\(in srgb, var\(--jso-item-hover-bg, var\(--jso-hover-bg\)\) 40%, transparent\)/
    );
    menu.destroy();

    const count = fakeDocument.body.children.length;
    assert.throws(
      () => createContextMenu({ itemStyle: { backgroundOpacity: 1.5 } }),
      /backgroundOpacity must be a finite number between 0 and 1/
    );
    assert.throws(
      () => createContextMenu({ itemStyle: { backgroundBlur: "not-a-blur" } }),
      /Invalid CSS blur length/
    );
    assert.equal(fakeDocument.body.children.length, count);
  });

  it("applies, updates and clears a validated radius for menus and submenus", () => {
    const menu = createContextMenu({ radius: "0.125rem" });
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { label: "Parent", subMenu: [{ label: "Child" }] }
    ]);
    const submenu = menu.element.children[0].querySelector(":scope > .jso-sub-menu");
    assert.equal(menu.element.style["border-radius"], "0.125rem");
    assert.equal(submenu.style["border-radius"], "0.125rem");
    assert.equal(submenu.parentElement.parentElement, menu.element);
    menu.setSize("large");
    menu.setRadius("0");
    assert.equal(menu.element.style["border-radius"], "0");
    assert.throws(() => menu.setRadius("not-a-radius"), /Invalid CSS border radius/);
    assert.equal(menu.element.style["border-radius"], "0");
    menu.setRadius();
    assert.equal(menu.element.style["border-radius"], undefined);
    menu.destroy();
    const count = fakeDocument.body.children.length;
    assert.throws(() => createContextMenu({ radius: "not-a-radius" }), /Invalid CSS border radius/);
    assert.equal(fakeDocument.body.children.length, count);
  });

  it("keeps other attachments' document close listeners when one is detached", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    const firstTarget = new FakeElement();
    const secondTarget = new FakeElement();
    const unbindFirst = menu.attach(firstTarget, () => []);
    menu.attach(secondTarget, () => []);

    unbindFirst();
    secondTarget.dispatchEvent(new FakeMouseEvent("contextmenu", { cancelable: true }));
    assert.equal(menu.isOpen(), true);

    fakeDocument.dispatchEvent(new Event("click"));
    assert.equal(menu.isOpen(), false);
    menu.destroy();
  });

  it("does not prevent the open event when preventDefault is false", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    const target = new FakeElement();
    menu.attach(target, () => [], { preventDefault: false });
    const event = new FakeMouseEvent("contextmenu", { cancelable: true });

    target.dispatchEvent(event);

    assert.equal(event.defaultPrevented, false);
    menu.destroy();
  });

  it("positions pointer context menus at cursor coordinates when detail is zero", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    const target = new FakeElement();
    menu.attach(target, () => [{ label: "Action" }]);
    target.dispatchEvent(
      new FakeMouseEvent("contextmenu", {
        clientX: 240,
        clientY: 180,
        detail: 0,
        cancelable: true
      })
    );

    assert.equal(menu.element.style.left, "240px");
    assert.equal(menu.element.style.top, "175px");
    menu.destroy();
  });

  it("anchors keyboard context menus to the target when coordinates are zero", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    const target = new FakeElement();
    target.style.left = "100px";
    target.style.top = "80px";
    menu.attach(target, () => [{ label: "Action" }]);
    target.dispatchEvent(
      new FakeMouseEvent("contextmenu", {
        clientX: 0,
        clientY: 0,
        cancelable: true
      })
    );

    assert.equal(menu.element.style.left, "100px");
    assert.equal(menu.element.style.top, "180px");
    menu.destroy();
  });

  it("anchors asynchronous openings to the attached element with an offset", async () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    const target = new FakeElement();
    target.style.left = "100px";
    target.style.top = "80px";
    let resolveItems;
    menu.attach(target, () => new Promise((resolve) => {
      resolveItems = resolve;
    }), { openEvents: ["click"], position: "anchor", offset: 8 });
    target.dispatchEvent(new FakeMouseEvent("click", { clientX: 500, clientY: 400 }));
    resolveItems([{ label: "Action" }]);
    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.equal(menu.element.style.left, "100px");
    assert.equal(menu.element.style.top, "188px");
    menu.open(new FakeMouseEvent("contextmenu", { clientX: 240, clientY: 180 }), []);
    assert.equal(menu.element.style.left, "240px");
    assert.equal(menu.element.style.top, "175px");
    assert.equal(menu.element.style["--jso-available-height"], undefined);
    menu.destroy();
  });

  it("rejects invalid anchored offsets before attaching listeners", () => {
    const menu = createContextMenu();
    const target = new FakeElement();
    for (const offset of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.throws(() => menu.attach(target, () => [], { position: "anchor", offset }), TypeError);
    }
    target.dispatchEvent(new FakeMouseEvent("contextmenu"));
    assert.equal(menu.isOpen(), false);
    menu.destroy();
  });

  it("renders separator items with the separator role", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { type: "separator" }
    ]);

    assert.equal(menu.element.children[0].className, "jso-separator");
    assert.equal(menu.element.children[0].attributes.get("role"), "separator");
    menu.destroy();
  });

  it("renders headings as non-interactive rows excluded from keyboard navigation", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { type: "heading", label: "File" },
      { label: "Copy" },
      { type: "heading", label: "Other actions" },
      { label: "Delete" }
    ]);

    const [heading, copy, section, deleteItem] = menu.element.children;
    assert.equal(heading.getAttribute("role"), "presentation");
    assert.equal(heading.textContent, "File");
    assert.equal(heading.tabIndex, undefined);
    heading.click();
    assert.equal(menu.isOpen(), true);

    copy.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowDown" }));
    assert.equal(fakeDocument.activeElement, deleteItem);
    assert.equal(section.textContent, "Other actions");
    menu.destroy();
  });

  it("limits a block to a number of rows", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { label: "New" },
      {
        type: "block",
        lines: 3,
        items: [
          { label: "One" },
          { type: "checkbox", label: "Pin", checked: false },
          { label: "Three" },
          { label: "Four" }
        ]
      },
      { label: "Properties" }
    ]);

    const block = menu.element.children[1];
    const viewport = block.children[0];
    assert.equal(block.dataset.jsoBlock, "true");
    assert.equal(viewport.dataset.jsoScrollLines, "3");
    assert.equal(viewport.style["--jso-scroll-lines"], "3");
    assert.equal(viewport.style["max-height"], "300px");
    assert.deepEqual(
      viewport.children.map((child) => child.querySelector(".jso-label").textContent),
      ["One", "Pin", "Three", "Four"]
    );

    menu.element.children[0].dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowDown" }));
    assert.equal(fakeDocument.activeElement, viewport.children[0]);
    viewport.children[0].dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowDown" }));
    assert.equal(fakeDocument.activeElement, viewport.children[1]);
    viewport.children[1].dispatchEvent(new FakeKeyboardEvent("keydown", { key: "End" }));
    assert.equal(fakeDocument.activeElement, menu.element.children[2]);

    for (const lines of [0, 1.5, -2]) {
      assert.throws(
        () => menu.open(new FakeMouseEvent("contextmenu"), [{
          type: "block",
          lines,
          items: [{ label: "One" }]
        }]),
        /lines must be an integer/
      );
    }
    menu.destroy();
  });

  it("mounts custom DOM content and cleans it up when the menu closes", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    const data = { source: "test" };
    let receivedData;
    let cleanupCalls = 0;
    menu.open(
      new FakeMouseEvent("contextmenu", { cancelable: true }),
      [{
        type: "custom",
        render(container, itemData) {
          receivedData = itemData;
          const content = document.createElement("div");
          content.textContent = "Custom content";
          container.appendChild(content);
          return () => {
            cleanupCalls += 1;
          };
        }
      }],
      data
    );

    const customItem = menu.element.children[0];
    assert.equal(customItem.getAttribute("role"), "presentation");
    assert.equal(customItem.children[0].textContent, "Custom content");
    assert.equal(receivedData, data);
    customItem.click();
    assert.equal(menu.isOpen(), true);

    menu.close();
    assert.equal(cleanupCalls, 1);
    assert.equal(menu.element.children.length, 0);
    menu.destroy();
  });

  it("supports keyboard submenu navigation and restores focus on Escape", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      {
        label: "Options",
        subMenu: [{ label: "Child" }, { label: "Other child" }]
      },
      { label: "End" }
    ]);

    const parentItem = menu.element.children[0];
    parentItem.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowRight" }));
    const subMenu = parentItem.children.find((child) =>
      child.className.includes("jso-sub-menu")
    );
    assert.equal(subMenu.style.left, "100px");
    const childItem = subMenu.children[0];
    assert.equal(fakeDocument.activeElement, childItem);

    const down = new FakeKeyboardEvent("keydown", { key: "ArrowDown" });
    Object.defineProperty(down, "target", { value: childItem });
    childItem.dispatchEvent(down);
    parentItem.dispatchEvent(down);
    assert.equal(fakeDocument.activeElement, subMenu.children[1]);

    childItem.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowLeft" }));
    assert.equal(fakeDocument.activeElement, parentItem);
    fakeDocument.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "Escape" }));
    assert.equal(menu.isOpen(), false);
    assert.equal(fakeDocument.activeElement, fakeDocument.body);
    menu.destroy();
  });

  it("closes an empty menu with Escape and restores the previous focus", () => {
    const target = new FakeElement();
    target.focus();
    const menu = createContextMenu({ closeOnMouseLeave: false });
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), []);
    assert.equal(fakeDocument.activeElement, menu.element);

    fakeDocument.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "Escape" }));
    assert.equal(menu.isOpen(), false);
    assert.equal(fakeDocument.activeElement, target);
    menu.destroy();
  });

  it("restores the previous focus before Tab leaves the menu", () => {
    const target = new FakeElement();
    target.focus();
    const menu = createContextMenu({ closeOnMouseLeave: false });
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { label: "Action" }
    ]);

    menu.element.children[0].dispatchEvent(
      new FakeKeyboardEvent("keydown", { key: "Tab" })
    );
    assert.equal(menu.isOpen(), false);
    assert.equal(fakeDocument.activeElement, target);
    menu.destroy();
  });

  it("allows leaving a submenu containing only disabled items", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { label: "Options", subMenu: [{ label: "Unavailable", disabled: true }] }
    ]);
    const parent = menu.element.children[0];
    parent.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowRight" }));
    const subMenu = parent.querySelector(":scope > .jso-sub-menu");
    assert.equal(fakeDocument.activeElement, subMenu);
    subMenu.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowLeft" }));
    assert.equal(fakeDocument.activeElement, parent);
    assert.equal(parent.getAttribute("aria-expanded"), "false");
    menu.destroy();
  });

  it("shows shortcut hints and focuses items by their labels", () => {
    const hiddenMenu = createContextMenu({ closeOnMouseLeave: false });
    hiddenMenu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { label: "Copy", shortcut: "Ctrl+C" }
    ]);
    assert.equal(
      hiddenMenu.element.querySelector(".jso-shortcut"),
      null
    );
    hiddenMenu.destroy();

    const menu = createContextMenu({
      closeOnMouseLeave: false,
      showShortcuts: true
    });
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { label: "Copy", shortcut: "Ctrl+C" },
      { label: "Cut" }
    ]);

    const [copyItem, cutItem] = menu.element.children;
    assert.equal(copyItem.children[1].textContent, "Ctrl+C");
    assert.equal(copyItem.children[1].title, "Ctrl+C");
    copyItem.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "c" }));
    assert.equal(fakeDocument.activeElement, cutItem);
    menu.destroy();
  });

  it("toggles checkboxes and exclusive radio items", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    let checkedValue;
    const items = [
      {
        type: "checkbox",
        label: "Preview",
        checked: false,
        action: (_data, _file, checked) => {
          checkedValue = checked;
        }
      },
      { type: "radio", label: "Grid", checked: true, radioGroup: "layout" },
      { type: "radio", label: "List", checked: false, radioGroup: "layout" }
    ];
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), items);

    const [checkbox] = menu.element.children;
    checkbox.dispatchEvent(new FakeKeyboardEvent("keydown", { key: " " }));
    assert.equal(checkedValue, true);
    assert.equal(checkbox.getAttribute("aria-checked"), "true");
    assert.equal(menu.isOpen(), true);

    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), items);
    const [, first, second] = menu.element.children;
    second.click();
    assert.equal(first.getAttribute("aria-checked"), "false");
    assert.equal(second.getAttribute("aria-checked"), "true");
    assert.equal(menu.isOpen(), true);

    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), items);
    assert.equal(items[2].checked, true);
    const [, firstRadio, secondRadio] = menu.element.children;
    assert.equal(firstRadio.getAttribute("aria-checked"), "false");
    assert.equal(secondRadio.getAttribute("aria-checked"), "true");
    menu.destroy();
  });

  it("opens on touch long-press and suppresses the follow-up click", async () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    const target = new FakeElement();
    menu.attach(target, () => [{ label: "Action" }], { longPressMs: 5 });

    target.dispatchEvent(new FakePointerEvent("pointerdown"));
    await new Promise((resolve) => setTimeout(resolve, 15));
    assert.equal(menu.isOpen(), true);

    target.dispatchEvent(new FakePointerEvent("pointerup"));
    const click = new FakeMouseEvent("click", { cancelable: true });
    target.dispatchEvent(click);
    assert.equal(click.defaultPrevented, true);
    assert.equal(menu.isOpen(), true);
    menu.destroy();
  });

  it("renders a detail line, a destructive action and a safe link", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    const opened = [];
    const previousOpen = globalThis.window.open;
    globalThis.window.open = (url, target) => {
      opened.push({ url, target });
      return {};
    };
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { label: "Rename", detail: "Change the name", danger: true },
      { label: "Docs", href: "https://example.com/docs", target: "_blank" },
      { label: "Bad", href: "javascript:alert(1)" }
    ]);
    const [rename, docs, bad] = menu.element.children;
    assert.equal(rename.classList.contains("jso-is-danger"), true);
    assert.equal(rename.querySelector(".jso-label-text").textContent, "Rename");
    assert.equal(rename.querySelector(".jso-detail").textContent, "Change the name");
    docs.click();
    assert.deepEqual(opened, [{ url: "https://example.com/docs", target: "_blank" }]);
    assert.equal(menu.isOpen(), false);
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { label: "Bad", href: "javascript:alert(1)" }
    ]);
    menu.element.children[0].click();
    assert.equal(opened.length, 1);
    globalThis.window.open = previousOpen;
    menu.destroy();
    assert.equal(bad.getAttribute("role"), "menuitem");
  });

  it("opens submenus toward the start edge in RTL", () => {
    const previousWindow = fakeDocument.defaultView;
    fakeDocument.defaultView = {
      getComputedStyle: () => ({ direction: "rtl" })
    };
    try {
      const menu = createContextMenu({ closeOnMouseLeave: false });
      menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
        { label: "Parent", subMenu: [{ label: "Child" }] }
      ]);
      const parent = menu.element.children[0];
      parent.style.left = "800px";
      parent.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowLeft" }));
      const subMenu = parent.querySelector(":scope > .jso-sub-menu");
      assert.equal(subMenu.style.left, "700px");
      menu.destroy();
    } finally {
      fakeDocument.defaultView = previousWindow;
    }
  });

  it("loads submenu items when the submenu opens", async () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { label: "Recent", subMenu: () => Promise.resolve([{ label: "Report" }]) }
    ]);
    const parent = menu.element.children[0];
    parent.dispatchEvent(new FakeKeyboardEvent("keydown", { key: "ArrowRight" }));
    const subMenu = parent.querySelector(":scope > .jso-sub-menu");
    assert.equal(subMenu.getAttribute("aria-busy"), "true");
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(subMenu.querySelector(".jso-label").textContent, "Report");
    assert.equal(subMenu.getAttribute("aria-busy"), "false");
    menu.destroy();
  });

  it("opens when getItems returns a promise and ignores a stale one", async () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    const target = new FakeElement();
    let resolveItems;
    menu.attach(target, () => new Promise((resolve) => {
      resolveItems = resolve;
    }));
    const event = new FakeMouseEvent("contextmenu", { cancelable: true });
    target.dispatchEvent(event);
    assert.equal(event.defaultPrevented, true);
    assert.equal(menu.isOpen(), false);
    menu.close();
    resolveItems([{ label: "Later" }]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(menu.isOpen(), false);

    menu.attach(target, () => Promise.resolve([{ label: "Ready" }]));
    target.dispatchEvent(new FakeMouseEvent("contextmenu", { cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(menu.isOpen(), true);
    assert.equal(menu.element.children[0].querySelector(".jso-label").textContent, "Ready");
    menu.destroy();
  });

  it("reports current getItems promise failures and ignores stale failures", async () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    const target = new FakeElement();
    const errors = [];
    menu.element.addEventListener("contextmenu:error", (event) => {
      errors.push(event.detail.error);
    });

    let rejectItems;
    const unbindStale = menu.attach(target, () => new Promise((_resolve, reject) => {
      rejectItems = reject;
    }));
    target.dispatchEvent(new FakeMouseEvent("contextmenu", { cancelable: true }));
    menu.close();
    const staleError = new Error("stale");
    rejectItems(staleError);
    unbindStale();

    menu.attach(target, () => Promise.reject(new Error("current")));
    target.dispatchEvent(new FakeMouseEvent("contextmenu", { cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.equal(menu.isOpen(), false);
    assert.equal(errors.length, 1);
    assert.equal(errors[0].message, "current");
    menu.destroy();
  });

  it("does not open a disabled submenu on pointer hover", () => {
    const menu = createContextMenu({ closeOnMouseLeave: false });
    menu.open(new FakeMouseEvent("contextmenu", { cancelable: true }), [
      { label: "Unavailable", disabled: true, subMenu: [{ label: "Child" }] }
    ]);
    const parent = menu.element.children[0];

    parent.dispatchEvent(new FakePointerEvent("pointerenter", {
      pointerType: "mouse"
    }));

    assert.equal(parent.classList.contains("jso-is-active"), false);
    menu.destroy();
  });
});
