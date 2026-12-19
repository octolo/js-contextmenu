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

  it("exports the shared color palette helpers", () => {
    assert.deepEqual(builder.parseHexColor("#abc"), [170, 187, 204]);
    assert.equal(builder.toHex([170, 187, 204]), "#aabbcc");
    assert.equal(builder.contrastRatio([0, 0, 0], [255, 255, 255]), 21);
    assert.equal(
      builder.contrastingColor([0, 0, 0], [255, 255, 255]),
      "#000000"
    );
    assert.deepEqual(
      builder.mixColor([255, 0, 0], [255, 255, 255], 0.12),
      [255, 224, 224]
    );
  });

  it("exports appearance color presets for glass and opaque looks", () => {
    assert.ok(Array.isArray(builder.appearanceColorPresets));
    assert.ok(builder.appearanceColorPresets.length >= 4);
    const frosted = builder.appearanceColorPreset("frosted");
    assert.equal(frosted?.theme, "glass");
    assert.equal(frosted?.primaryColor, "#ffffff");
    assert.equal(frosted?.secondaryColor, "#1c1917");
    assert.equal(frosted?.itemStyle.background, "#ffffff");
    assert.equal(frosted?.itemStyle.backgroundBlur, undefined);
    assert.equal(frosted?.itemStyle.backgroundOpacity, undefined);
    const ink = builder.appearanceColorPreset("ink");
    assert.equal(ink?.theme, "default");
    assert.equal(ink?.itemStyle.backgroundBlur, undefined);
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
      ] },
      { label: "", grow: true, scroll: false, items: [
        { type: "block", grow: true, scroll: true, content: { html: "<strong>External content</strong>" } }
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
    exported[5].items[0].content.html = "Changed";
    assert.equal(editable[5].items[0].content.html, "<strong>External content</strong>");
    editable[5].items[0].content.html = "Edited";
    assert.equal(items[5].items[0].content.html, "<strong>External content</strong>");
  });

  it("renders nested menu and block headers consistently", async () => {
    const result = await build({
      entryPoints: [resolve(root, "packages/builder/src/model.ts")],
      bundle: true,
      format: "esm",
      platform: "neutral",
      write: false
    });
    const { renderTree } = await import(
      `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`
    );
    const html = renderTree([
      {
        id: "parent",
        label: "Parent",
        icon: "folder",
        subMenu: [{ id: "child", label: "Child" }]
      },
      {
        type: "block",
        id: "block",
        lines: 2,
        items: [{ id: "inside", label: "Inside" }]
      }
    ]);

    const submenuHeader = [
      '<div class="jscmb-nested" data-node-id="parent" data-capability-kind="action">',
      '<div class="jscmb-nested-header">',
      '<b class="jscmb-handle" title="folder">☰</b>',
      '<strong class="jscmb-name" title="Parent">',
      '<span class="jscmb-title">Parent</span><small>submenu</small></strong>'
    ].join("");
    const blockHeader = [
      '<div class="jscmb-nested" data-node-id="block" data-capability-kind="block">',
      '<div class="jscmb-nested-header">',
      '<b class="jscmb-handle" title="Block">☰</b>',
      '<strong class="jscmb-name" title="Block">',
      '<span class="jscmb-title">Block</span>',
      '<small>block, 2 lines</small></strong>'
    ].join("");

    assert.ok(html.includes(submenuHeader));
    assert.ok(html.includes(blockHeader));
    assert.doesNotMatch(html, /<svg\b/);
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
    const icons = [{ icon: { text: "★" } }, { name: "edit", label: "Edit", icon: "✎" }];
    const row = cloneItems([{ label: "Row", icons }]);
    assert.deepEqual(toPublic(row), [{ label: "Row", icons }]);
    row[0].icons[0].icon.text = "changed";
    assert.equal(icons[0].icon.text, "★");
  });

  it("generates readable text from palette colors against light and dark backgrounds", async () => {
    const result = await build({
      entryPoints: [resolve(root, "packages/builder/src/palette.ts")],
      bundle: true,
      format: "esm",
      platform: "neutral",
      write: false
    });
    const {
      parseHexColor, contrastingColor, contrastRatio, mixColor,
      createPaletteItemStyle, finalizePaletteItemStyle
    } = await import(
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
    const resolveBackground = (background, overlay) => parseHexColor(overlay ?? background);
    for (const scheme of ["light", "dark"]) {
      const palette = createPaletteItemStyle(
        {}, "#ff0080", "#ffffff", resolveBackground, scheme
      );
      const background = parseHexColor(palette.background);
      assert.ok(background[0] > background[2]);
      assert.ok(background[2] > background[1]);
      // Light secondary keeps a brand-tinted surface in both schemes (not crushed
      // to near-black when the surrounding chrome is dark).
      assert.ok(Math.min(...background) > 180);
      assert.ok(contrastRatio(parseHexColor(palette.color), background) >= 4.5);
      assert.ok(contrastRatio(parseHexColor(palette.borderColor), background) >= 3);
      const hover = parseHexColor(palette.hoverBackground);
      assert.ok(contrastRatio(hover, background) >= 1.5);
      assert.ok(contrastRatio(parseHexColor(palette.hoverColor), hover) >= 4.5);
      const darkOnly = createPaletteItemStyle(
        {}, "#ff0080", "", resolveBackground, "dark"
      );
      assert.ok(Math.max(...parseHexColor(darkOnly.background)) < 60);
      const explicit = {
        background: "#123456", color: "#ffffff", hoverBackground: "#000000"
      };
      const overridden = createPaletteItemStyle(
        explicit, "#ff0080", "#ffffff", resolveBackground, scheme
      );
      for (const [key, value] of Object.entries(explicit)) {
        assert.equal(overridden[key], value);
      }
      const glass = finalizePaletteItemStyle(palette, {}, { theme: "glass" });
      assert.equal(glass.background, palette.background);
      assert.equal(glass.backgroundOpacity, undefined);
      assert.equal(glass.hoverBackground, undefined);
      assert.equal(glass.hoverColor, undefined);
      assert.equal(glass.color, palette.color);
      const withHover = { ...palette, hoverBackground: "#112233" };
      const glassHover = finalizePaletteItemStyle(withHover, {
        hoverBackground: "#112233"
      }, { theme: "glass" });
      assert.equal(glassHover.hoverBackground, "#112233");
      assert.equal(glassHover.hoverBackgroundOpacity, undefined);
      assert.equal(glassHover.hoverColor, palette.hoverColor);
      const solidBg = finalizePaletteItemStyle(
        { background: "#abcdef" },
        { background: "#abcdef" },
        { theme: "glass" }
      );
      assert.equal(solidBg.background, "#abcdef");
      assert.equal(solidBg.backgroundOpacity, undefined);
    }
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
