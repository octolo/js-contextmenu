import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setContent("<main></main>");
  await page.addStyleTag({
    path: resolve(process.cwd(), "packages/core/src/base.css")
  });
  await page.addScriptTag({
    path: resolve(process.cwd(), "packages/core/browser/js-contextmenu.js")
  });
});

async function openSampleSurface(page, component, options) {
  await page.evaluate(({ component, options }) => {
    const trigger = document.createElement("button");
    trigger.textContent = "Open surface";
    trigger.style.cssText = "position:fixed;left:200px;top:200px";
    const item = {
      label: "Surface content",
      icons: [{ icon: "★" }, { icon: "✎", name: "edit", label: "Edit" }]
    };
    const content = JSContextMenu.createContentRow(item);
    document.querySelector("main").append(trigger, content);
    const factories = {
      menu: () => JSContextMenu.createDropdownMenu(
        trigger, [item, { label: "Submenu", subMenu: [{ label: "Child" }] }], options
      ),
      tooltip: () => JSContextMenu.createTooltip(
        trigger, item, { ...options, delay: 0 }
      ),
      "tooltip-discovery": () => {
        trigger.dataset.jscmTooltip = item.label;
        return JSContextMenu.createTooltipDiscovery(document.body, {
          ...options, delay: 0, getContent: () => item
        });
      },
      toast: () => JSContextMenu.createToast(item, {
        ...options, duration: 0
      }),
      snackbar: () => JSContextMenu.createSnackbar(item, {
        ...options, duration: 0
      }),
      popover: () => JSContextMenu.createPopover(trigger, content, options),
      "hover-card": () => JSContextMenu.createHoverCard(
        trigger, content, options
      ),
      dialog: () => JSContextMenu.createDialog(content, options),
      "alert-dialog": () => JSContextMenu.createAlertDialog(trigger, {
        ...options, title: "Surface", description: "Surface content",
        cancelLabel: "Cancel", confirmLabel: "Confirm", onConfirm() {}
      }),
      drawer: () => JSContextMenu.createDrawer(content, options),
      lightbox: () => JSContextMenu.createLightbox(content, options)
    };
    window.sampleSurface = factories[component]();
    window.sampleContent = content;
    trigger.focus();
    window.sampleSurface.open?.();
    if (component === "menu") trigger.click();
  }, { component, options });
  await expect(page.locator(".jscm-context-menu.jscm-is-active")).toBeVisible();
}

test("layout helpers use flex and a responsive grid", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  const wide = await page.evaluate(() => {
    const row = JSContextMenu.createRow(
      [document.createElement("span"), document.createElement("span")],
      { columns: 2 }
    );
    const block = JSContextMenu.createBlock([document.createElement("span")]);
    document.querySelector("main").append(row, block);
    return {
      rowDisplay: getComputedStyle(row).display,
      rowColumns: getComputedStyle(row).gridTemplateColumns.split(" ").length,
      blockDisplay: getComputedStyle(block).display,
      blockDirection: getComputedStyle(block).flexDirection
    };
  });
  await page.setViewportSize({ width: 600, height: 800 });
  const narrowColumns = await page
    .locator(".jscm-row")
    .evaluate((row) => getComputedStyle(row).gridTemplateColumns.split(" ").length);

  expect(wide).toEqual({
    rowDisplay: "grid",
    rowColumns: 2,
    blockDisplay: "flex",
    blockDirection: "column"
  });
  expect(narrowColumns).toBe(1);
});

