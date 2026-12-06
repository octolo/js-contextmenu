import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

describe("builder model", async () => {
  const builder = await import(pathToFileURL(resolve(root, "packages/builder/dist/index.js")).href);

  it("exports createContextMenuBuilder", () => {
    assert.equal(typeof builder.createContextMenuBuilder, "function");
  });

  it("round-trips and isolates badges on all item types and submenus", async () => {
    const result = await build({
      entryPoints: [resolve(root, "packages/builder/src/model.ts")],
      bundle: true,
      format: "esm",
      platform: "neutral",
      write: false
    });
    const source = result.outputFiles[0].text;
    const { cloneItems, toPublic } = await import(
      `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`
    );
    const items = [
      { label: "Parent", badge: { text: 0 }, detail: "A file", danger: true, href: "https://example.com", target: "_blank", subMenu: [
        { label: "Child", badge: { backgroundColor: "green", ariaLabel: "New" } },
        { type: "heading", label: "More actions" }
      ] },
      { type: "checkbox", label: "Check", checked: true, badge: { text: "New" }, detail: "Show more", danger: true },
      { type: "radio", label: "Radio", checked: false, radioGroup: "group", badge: {} },
      { type: "heading", label: "Other" },
      { type: "block", lines: 4, items: [
        { label: "Notes" },
        { type: "heading", label: "Older" }
      ] }
    ];
    const editable = cloneItems(items);
    assert.deepEqual(toPublic(editable), items);
    assert.equal(editable[3].type, "heading");
    assert.equal(editable[4].type, "block");
    assert.equal(editable[4].lines, 4);
    editable[0].badge.text = 4;
    assert.equal(items[0].badge.text, 0);
    const exported = toPublic(editable);
    exported[1].badge.text = "Changed";
    assert.equal(editable[1].badge.text, "New");
  });

  it("round-trips and isolates inline actions on items and submenus", async () => {
    const result = await build({
      entryPoints: [resolve(root, "packages/builder/src/model.ts")],
      bundle: true,
      format: "esm",
      platform: "neutral",
      write: false
    });
    const { cloneItems, toPublic } = await import(
      `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`
    );
    const actions = [{ name: "edit", label: "Edit", icon: { class: "icon", text: "edit" }, position: "left", closeOnActivate: true }];
    const items = [
      { label: "Parent", inlineActions: actions, subMenu: [{ label: "Child", inlineActions: actions }] },
      { type: "checkbox", label: "Check", checked: false, inlineActions: actions },
      { type: "radio", label: "Radio", checked: true, radioGroup: "g", inlineActions: actions }
    ];
    const editable = cloneItems(items);
    assert.deepEqual(toPublic(editable), items);
    editable[0].inlineActions[0].icon.text = "changed";
    assert.equal(actions[0].icon.text, "edit");
    const exported = toPublic(editable);
    exported[1].inlineActions[0].label = "Changed";
    assert.equal(editable[1].inlineActions[0].label, "Edit");
  });

  it("generates readable text from palette colors against light and dark backgrounds", async () => {
    const result = await build({
      entryPoints: [resolve(root, "packages/builder/src/palette.ts")],
      bundle: true,
      format: "esm",
      platform: "neutral",
      write: false
    });
    const { parseHexColor, contrastingColor, contrastRatio, mixColor } = await import(
      `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`
    );
    assert.deepEqual(parseHexColor("#abc"), [170, 187, 204]);
    assert.equal(parseHexColor("red"), undefined);
    const source = parseHexColor("#2979ff");
    for (const background of [[255, 255, 255], [42, 40, 36], source]) {
      const generated = parseHexColor(contrastingColor(source, background));
      assert.ok(contrastRatio(generated, background) >= 4.5);
      const border = parseHexColor(contrastingColor(source, background, 3));
      assert.ok(contrastRatio(border, background) >= 3);
      const hover = parseHexColor(contrastingColor(source, background, 1.5));
      assert.ok(contrastRatio(hover, background) >= 1.5);
    }
    assert.equal(contrastingColor([0, 0, 0], [255, 255, 255]), "#000000");
    assert.deepEqual(mixColor([255, 0, 0], [255, 255, 255], 0.12), [255, 224, 224]);
  });
});

describe("core exports", async () => {
  const core = await import(pathToFileURL(resolve(root, "packages/core/dist/index.js")).href);

  it("exports createContextMenu and helpers", () => {
    assert.equal(typeof core.createContextMenu, "function");
    assert.equal(typeof core.escapeText, "function");
    assert.equal(core.escapeText(`a<"b">`), "a&lt;&quot;b&quot;&gt;");
  });
});

describe("web component", () => {
  it("registers the renamed custom element", async () => {
    const previousHTMLElement = globalThis.HTMLElement;
    const previousCustomElements = globalThis.customElements;
    const registry = new Map();
    globalThis.HTMLElement = class {};
    globalThis.customElements = {
      get: (name) => registry.get(name),
      define: (name, element) => registry.set(name, element)
    };
    try {
      const component = await import(
        pathToFileURL(resolve(root, "packages/web-component/dist/index.js")).href
      );
      assert.equal(registry.get("js-contextmenu"), component.JSContextMenuElement);
    } finally {
      if (previousHTMLElement === undefined) delete globalThis.HTMLElement;
      else globalThis.HTMLElement = previousHTMLElement;
      if (previousCustomElements === undefined) delete globalThis.customElements;
      else globalThis.customElements = previousCustomElements;
    }
  });
});
