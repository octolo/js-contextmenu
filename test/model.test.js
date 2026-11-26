import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

describe("builder model", async () => {
  const builder = await import(pathToFileURL(resolve(root, "packages/builder/dist/index.js")).href);

  it("exports createContextMenuBuilder", () => {
    assert.equal(typeof builder.createContextMenuBuilder, "function");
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