test("layouts have no implicit gaps and support explicit padding and margin", async ({ page }) => {
  await page.evaluate(() => {
    const row = JSContextMenu.createContentRow({
      label: "Header", padding: "0.75rem 1rem", margin: "0.5rem 1rem",
      border: "bottom"
    });
    const block = JSContextMenu.createContentBlock({
      type: "block", padding: "0.5rem", margin: "1rem 0", border: "top",
      items: [{ label: "Body" }]
    });
    document.querySelector("main").append(row, block);
  });
  const row = page.locator("main > .jscm-row");
  await expect(row).toHaveCSS("column-gap", "0px");
  await expect(row).toHaveCSS("padding", "12px 16px");
  await expect(row).toHaveCSS("margin", "8px 16px");
  await expect(row).toHaveCSS("border-bottom-width", "1px");
  await expect(row).toHaveCSS("border-top-width", "0px");
  const block = page.locator("main > .jscm-block");
  await expect(block).toHaveCSS("row-gap", "0px");
  await expect(block).toHaveCSS("padding", "8px");
  await expect(block).toHaveCSS("margin", "16px 0px");
  await expect(block).toHaveCSS("border-top-width", "1px");
  await expect(block).toHaveCSS("border-bottom-width", "0px");
  await expect(block.locator(":scope > .jscm-row")).toHaveText("Body");
  await expect(block.locator(".jscm-block")).toHaveCount(0);
});

test("invalid layout margins are rejected", async ({ page }) => {
  const messages = await page.evaluate(() => {
    return ["invalid", 42].map((margin) => {
      try {
        JSContextMenu.createRow([], { margin });
        return "accepted";
      } catch (error) {
        return error.message;
      }
    });
  });
  expect(messages).toEqual([
    "Layout margin must be a valid CSS spacing",
    "Layout margin must be a CSS spacing string"
  ]);
});

test("native spacing and deliberate theme spacing remain configurable", async ({ page }) => {
  await page.addStyleTag({ content: `
    .jscm-context-menu[data-jscm-theme="glass"] {
      --jscm-item-pad-block: 6px;
      --jscm-item-pad-inline: 9px;
    }
    .jscm-context-menu.enforced .jscm-item {
      padding: 4px !important;
    }
  ` });
  await page.evaluate(() => {
    window.menu = JSContextMenu.createContextMenu({ theme: "glass" });
    window.menu.open(new MouseEvent("contextmenu", {
      clientX: 100, clientY: 100
    }), [
      { label: "Theme spacing" },
      {
        label: "Configured spacing", padding: "10px 14px", margin: "3px 0",
        icons: [{ icon: "★" }, { name: "edit", label: "Edit", icon: "✎" }]
      }
    ]);
    const row = JSContextMenu.createContentRow({
      label: "Configured content", padding: "8px 12px", margin: "5px",
      icons: [{ icon: "★" }]
    });
    window.menu.element.append(row);
  });
  const menu = page.getByRole("menu");
  await expect(menu.getByText("Theme spacing").locator(".."))
    .toHaveCSS("padding", "6px 9px");
  const configured = menu.locator(".jscm-item").nth(1);
  await expect(configured).toHaveCSS("padding", "10px 14px");
  await expect(configured).toHaveCSS("margin", "3px 0px");
  const row = menu.locator(":scope > .jscm-content-row");
  await expect(row).toHaveCSS("padding", "8px 12px");
  await expect(row).toHaveCSS("margin", "5px");
  await menu.evaluate((element) => { element.classList.add("enforced"); });
  await expect(configured).toHaveCSS("padding", "4px");
});

