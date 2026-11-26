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
      { label: "Parent", badge: { text: 0 }, subMenu: [
        { label: "Child", badge: { backgroundColor: "green", ariaLabel: "New" } }
      ] },
      { type: "checkbox", label: "Check", checked: true, badge: { text: "New" } },
      { type: "radio", label: "Radio", checked: false, radioGroup: "group", badge: {} }
    ];
    const editable = cloneItems(items);
    assert.deepEqual(toPublic(editable), items);
    editable[0].badge.text = 4;
    assert.equal(items[0].badge.text, 0);
    const exported = toPublic(editable);
    exported[1].badge.text = "Changed";
    assert.equal(editable[1].badge.text, "New");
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