test("glass backdrop remains visible behind rows while the menu scrolls", async ({ page }) => {
  await page.addStyleTag({
    path: resolve(process.cwd(), "packages/core/src/themes/glass.css")
  });
  await page.addStyleTag({ content: `
    body { background: rgb(255 0 0); }
    body .jscm-item { background-color: rgb(0 0 255 / 50%); }
    .jscm-context-menu[data-jscm-theme="glass"] {
      background-color: rgb(0 255 0 / 50%) !important;
      -webkit-backdrop-filter: none !important;
      backdrop-filter: none !important;
    }
    .jscm-context-menu[data-jscm-theme="glass"]::before {
      -webkit-backdrop-filter: none !important;
      backdrop-filter: none !important;
    }
    .jscm-context-menu[data-jscm-theme="glass"] .jscm-item {
      height: 32px;
      min-height: 32px;
    }
  ` });
  await page.evaluate(() => {
    window.menu = JSContextMenu.createContextMenu({ theme: "glass" });
    window.menu.open(new MouseEvent("contextmenu", {
      clientX: 100, clientY: 100
    }), Array.from({ length: 30 }, (_, index) => ({ label: `Row ${index}` })));
    window.menu.element.style.cssText +=
      "top:0;left:0;width:220px;height:120px;max-height:120px";
  });
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  const firstItem = menu.getByRole("menuitem").first();
  await expect(firstItem).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page.mouse.move(500, 500);
  const readPixel = async () => {
    const screenshot = await page.screenshot({
      clip: { x: 12, y: 12, width: 1, height: 1 }
    });
    return page.evaluate(async (imageData) => {
      const image = new Image();
      image.src = `data:image/png;base64,${imageData}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Missing screenshot canvas");
      context.drawImage(image, 0, 0);
      return [...context.getImageData(0, 0, 1, 1).data];
    }, screenshot.toString("base64"));
  };
  const before = await readPixel();
  await menu.evaluate((element) => { element.scrollTop = 120; });
  await expect.poll(() => menu.evaluate((element) => element.scrollTop))
    .toBe(120);
  await expect(menu.getByRole("menuitem").nth(3))
    .toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const after = await readPixel();
  expect(after).toEqual(before);
});

test("base CSS provides a minimal light and dark surface without a theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.evaluate(() => {
    window.menu = JSContextMenu.createContextMenu();
    window.menu.open(new MouseEvent("contextmenu", {
      clientX: 100, clientY: 100
    }), [{ label: "Item" }]);
  });
  const menu = page.getByRole("menu");
  const item = menu.getByRole("menuitem", { name: "Item" });
  await expect(menu).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(menu).toHaveCSS("color", "rgb(0, 0, 0)");
  await expect(menu).toHaveCSS("box-shadow", "none");
  await expect(menu).toHaveCSS("border-radius", "0px");
  await expect(item).toHaveCSS("padding", "0px");
  await page.evaluate(() => window.menu.setColorScheme("dark"));
  await expect(menu).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expect(menu).toHaveCSS("color", "rgb(255, 255, 255)");
  await page.addStyleTag({
    path: resolve(process.cwd(), "packages/core/src/themes/default.css")
  });
  await page.evaluate(() => window.menu.setTheme("default"));
  await expect(menu).not.toHaveCSS("box-shadow", "none");
  await expect(item).toHaveCSS("padding", "0px");
  await page.evaluate(() => window.menu.setTheme("none"));
  await expect(menu).toHaveCSS("box-shadow", "none");
  await expect(item).toHaveCSS("padding", "0px");
  await page.evaluate(() => {
    window.menu.destroy();
    window.menu = JSContextMenu.createContextMenu({
      theme: "none", colorScheme: "light", radius: "8px",
      itemStyle: { background: "#abcdef", color: "#123456" }
    });
    window.menu.open(new MouseEvent("contextmenu", {
      clientX: 100, clientY: 100
    }), [{ label: "Item" }]);
  });
  await expect(menu).toHaveCSS("background-color", "rgb(171, 205, 239)");
  await expect(menu).toHaveCSS("color", "rgb(18, 52, 86)");
  await expect(menu).toHaveCSS("border-radius", "8px");
});

for (const kind of [
  "menu", "tooltip", "tooltip-discovery", "toast", "snackbar",
  "popover", "hover-card", "dialog", "alert-dialog", "drawer", "lightbox"
]) {
  test(`${kind} themes preserve unthemed spacing and icon geometry`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const theme of ["default", "glass"]) {
      await page.addStyleTag({
        path: resolve(process.cwd(), `packages/core/src/themes/${theme}.css`)
      });
    }
    for (const size of ["small", "normal", "large"]) {
      const measurements = [];
      for (const theme of ["none", "default", "glass"]) {
        await openSampleSurface(page, kind, { label: "Surface", theme, size });
        measurements.push(await page.locator(".jscm-context-menu.jscm-is-active")
          .evaluate((surface) => [surface, ...surface.querySelectorAll("*")]
            .map((element) => {
              const style = getComputedStyle(element);
              const cell = element.matches(".jscm-inline-icon, .jscm-inline-action");
              return {
                className: element.className,
                margin: style.margin, padding: style.padding,
                rowGap: style.rowGap, columnGap: style.columnGap,
                ...(cell ? { width: style.width, height: style.height } : {}),
                ...(element.matches(".jscm-icon") ? { fontSize: style.fontSize } : {})
              };
            })));
        await page.evaluate(() => {
          window.sampleSurface.destroy();
          window.sampleContent.destroy();
          document.querySelector("main").replaceChildren();
        });
      }
      expect(measurements[1]).toEqual(measurements[0]);
      expect(measurements[2]).toEqual(measurements[0]);
    }
  });

  test(`${kind} clips painted children at strongly rounded corners`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openSampleSurface(page, kind, { label: "Surface", radius: "64px" });
    const surface = page.locator(".jscm-context-menu.jscm-is-active");
    await expect(surface).toBeVisible();
    const box = await surface.boundingBox();
    const corner = { x: box.x + 1, y: box.y + 1, width: 1, height: 1 };
    const center = {
      x: box.x + box.width / 2, y: box.y + box.height / 2, width: 1, height: 1
    };
    const cornerBefore = await page.screenshot({ clip: corner, scale: "css" });
    const centerBefore = await page.screenshot({ clip: center, scale: "css" });
    await surface.evaluate((element) => {
      const probe = document.createElement("div");
      probe.style.cssText =
        "position:absolute;inset:0;background:#ff0000;z-index:10";
      (element.querySelector(".jscm-tooltip-surface") ?? element).append(probe);
    });
    const cornerAfter = await page.screenshot({ clip: corner, scale: "css" });
    const centerAfter = await page.screenshot({ clip: center, scale: "css" });
    expect(centerAfter.equals(centerBefore)).toBe(false);
    expect(cornerAfter.equals(cornerBefore)).toBe(true);
  });
}

test("open glass submenu stays beside the parent menu", async ({ page }) => {
  await page.addStyleTag({
    path: resolve(process.cwd(), "packages/core/src/themes/glass.css")
  });
  await openSampleSurface(page, "menu", {
    theme: "glass",
    label: "Surface",
    itemStyle: {
      background: "#dbeafe",
      borderColor: "#93c5fd",
      color: "#0c4a6e",
      hoverBackground: "#0284c7",
      hoverColor: "#0c4a6e"
    }
  });
  const menu = page.locator(".jscm-context-menu.jscm-is-active:not(.jscm-sub-menu)");
  await menu.getByRole("menuitem", { name: "Submenu" }).hover();
  const submenu = page.locator(".jscm-sub-menu");
  await expect(submenu).toBeVisible();
  await expect(submenu.getByRole("menuitem", { name: "Child" })).toBeVisible();
  const geometry = await menu.evaluate((element) => {
    const sub = element.querySelector(".jscm-sub-menu");
    const menuRect = element.getBoundingClientRect();
    const subRect = sub.getBoundingClientRect();
    const child = sub.querySelector(".jscm-item");
    const hit = document.elementFromPoint(
      subRect.left + subRect.width / 2,
      subRect.top + Math.min(12, subRect.height / 2)
    );
    return {
      scrollLeft: element.scrollLeft,
      overflowY: getComputedStyle(element).overflowY,
      beside: subRect.left >= menuRect.right - 1 ||
        subRect.right <= menuRect.left + 1,
      hitsChild: hit === child || child.contains(hit),
      menuFill: getComputedStyle(element).backgroundColor,
      subFill: getComputedStyle(sub).backgroundColor,
      menuBorder: getComputedStyle(element).borderColor,
      subBorder: getComputedStyle(sub).borderColor
    };
  });
  expect(geometry.scrollLeft).toBe(0);
  expect(geometry.overflowY).toBe("auto");
  expect(geometry.beside).toBe(true);
  expect(geometry.hitsChild).toBe(true);
  expect(geometry.subFill).toBe(geometry.menuFill);
  expect(geometry.subBorder).toBe(geometry.menuBorder);
});

test("glass submenu inside a clipped block stays hittable", async ({ page }) => {
  await page.addStyleTag({
    path: resolve(process.cwd(), "packages/core/src/themes/glass.css")
  });
  await page.evaluate(() => {
    const trigger = document.createElement("button");
    trigger.textContent = "Open surface";
    trigger.style.cssText = "position:fixed;left:200px;top:200px";
    document.querySelector("main").append(trigger);
    window.sampleSurface = JSContextMenu.createDropdownMenu(trigger, [{
      type: "block",
      lines: 3,
      items: [
        { label: "One" },
        { label: "Two" },
        {
          label: "Shared",
          subMenu: [{ label: "Team" }, { label: "Public" }]
        },
        { label: "Four" },
        { label: "Five" }
      ]
    }], { theme: "glass", label: "Surface" });
    trigger.focus();
    trigger.click();
  });
  const menu = page.locator(".jscm-context-menu.jscm-is-active:not(.jscm-sub-menu)");
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: "Shared" }).hover();
  const submenu = page.locator(".jscm-sub-menu");
  await expect(submenu.getByRole("menuitem", { name: "Team" })).toBeVisible();
  const geometry = await menu.evaluate((element) => {
    const block = element.querySelector(".jscm-block");
    const sub = element.querySelector(".jscm-sub-menu");
    const menuRect = element.getBoundingClientRect();
    const subRect = sub.getBoundingClientRect();
    const child = sub.querySelector(".jscm-item");
    const hit = document.elementFromPoint(
      subRect.left + subRect.width / 2,
      subRect.top + Math.min(12, subRect.height / 2)
    );
    return {
      blockOverflow: getComputedStyle(block).overflow,
      beside: subRect.left >= menuRect.right - 1 ||
        subRect.right <= menuRect.left + 1,
      hitsChild: hit === child || child.contains(hit)
    };
  });
  expect(geometry.blockOverflow).toBe("clip");
  expect(geometry.beside).toBe(true);
  expect(geometry.hitsChild).toBe(true);
});

test("submenu carets share icon cells and mirror in RTL", async ({ page }) => {
  for (const direction of ["ltr", "rtl"]) {
    await openSampleSurface(page, "menu", { label: "Surface" });
    const menu = page.getByRole("menu").first();
    await menu.evaluate((element, dir) => { element.dir = dir; }, direction);
    const icon = menu.locator(".jscm-inline-icon:not(.jscm-sub-indicator)").first();
    const caret = menu.locator(".jscm-sub-indicator");
    await expect(caret).toHaveAttribute("aria-hidden", "true");
    await expect(caret).not.toHaveAttribute("tabindex");
    const iconBox = await icon.boundingBox();
    const caretBox = await caret.boundingBox();
    expect(caretBox.width).toBe(iconBox.width);
    expect(caretBox.height).toBe(iconBox.height);
    const glyph = caret.locator(".jscm-icon");
    await expect(glyph).toHaveClass(/jscm-caret/);
    await expect(glyph).toHaveText("›");
    await expect(glyph.locator("*")).toHaveCount(0);
    await expect(glyph).toHaveCSS("font-weight", "600");
    await expect(glyph).toHaveCSS("font-size", await icon.locator(".jscm-icon")
      .evaluate((element) => getComputedStyle(element).fontSize));
    await expect(glyph).toHaveCSS("transform",
      direction === "rtl" ? "matrix(-1, 0, 0, 1, 0, 0)" : "none");
    await page.evaluate(() => {
      window.sampleSurface.destroy();
      window.sampleContent.destroy();
      document.querySelector("main").replaceChildren();
    });
  }
});

test("nested rows and blocks fill the remaining height and scroll without moving their siblings", async ({ page }) => {
  const measurements = await page.evaluate(() => ["row", "block"].map((kind) => {
    const tall = document.createElement("div");
    tall.style.minHeight = "1000px";
    tall.textContent = "External content";
    const body = {
      ...(kind === "block" ? { type: "block" } : { label: "" }),
      grow: true, scroll: true, content: tall
    };
    const content = JSContextMenu.createContentBlock([
      { label: "Header" }, body, { label: "Footer" }
    ]);
    content.style.height = "400px";
    document.querySelector("main").append(content);
    const [header, middle, footer] = content.children;
    const gap = Number.parseFloat(getComputedStyle(content).rowGap);
    const expected = 400 - header.offsetHeight - footer.offsetHeight - gap * 2;
    middle.scrollTop = middle.scrollHeight;
    return {
      height: middle.getBoundingClientRect().height, expected,
      scrollTop: middle.scrollTop,
      footerBottom: footer.getBoundingClientRect().bottom - content.getBoundingClientRect().top,
      children: middle.querySelectorAll(".jscm-external").length
    };
  }));
  for (const result of measurements) {
    expect(result.height).toBeCloseTo(result.expected, 0);
    expect(result.height).toBeGreaterThan(200);
    expect(result.scrollTop).toBeGreaterThan(500);
    expect(result.footerBottom).toBeCloseTo(400, 0);
    expect(result.children).toBe(1);
  }
});

test("external HTML is sanitized while ordinary strings remain text", async ({ page }) => {
  await page.evaluate(() => {
    const content = JSContextMenu.createContentBlock([
      { label: "", content: "<em>Literal text</em>" },
      { type: "block", content: { html: '<strong>Formatted content</strong><script>window.executed = true</script><img src="x" onerror="window.executed = true"><a href="javascript:window.executed=true" style="position:fixed">Link</a><iframe srcdoc="<script>parent.executed=true</script>"></iframe>' } }
    ]);
    document.querySelector("main").append(content);
  });
  await expect(page.getByText("<em>Literal text</em>", { exact: true })).toBeVisible();
  await expect(page.locator("main em, main script, main iframe")).toHaveCount(0);
  await expect(page.locator("main strong")).toHaveText("Formatted content");
  await expect(page.locator("main [onerror], main [style], main a[href]")).toHaveCount(0);
  expect(await page.evaluate(() => window.executed)).toBeUndefined();
});

test("destroying a composition restores supplied DOM and cleans mounted descendants exactly once", async ({ page }) => {
  const result = await page.evaluate(() => {
    const original = document.querySelector("main");
    const input = document.createElement("input");
    input.value = "Preserved state";
    original.append(input);
    let cleanups = 0;
    const content = JSContextMenu.createContentBlock([
      { label: "", items: [
        { type: "block", content: input },
        { label: "", content(host) {
          host.append(document.createElement("button"));
          return () => { cleanups += 1; };
        } }
      ] }
    ]);
    document.body.append(content);
    input.value = "Edited state";
    content.destroy();
    content.destroy();
    return {
      cleanups, restored: input.parentNode === original,
      value: input.value, removed: !content.isConnected,
      comments: [...original.childNodes].filter((node) => node.nodeType === Node.COMMENT_NODE).length
    };
  });
  expect(result).toEqual({
    cleanups: 1, restored: true, value: "Edited state", removed: true, comments: 0
  });
});

test("a failed composition disposes children already mounted", async ({ page }) => {
  const result = await page.evaluate(() => {
    let cleanups = 0;
    let message;
    try {
      JSContextMenu.createContentBlock([
        { label: "", content: () => () => { cleanups += 1; } },
        { type: "unsupported" }
      ]);
    } catch (error) { message = error.message; }
    return { cleanups, message };
  });
  expect(result).toEqual({ cleanups: 1, message: "Unsupported content item" });
});

test("notifications and tooltips dispose mounted content and discovery handles nested actions", async ({ page }) => {
  await page.evaluate(() => {
    window.cleanups = 0;
    const mount = (host) => {
      host.textContent = "Mounted";
      return () => { window.cleanups += 1; };
    };
    const toast = JSContextMenu.createToast({ label: "", content: mount }, { duration: 0 });
    toast.close();
    const trigger = document.createElement("button");
    trigger.id = "target";
    trigger.textContent = "Target";
    document.querySelector("main").append(trigger);
    const row = { label: "Nested content", content: mount, items: [
      { label: "Child", inlineActions: [
        { name: "nested", label: "Nested action", icon: "×", closeOnActivate: true }
      ] }
    ] };
    const tooltip = JSContextMenu.createTooltip(trigger, row, { delay: 0 });
    window.interactive = tooltip.element.getAttribute("role");
    tooltip.destroy();
    trigger.dataset.jscmTooltip = "Nested content";
    trigger.addEventListener("jscm:tooltip-action", (event) => {
      window.action = event.detail.name;
    });
    window.discovery = JSContextMenu.createTooltipDiscovery(document.querySelector("main"), {
      delay: 0, getContent: () => row
    });
  });
  expect(await page.evaluate(() => window.interactive)).toBe("dialog");
  expect(await page.evaluate(() => window.cleanups)).toBe(2);
  await page.locator("#target").hover();
  const tooltip = page.getByRole("dialog", { name: "Nested content" });
  await tooltip.getByRole("button", { name: "Nested action" }).click();
  await expect(tooltip).toBeHidden();
  expect(await page.evaluate(() => window.action)).toBe("nested");
  await page.evaluate(() => window.discovery.destroy());
  expect(await page.evaluate(() => window.cleanups)).toBe(3);
});

test("rounded blocks, rows and content rows clip children to the radius", async ({ page }) => {
  await page.evaluate(() => {
    document.body.style.margin = "0";
    document.body.style.background = "#888888";
    const block = document.createElement("div");
    block.className = "jscm-block";
    block.style.cssText = "position:fixed;left:20px;top:20px;width:180px;height:48px;border-radius:16px;background:#fff";
    const blockChild = document.createElement("div");
    blockChild.style.cssText = "background:#ff0000;width:100%;height:48px";
    block.append(blockChild);

    const row = document.createElement("div");
    row.className = "jscm-row";
    row.style.cssText = "position:fixed;left:20px;top:90px;width:180px;height:48px;border-radius:16px;background:#fff";
    const rowChild = document.createElement("div");
    rowChild.style.cssText = "background:#ff0000;width:100%;height:48px";
    row.append(rowChild);

    const content = document.createElement("div");
    content.className = "jscm-content-row";
    content.style.cssText = "position:fixed;left:20px;top:160px;width:180px;height:48px;border-radius:16px;background:#fff";
    const contentChild = document.createElement("div");
    contentChild.style.cssText = "background:#ff0000;width:100%;height:48px";
    content.append(contentChild);

    const scrolling = document.createElement("div");
    scrolling.className = "jscm-block jscm-scroll";
    scrolling.style.cssText = "position:fixed;left:20px;top:230px;width:180px;height:40px;border-radius:16px";
    const tall = document.createElement("div");
    tall.style.height = "120px";
    scrolling.append(tall);

    document.body.append(block, row, content, scrolling);
  });

  for (const selector of [".jscm-block:not(.jscm-scroll)", ".jscm-row", ".jscm-content-row"]) {
    const sample = await page.locator(selector).evaluate((element) => {
      const child = element.firstElementChild;
      const rect = element.getBoundingClientRect();
      const corner = document.elementFromPoint(rect.left + 1, rect.top + 1);
      const center = document.elementFromPoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2
      );
      return {
        overflow: getComputedStyle(element).overflow,
        cornerHitsChild: corner === child || child.contains(corner),
        centerHitsChild: center === child || child.contains(center)
      };
    });
    expect(sample.overflow).toBe("clip");
    expect(sample.cornerHitsChild).toBe(false);
    expect(sample.centerHitsChild).toBe(true);
  }

  await expect(page.locator(".jscm-scroll")).toHaveCSS("overflow-y", "auto");
});
