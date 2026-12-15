import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import { build, transform } from "esbuild";

const preset = "/packages/builder/presets/index.html#dropdown";
const dialogPreset = "/packages/builder/presets/index.html#dialog";
const primitiveComponents = [
  "toast", "snackbar", "popover", "hover-card",
  "dialog", "alert-dialog", "drawer", "lightbox"
];
const presetIndex = "/packages/builder/presets/index.html";

async function chooseComponent(page, id) {
  const host = page.locator(".demo-component-select-host");
  await host.locator(".jdf-select-api-button").click();
  await host.locator(`[data-select-api-option="${id}"]`).click();
  await expect(page.locator("body")).toHaveAttribute("data-demo-preset-kind", id);
}

async function choosePreset(page, id, query) {
  const component = await page.evaluate((presetId) =>
    globalThis.JSContextMenuPresetCatalog.find((entry) => entry.id === presetId)
      ?.config.kind, id
  );
  if (!component) throw new Error(`Unknown preset: ${id}`);
  if (await page.locator("body").getAttribute("data-demo-preset-kind") !== component) {
    await chooseComponent(page, component);
  }
  const builder = page.locator('.demo-workspace-switch [data-demo-view="builder"]');
  const restoreBuilder = await builder.getAttribute("aria-pressed") === "false";
  if (restoreBuilder) await builder.click();
  const host = page.locator(".demo-preset-select-host");
  await host.locator(".jdf-select-api-button").click();
  const search = host.locator("[data-select-api-search]");
  if (query !== undefined) await search.fill(query);
  const option = host.locator(`[data-select-api-option="${id}"]`);
  await expect(option).toBeVisible();
  await option.click();
  await expect(page.locator("body")).toHaveAttribute("data-demo-preset", id);
  if (restoreBuilder) await builder.click();
}

async function chooseFramework(page, id) {
  const host = page.locator(".demo-framework-select-host");
  await host.locator(".jdf-select-api-button").click();
  const option = host.locator(`[data-select-api-option="${id}"]`);
  await expect(option).toBeVisible();
  await option.click();
  const name = id.split("-")[0];
  await expect(host.locator(".jdf-select-api-button"))
    .toContainText(name[0].toUpperCase() + name.slice(1));
}

async function addWorkspaceComponent(page, id) {
  const builder = page.locator('[data-demo-view="builder"]');
  if (await builder.getAttribute("aria-pressed") !== "true") await builder.click();
  await page.locator("[data-add-component]").click();
  const picker = page.getByRole("dialog", {
    name: "Add component or layout", exact: true
  });
  await picker.getByRole("searchbox").fill("");
  await picker.locator(`[data-add-preset="${id}"]`).click();
}

async function gotoEmptyBuilder(page) {
  await gotoDemoPage(page, `${presetIndex}#dropdown`);
  const toggle = page.locator('[data-demo-view="builder"]');
  if (await toggle.getAttribute("aria-pressed") !== "true") await toggle.click();
  while (await page.locator(".demo-workspace-component").count()) {
    await page.locator(".demo-workspace-component").first()
      .getByRole("button", { name: "Delete component", exact: true }).click();
  }
}

async function routeClassicAssets(page) {
  for (const asset of [
    "browser/js-contextmenu.js",
    "src/style.css",
    "src/base.css",
    "src/themes/default.css",
    "src/themes/glass.css"
  ]) {
    await page.route(`**/node_modules/@octolo/js-contextmenu/${asset}`,
      (route) => route.fulfill({
        path: fileURLToPath(new URL(
          `../../packages/core/${asset}`, import.meta.url
        ))
      }));
  }
}

async function gotoDemoPage(page, url) {
  await page.goto(url);
  await expect(page.locator("html")).toHaveAttribute("data-demo-ready", "true");
}

async function expectReadableText(locator, background = [0, 0, 0]) {
  const contrast = await locator.evaluate((element, background) => {
    const color = getComputedStyle(element).color.match(/\d+/g)
      .slice(0, 3).map(Number);
    return JSContextMenuBuilder.contrastRatio(color, background);
  }, background);
  expect(contrast).toBeGreaterThanOrEqual(4.5);
}

async function setGlobalSetting(page, name, value) {
  const drawer = page.getByRole("complementary", {
    name: "Global demo options"
  });
  const builder = page.locator('.demo-workspace-switch [data-demo-view="builder"]');
  const restoreBuilder = await builder.getAttribute("aria-pressed") === "false";
  if (restoreBuilder) await builder.click();
  if (await drawer.isHidden()) {
    await page.getByRole("button", { name: "Global options" }).click();
  }
  await drawer.locator(".demo-settings-form")
    .getByRole("combobox", { name }).selectOption(value);
  await drawer.getByRole("button", { name: "Close global options" }).click();
  if (restoreBuilder) await builder.click();
}

async function editContentLabel(page, text) {
  const drawer = page.locator(".demo-settings-drawer");
  const reopenOptions = await drawer.isVisible();
  if (reopenOptions) {
    await drawer.getByRole("button", { name: "Close global options" }).click();
  }
  const toggle = page.locator('.demo-workspace-switch [data-demo-view="builder"]');
  const restoreBuilder = await toggle.getAttribute("aria-pressed") === "false";
  if (restoreBuilder) await toggle.click();
  await openItemEditor(page, page.locator("#builder .jscmb-item").first());
  const dialog = page.locator("#builder dialog[open]");
  await dialog.getByLabel("Label", { exact: true }).fill(text);
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  if (restoreBuilder) await toggle.click();
  if (reopenOptions) {
    await page.getByRole("button", { name: "Global options" }).click();
  }
}

async function openItemEditor(page, item) {
  const edit = item.getByRole("button", { name: "Edit", exact: true });
  if (await edit.isVisible()) {
    await edit.click();
  } else {
    await item.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menu", { name: "Builder actions" })
      .getByRole("menuitem", { name: "Edit", exact: true }).click();
  }
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.emulateMedia({ colorScheme: "light" });
  await gotoDemoPage(page, preset);
});

test("the mixed workspace can return to empty and cycles one trigger per type", async ({ page }) => {
  await gotoEmptyBuilder(page);
  await expect(page.locator("[data-workspace-empty]")).toBeVisible();
  await expect(page.locator("[data-workspace-kind]")).toHaveCount(0);
  for (const id of ["toast", "toast-info", "dialog", "dialog"]) {
    await addWorkspaceComponent(page, id);
  }
  await expect(page.locator(".demo-workspace-component")).toHaveCount(4);
  await expect(page.locator("[data-workspace-kind]")).toHaveCount(2);
  const toast = page.locator('[data-workspace-kind="toast"]');
  await expect(toast).toHaveText("Show Toast (2)");
  await toast.click();
  await expect(page.locator(".jscm-toast")).toContainText("Record saved.");
  const modalTrigger = page.locator('[data-workspace-kind="dialog"]');
  await modalTrigger.focus();
  await page.keyboard.press("Enter");
  const firstModal = await modalTrigger.getAttribute("data-workspace-current");
  await expect(page.locator(`[data-workspace-instance="${firstModal}"]`))
    .toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  const secondModal = await modalTrigger.getAttribute("data-workspace-current");
  expect(secondModal).not.toBe(firstModal);
  await expect(page.locator(`[data-workspace-instance="${secondModal}"]`))
    .toBeVisible();
  await page.keyboard.press("Escape");
  await toast.click();
  await expect(page.locator(".jscm-toast")).toHaveCount(1);
  await expect(page.locator(".jscm-toast")).toContainText("A new version is available");
  await toast.click();
  await expect(page.locator(".jscm-toast")).toContainText("Record saved.");
  await page.locator(".demo-workspace-component").first()
    .getByRole("button", { name: "Delete component", exact: true }).click();
  await expect(toast).toHaveText("Show Toast (1)");
  await toast.click();
  await expect(page.locator(".jscm-toast")).toContainText("A new version is available");
  while (await page.locator(".demo-workspace-component").count()) {
    await page.locator(".demo-workspace-component").first()
      .getByRole("button", { name: "Delete component", exact: true }).click();
  }
  await expect(page.locator("[data-workspace-empty]")).toBeVisible();
  await expect(page.locator("[data-workspace-kind], .jscm-toast")).toHaveCount(0);
  await expect(page.locator("#demo-code")).toContainText("const components = [];");
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-demo-preset-kind", "menu");
  await expect(page.locator("[data-workspace-empty]")).toBeVisible();
});

test("the component catalogue fits a narrow workspace and searches presets", async ({ page }) => {
  await gotoEmptyBuilder(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("[data-add-component]").click();
  const picker = page.getByRole("dialog", {
    name: "Add component or layout", exact: true
  });
  const metrics = await picker.evaluate((element) => ({
    width: element.getBoundingClientRect().width,
    overflow: element.scrollWidth - element.clientWidth
  }));
  expect(metrics.width).toBeLessThanOrEqual(390);
  expect(metrics.overflow).toBeLessThanOrEqual(1);
  await picker.getByRole("searchbox").fill("no matching component");
  await expect(picker.getByText("No matching components.")).toBeVisible();
  await picker.getByRole("searchbox").fill("toast");
  await picker.locator('[data-add-preset="toast"]').click();
  await expect(page.locator(".demo-workspace-component")).toHaveCount(1);
  await expect(page.locator('[data-workspace-kind="toast"]')).toHaveCount(1);
});

test("the mixed workspace adds and activates every component type", async ({ page }) => {
  await gotoEmptyBuilder(page);
  const ids = [
    "dropdown", "tooltip", "tooltip-discovery", "toast", "snackbar",
    "popover", "hover-card", "dialog", "alert-dialog", "drawer", "lightbox"
  ];
  for (const id of ids) await addWorkspaceComponent(page, id);
  await expect(page.locator(".demo-workspace-component")).toHaveCount(ids.length);
  await expect(page.locator("[data-workspace-kind]")).toHaveCount(ids.length);
  await expect(page.locator("ul.jscm-context-menu")).toHaveCount(0);
  for (const id of ids) {
    const kind = id === "dropdown" ? "menu" : id;
    const trigger = page.locator(`[data-workspace-kind="${kind}"]`);
    await trigger.click();
    if (kind === "tooltip-discovery") {
      await expect(page.locator(".jscm-tooltip:visible")).toHaveCount(1);
    } else {
      const current = await trigger.getAttribute("data-workspace-current");
      await expect(page.locator(`[data-workspace-instance="${current}"]`))
        .toBeVisible();
    }
    if (["toast", "snackbar"].includes(kind)) {
      await page.getByRole("button", { name: "Dismiss notification" }).click();
    } else {
      await page.keyboard.press("Escape");
    }
  }
  await page.locator('[data-demo-view="code"]').click();
  await page.getByRole("button", { name: "HTML", exact: true }).click();
  await expect(page.locator("#demo-html"))
    .not.toContainText("demo-component-catalog");
  await page.reload();
  await expect(page.locator(".demo-workspace-component")).toHaveCount(ids.length);
  await expect(page.locator("[data-workspace-kind]")).toHaveCount(ids.length);
});

test("the Builder keeps one root header and adds editable layouts through its modal", async ({ page }) => {
  await gotoEmptyBuilder(page);
  await page.setViewportSize({ width: 390, height: 600 });
  for (const id of ["dialog", "dialog", "dialog", "layout-row", "layout-block"]) {
    await addWorkspaceComponent(page, id);
  }
  const header = page.locator(".demo-workspace-toolbar");
  const add = header.getByRole("button", { name: "Add root component or layout" });
  await expect(add).toHaveText("＋ Add root item");
  await expect(page.locator(".demo-workspace-component > summary")).toHaveCount(0);
  await expect(page.locator(
    ".demo-workspace-component .jscmb-root > .jscmb-nested-header:visible"
  )).toHaveCount(4);
  const scroller = page.locator(".demo-workspace-components");
  const before = await header.boundingBox();
  const scrollTop = await scroller.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
    return element.scrollTop;
  });
  expect(scrollTop).toBeGreaterThan(0);
  expect((await header.boundingBox()).y).toBe(before.y);
  await add.click();
  const picker = page.getByRole("dialog", {
    name: "Add component or layout", exact: true
  });
  await expect(picker).toHaveAttribute("aria-modal", "true");
  await expect(picker.locator('[data-add-preset="layout-row"]')).toBeVisible();
  await expect(picker.locator('[data-add-preset="layout-block"]')).toBeVisible();
  await picker.getByRole("button", { name: "Close component catalogue" }).click();
  await expect(add).toBeFocused();

  const row = page.locator('[data-workspace-node-kind="row"]');
  await openItemEditor(page, row.locator(
    ".jscmb-root > .jscmb-list > .jscmb-nested > .jscmb-nested-header"
  ));
  await row.locator("dialog[open]").getByLabel("Label", { exact: true })
    .fill("Root row content");
  await row.locator("dialog[open]").getByLabel("Padding", { exact: true })
    .fill("0.75rem 1rem");
  await row.locator("dialog[open]").getByRole("combobox", { name: "Border", exact: true })
    .selectOption("bottom");
  await row.locator("dialog[open]").getByRole("button", {
    name: "Save", exact: true
  }).click();
  await expect(page.locator(".demo-workspace-layouts"))
    .toContainText("Root row content");
  const layoutRow = page.locator(".demo-workspace-layouts > .jscm-row");
  await expect(layoutRow).toHaveCSS("padding", "12px 16px");
  await expect(layoutRow).toHaveCSS("border-bottom-width", "1px");
  for (const edge of ["top", "right", "left"]) {
    await expect(layoutRow).toHaveCSS(`border-${edge}-width`, "0px");
  }

  const block = page.locator('[data-workspace-node-kind="block"]');
  const blockHeader = block.locator(".jscmb-root > .jscmb-nested-header");
  const addRow = blockHeader.locator("[data-add-root]");
  if (await addRow.isVisible()) {
    await addRow.click();
  } else {
    await blockHeader.getByRole("button", { name: "More actions" }).click();
    await page.locator(".jscmb-action-menu")
      .getByText("Add row", { exact: true }).click();
  }
  await block.locator("dialog[open]").getByLabel("Label", { exact: true })
    .fill("Block child");
  await block.locator("dialog[open]").getByRole("button", {
    name: "Save", exact: true
  }).click();
  await expect(page.locator(".demo-workspace-layouts")).toContainText("Block child");
  await expect(page.locator("[data-workspace-kind]")).toHaveCount(1);
  await page.reload();
  await expect(page.locator(".demo-workspace-layouts"))
    .toContainText("Root row content");
  await expect(page.locator(".demo-workspace-layouts")).toContainText("Block child");
});

test("single-row components show one editable root with component actions", async ({ page }) => {
  await gotoEmptyBuilder(page);
  for (const id of ["layout-row", "toast", "tooltip"]) {
    await addWorkspaceComponent(page, id);
  }
  for (const kind of ["row", "toast", "tooltip"]) {
    const component = page.locator(`[data-workspace-node-kind="${kind}"]`);
    const root = component.locator(".jscmb-root");
    const row = root.locator(":scope > .jscmb-list > [data-node-id]");
    await expect(root.locator(":scope > .jscmb-nested-header")).toBeHidden();
    await expect(row).toHaveCount(1);
    await expect(row).toBeVisible();
    await expect(row.getByRole("button", { name: "Component options" })).toBeVisible();
    await expect(row.getByRole("button", { name: "Delete component" })).toBeVisible();
  }

  const component = page.locator('[data-workspace-node-kind="row"]');
  await openItemEditor(page, component.locator(".jscmb-item, .jscmb-nested-header").last());
  const editor = component.locator("dialog[open]");
  await editor.getByLabel("Label", { exact: true }).fill("Edited root");
  await editor.getByRole("button", { name: "Save", exact: true }).click();
  await expect(component.locator(".jscmb-root")).toContainText("Edited root");
  await component.getByRole("button", { name: "Component options" }).click();
  await expect(page.getByLabel("Component options JSON")).toBeVisible();
  await page.getByRole("complementary", { name: "Global demo options" })
    .getByRole("button", { name: "Close global options" }).click();
  await page.reload();
  await expect(page.locator('[data-workspace-node-kind="row"] .jscmb-root'))
    .toContainText("Edited root");
  await page.locator('[data-workspace-node-kind="row"]')
    .getByRole("button", { name: "Delete component" }).click();
  await expect(page.locator('[data-workspace-node-kind="row"]')).toHaveCount(0);
});

test("all presets keep the root Builder and reset the whole tree from a dynamic-form icon", async ({ page }) => {
  for (const kind of ["menu", "dialog", "tooltip"]) {
    if (kind !== "menu") await chooseComponent(page, kind);
    const builder = page.locator('[data-demo-view="builder"]');
    if (await builder.getAttribute("aria-pressed") !== "true") await builder.click();
    const header = page.locator(".demo-workspace-toolbar");
    const reset = header.locator(".jdf-combined-services-left")
      .getByRole("button", { name: "Reset preset" });
    const presetButton = header.locator(".jdf-select-api-button");
    const resetBox = await reset.boundingBox();
    const presetBox = await presetButton.boundingBox();
    const addBox = await header.locator("[data-add-component]").boundingBox();
    expect(resetBox.x + resetBox.width).toBeLessThanOrEqual(presetBox.x);
    expect(addBox.y).toBeGreaterThanOrEqual(presetBox.y + presetBox.height);
    await expect(header.locator("[data-component-count]")).toHaveCount(0);
    await expect(reset).toHaveAttribute("type", "button");
    await expect(reset).toHaveAttribute("data-field-service-action", "resetPreset");
    await expect(reset).toHaveText("↻");
    await addWorkspaceComponent(page, "layout-block");
    await expect(page.locator(".demo-workspace-component")).toHaveCount(2);
    await reset.click();
    await expect(page.locator(".demo-workspace-component")).toHaveCount(1);
    await expect(page.locator(`[data-workspace-node-kind="${kind}"]`)).toHaveCount(1);
    await expect(header.locator("[data-add-component]")).toBeVisible();
    await page.reload();
    await expect(page.locator(".demo-workspace-component")).toHaveCount(1);
  }
  await page.locator(".demo-component-select-host .jdf-select-api-button").click();
  await expect(page.locator('[data-select-api-option="workspace"]')).toHaveCount(0);
});

test("the component modal has a balanced shared row header and closes on Escape", async ({ page }) => {
  const builder = page.locator('[data-demo-view="builder"]');
  if (await builder.getAttribute("aria-pressed") !== "true") await builder.click();
  const add = page.getByRole("button", { name: "Add root component or layout" });
  await add.click();
  const picker = page.getByRole("dialog", { name: "Add component or layout", exact: true });
  const header = picker.locator(".demo-component-catalog-heading.jscm-row");
  await expect(header).toHaveCSS("padding", "12px 16px");
  await expect(header).toHaveCSS("border-bottom-width", "1px");
  for (const edge of ["top", "right", "left"]) {
    await expect(header).toHaveCSS(`border-${edge}-width`, "0px");
  }
  await expect(header.getByRole("heading", { name: "Add component or layout" }))
    .toBeVisible();
  await expect(header.getByRole("button", { name: "Close component catalogue" }))
    .toBeVisible();
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(add).toBeFocused();
});

for (const width of [320, 1280]) {
  test(`item editor stays readable and preserves settings at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 650 });
    await page.locator('[data-demo-view="builder"]').click();
    const item = page.locator("#builder .jscmb-item").first();
    await openItemEditor(page, item);
    const editor = page.getByRole("dialog", { name: "Edit item" });
    const bounds = await editor.boundingBox();
    expect(bounds.width).toBeLessThanOrEqual(width - 8);
    if (width === 1280) expect(bounds.width).toBeGreaterThan(800);
    await expect(editor.getByRole("heading", { name: "Content" })).toBeVisible();
    await expect(editor.getByRole("heading", { name: "Appearance" })).toBeVisible();
    await expect(editor.getByRole("heading", { name: "Behavior" })).toBeVisible();
    await expect(editor.getByRole("radio", { name: "General" })).toBeChecked();
    await expect(editor.getByRole("radio", { name: "Icons" })).toBeVisible();

    await editor.getByLabel("Notification badge").check();
    await editor.getByLabel("Text or number (empty for a dot)").fill("3");
    const colorPicker = editor.getByLabel("Choose text color");
    await expect(colorPicker).toHaveAttribute("type", "color");
    const colorText = editor.getByLabel("Text color", { exact: true });
    await colorText.fill("rebeccapurple");
    await colorText.dispatchEvent("change");
    await expect(colorPicker).toHaveValue("#663399");
    await colorPicker.fill("#123456");
    await expect(colorText).toHaveValue("#123456");
    const backgroundText = editor.getByLabel("Background color", { exact: true });
    const backgroundPicker = editor.getByLabel("Choose background color");
    await expect(backgroundPicker).toHaveAttribute("type", "color");
    await backgroundText.fill("rgba(10, 20, 30, 0.5)");
    await backgroundText.dispatchEvent("change");
    await expect(backgroundPicker).toHaveValue("#0a141e");
    await editor.getByLabel("Destructive").check();
    const header = editor.locator(".jscmb-dialog-header");
    const footer = editor.locator("menu");
    const top = await header.boundingBox();
    const bottom = await footer.boundingBox();
    await editor.locator(".jscmb-dialog-body").evaluate((body) => {
      body.scrollTop = body.scrollHeight;
    });
    expect((await header.boundingBox()).y).toBeCloseTo(top.y, 0);
    expect((await footer.boundingBox()).y).toBeCloseTo(bottom.y, 0);
    await expect(editor.getByRole("radio", { name: "Icons" })).toBeVisible();
    await editor.getByRole("button", { name: "Save", exact: true }).click();
    await openItemEditor(page, page.locator("#builder .jscmb-item").first());
    await expect(editor.getByLabel("Notification badge")).toBeChecked();
    await expect(editor.getByLabel("Text or number (empty for a dot)")).toHaveValue("3");
    await expect(editor.getByLabel("Text color", { exact: true })).toHaveValue("#123456");
    await expect(colorPicker).toHaveValue("#123456");
    await expect(backgroundText).toHaveValue("rgba(10, 20, 30, 0.5)");
    await expect(backgroundPicker).toHaveValue("#0a141e");
    await expect(editor.getByLabel("Destructive")).toBeChecked();
    await editor.getByRole("button", { name: "Cancel", exact: true }).click();
  });
}

test("icons share one list while shortcut and link use switches", async ({ page }) => {
  await page.locator('[data-demo-view="builder"]').click();
  await openItemEditor(page, page.locator("#builder .jscmb-item").first());
  const editor = page.getByRole("dialog", { name: "Edit item" });
  const shortcut = editor.getByRole("checkbox", { name: "Shortcut", exact: true });
  const link = editor.getByRole("checkbox", { name: "Link", exact: true });
  const symbol = editor.locator("[data-inline-icon-text]");
  const general = editor.getByRole("radio", { name: "General" });
  const icons = editor.getByRole("radio", { name: "Icons" });
  await expect(general).toBeChecked();
  await expect(symbol).toBeHidden();
  await icons.check();
  await expect(symbol).toHaveValue("▣");
  await general.check();
  await shortcut.check();
  await editor.getByLabel("Displayed shortcut").fill("Ctrl+O");
  await link.check();
  await editor.getByLabel("Link URL", { exact: true }).fill("https://example.com");
  await editor.getByLabel("Link target", { exact: true }).fill("_blank");
  await editor.getByRole("button", { name: "Save", exact: true }).click();

  await openItemEditor(page, page.locator("#builder .jscmb-item").first());
  await expect(shortcut).toBeChecked();
  await expect(link).toBeChecked();
  await expect(editor.getByLabel("Displayed shortcut")).toHaveValue("Ctrl+O");
  await expect(editor.getByLabel("Link target", { exact: true })).toHaveValue("_blank");
  await icons.check();
  await editor.getByRole("button", { name: "Remove icon" }).click();
  await general.check();
  await shortcut.uncheck();
  await link.uncheck();
  await editor.getByRole("button", { name: "Cancel", exact: true }).click();
  await openItemEditor(page, page.locator("#builder .jscmb-item").first());
  await icons.check();
  await expect(symbol).toHaveValue("▣");
  await general.check();
  await expect(shortcut).toBeChecked();
  await expect(link).toBeChecked();
  await icons.check();
  await editor.getByRole("button", { name: "Remove icon" }).click();
  await general.check();
  await shortcut.uncheck();
  await link.uncheck();
  await editor.getByRole("button", { name: "Save", exact: true }).click();
  await openItemEditor(page, page.locator("#builder .jscmb-item").first());
  await expect(shortcut).not.toBeChecked();
  await expect(link).not.toBeChecked();
  await icons.check();
  await expect(symbol).toHaveCount(0);
  await general.check();
  await editor.getByLabel("Detail", { exact: true }).fill("Updated");
  await editor.getByRole("button", { name: "Save", exact: true }).click();
  await openItemEditor(page, page.locator("#builder .jscmb-item").first());
  await expect(shortcut).not.toBeChecked();
  await expect(link).not.toBeChecked();
});

test("editor section selector preserves edits and reveals invalid fields", async ({ page }) => {
  await page.locator('[data-demo-view="builder"]').click();
  await openItemEditor(page, page.locator("#builder .jscmb-item").first());
  const editor = page.getByRole("dialog", { name: "Edit item" });
  const general = editor.getByRole("radio", { name: "General" });
  const icons = editor.getByRole("radio", { name: "Icons" });
  const label = editor.getByLabel("Label", { exact: true });
  await label.fill("");
  await icons.check();
  await editor.getByRole("button", { name: "Save", exact: true }).click();
  await expect(general).toBeChecked();
  await expect(label).toBeFocused();
  await label.fill("Updated label");
  await icons.check();
  await editor.getByRole("button", { name: "Add icon" }).click();
  await general.check();
  await editor.getByRole("button", { name: "Save", exact: true }).click();
  await expect(icons).toBeChecked();
  await expect(editor.locator("[data-inline-icon-text]").last()).toBeFocused();
  await editor.getByRole("button", { name: "Remove icon" }).last().click();
  await general.check();
  await expect(label).toHaveValue("Updated label");
  await editor.locator('select[name="itemType"]').selectOption("heading");
  await expect(icons).toBeDisabled();
  await editor.locator('select[name="itemType"]').selectOption("action");
  await expect(icons).toBeEnabled();
  await editor.getByRole("button", { name: "Save", exact: true }).click();
  await openItemEditor(page, page.locator("#builder .jscmb-item").first());
  await expect(label).toHaveValue("Updated label");
  await expect(general).toBeChecked();
});

test("the compact color toggle stays in the centered-component top menu", async ({ page }) => {
  const toggle = page.locator("[data-demo-scheme-toggle]");
  await expect(page.locator(".demo-component-select-host .jdf-select-api-button"))
    .toHaveCount(1);
  await expect(page.locator(".demo-header .demo-preset-select-host")).toHaveCount(0);
  await expect(page.locator(".demo-framework-select-host .jdf-select-api-button"))
    .toHaveCount(1);
  await expect(toggle).toHaveCount(1);
  await expect(page.locator(".demo-header [data-demo-scheme-toggle]")).toHaveCount(1);
  await expect(page.locator(".demo-workspace-switch [data-demo-scheme-toggle]"))
    .toHaveCount(0);
  await expect(toggle).toHaveAttribute("data-demo-scheme", "auto");
  await expect(toggle.locator(".demo-symbol")).toHaveText("◐");
  await expect(toggle).toHaveAttribute("aria-label", "Switch to dark interface");
  const componentBounds = await page.locator(".demo-component-select-host")
    .boundingBox();
  const selectorsBounds = await page.locator(".demo-selectors").boundingBox();
  const headerBounds = await page.locator(".demo-header-inner").boundingBox();
  expect(componentBounds).not.toBeNull();
  expect(selectorsBounds).not.toBeNull();
  expect(headerBounds).not.toBeNull();
  expect(Math.abs(
    (selectorsBounds.x + selectorsBounds.width / 2) -
    (headerBounds.x + headerBounds.width / 2)
  )).toBeLessThan(1);
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileSelectorsBounds = await page.locator(".demo-selectors").boundingBox();
  const controlsBounds = await page.locator(".demo-header-controls").boundingBox();
  expect(mobileSelectorsBounds).not.toBeNull();
  expect(controlsBounds).not.toBeNull();
  expect(Math.abs(
    (mobileSelectorsBounds.x + mobileSelectorsBounds.width / 2) -
    (controlsBounds.x + controlsBounds.width / 2)
  )).toBeLessThan(1);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(toggle).toHaveAttribute("aria-label", "Switch to light interface");
  await expect(page.locator("html")).toHaveAttribute("data-demo-scheme", "auto");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(toggle).toHaveAttribute("aria-label", "Switch to dark interface");
  await toggle.click();
  await expect(toggle).toHaveAttribute("data-demo-scheme", "dark");
  await expect(toggle.locator(".demo-symbol")).toHaveText("☾");
  await toggle.click();
  await expect(toggle).toHaveAttribute("data-demo-scheme", "light");
  await expect(toggle).toHaveAttribute(
    "aria-label",
    "Switch to automatic interface mode"
  );
  await toggle.click();
  await expect(toggle).toHaveAttribute("data-demo-scheme", "auto");
  await expect(toggle.locator(".demo-symbol")).toHaveText("◐");
});

test("preset and actions stay inside the Builder panel", async ({ page }) => {
  const builderToggle = page.locator('.demo-workspace-switch [data-demo-view="builder"]');
  await builderToggle.click();
  const builder = page.locator(".demo-builder-panel");
  const toolbar = builder.locator(".demo-workspace-toolbar");
  const settings = page.getByRole("button", { name: "Global options", exact: true });
  const add = page.getByRole("button", { name: "Add root component or layout" });
  const preset = page.locator(".demo-preset-select-host .jdf-select-api-button");
  const presetFrame = page.locator(".demo-preset-select-host .jdf-control-frame");
  const drawer = page.getByRole("complementary", { name: "Global demo options" });
  await expect(page.locator(".demo-header .demo-settings-toggle")).toHaveCount(0);
  await expect(toolbar.locator(".demo-preset-select-host")).toHaveCount(1);
  await expect(toolbar.locator(".demo-settings-toggle")).toHaveCount(1);
  await expect(settings.locator('.demo-symbol[aria-hidden="true"]')).toHaveText("⚙");
  await expect(toolbar.locator("[data-add-component]")).toHaveCount(1);
  await expect(toolbar).toHaveCSS("border-bottom-style", "dotted");
  await expect(toolbar).toHaveCSS("border-bottom-width", "1px");
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const presetBox = await presetFrame.boundingBox();
    const settingsBox = await settings.boundingBox();
    const addBox = await add.boundingBox();
    const builderBox = await builder.boundingBox();
    const toolbarBox = await toolbar.boundingBox();
    const componentBox = await builder.locator(".demo-workspace-component").first()
      .boundingBox();
    expect(toolbarBox.x).toBeCloseTo(builderBox.x + 1, 0);
    expect(toolbarBox.x + toolbarBox.width)
      .toBeCloseTo(builderBox.x + builderBox.width - 1, 0);
    expect(presetBox.x).toBeGreaterThanOrEqual(builderBox.x);
    expect(addBox.x + addBox.width).toBeLessThanOrEqual(builderBox.x + builderBox.width);
    expect(settingsBox.y).toBeGreaterThanOrEqual(presetBox.y + presetBox.height);
    expect(settingsBox.y - presetBox.y - presetBox.height).toBeCloseTo(
      componentBox.y - settingsBox.y - settingsBox.height - 1, 0
    );
    expect(toolbarBox.y + toolbarBox.height - settingsBox.y - settingsBox.height)
      .toBeCloseTo(componentBox.y - toolbarBox.y - toolbarBox.height + 1, 0);
    expect(settingsBox.y).toBeCloseTo(addBox.y, 0);
    expect(settingsBox.x + settingsBox.width).toBeLessThanOrEqual(addBox.x);
    expect(addBox.x + addBox.width).toBeLessThanOrEqual(width);
    await settings.click();
    await expect(drawer).toBeVisible();
    await expect(settings).toHaveAttribute("aria-expanded", "true");
    await expect(drawer.getByRole("slider", { name: "Text angle" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(settings).toHaveAttribute("aria-expanded", "false");
    await expect(settings).toBeFocused();
  }
  await builderToggle.click();
  await expect(preset).toBeHidden();
  await expect(settings).toBeHidden();
  await expect(add).toBeHidden();
  await builderToggle.click();
  await add.click();
  const picker = page.getByRole("dialog", { name: "Add component or layout" });
  await picker.locator('[data-add-preset="layout-row"]').click();
  await expect(page.locator('[data-workspace-node-kind="row"]')).toBeVisible();
});

test("global menu theme stays separate from workspace interface mode", async ({ page }) => {
  await expect(page.locator("#builder .jscmb-theme-bar .jscmb-scheme")).toBeHidden();
  await page.getByRole("button", { name: "Switch to dark interface" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-demo-scheme", "dark");

  await setGlobalSetting(page, "Theme", "glass");
  await expect(page.locator("html")).toHaveAttribute("data-demo-scheme", "dark");
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ))).toMatchObject({ demoScheme: "dark", menuTheme: "glass" });

  await page.locator('[data-workspace-kind="menu"]').click();
  const menu = page.locator("ul.jscm-context-menu:visible").first();
  await expect(menu)
    .toHaveAttribute("data-jscm-theme", "glass");
  await expect(menu).toHaveCSS("color", "rgb(238, 241, 247)");
  await expect.poll(() => menu.evaluate((element) =>
    getComputedStyle(element, "::before").backdropFilter
  )).toContain("blur");

  await page.keyboard.press("Escape");
  await setGlobalSetting(page, "Theme", "default");
  await page.locator('[data-workspace-kind="menu"]').click();
  const defaultMenu = page.locator("ul.jscm-context-menu:visible").first();
  await expect(defaultMenu).toHaveAttribute("data-jscm-theme", "default");
  await expect(defaultMenu).toHaveCSS("color", "rgb(238, 241, 247)");
  await expect.poll(() => defaultMenu.evaluate((element) =>
    getComputedStyle(element, "::before").backdropFilter
  )).not.toContain("blur");
});

test("no theme is available globally and persists for components", async ({ page }) => {
  await setGlobalSetting(page, "Theme", "none");
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ).menuTheme)).toBe("none");
  for (const [presetId, kind] of [
    ["dropdown", "menu"], ["tooltip-actions", "tooltip"],
    ["tooltip-independent", "tooltip-discovery"], ["dialog", "dialog"],
    ["toast", "toast"]
  ]) {
    await choosePreset(page, presetId);
    const trigger = page.locator(`[data-workspace-kind="${kind}"]`);
    if (kind.startsWith("tooltip")) await trigger.hover();
    else await trigger.click();
    const selector = {
      menu: ".jscm-context-menu:not(.jscm-tooltip)",
      tooltip: ".jscm-tooltip",
      "tooltip-discovery": ".jscm-tooltip",
      dialog: ".jscm-dialog",
      toast: ".jscm-toast"
    }[kind];
    const overlay = page.locator(`${selector}:visible`).first();
    await expect(overlay).toHaveAttribute("data-jscm-theme", "none");
    await expect(overlay).toHaveCSS("box-shadow", "none");
    await expect(overlay).toHaveCSS("border-radius", "0px");
    await page.keyboard.press("Escape");
  }
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-demo-ready", "true");
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  await page.getByRole("button", { name: "Global options" }).click();
  await expect(page.getByRole("combobox", { name: "Theme" })).toHaveValue("none");
});

test("menu preset options stay in Options and override the preset configuration", async ({ page }) => {
  await gotoDemoPage(page, `${presetIndex}#shortcuts`);
  await expect(page.locator(".demo-preset-content #preset-controls")).toHaveCount(0);
  await expect(page.locator(".demo-settings-drawer #preset-controls")).toBeAttached();
  await page.locator('[data-demo-view="builder"]').click();
  await page.getByRole("button", { name: "Component options" }).click();
  await expect(page.locator("#preset-controls")).toBeVisible();
  const options = page.getByLabel("Component options JSON");
  await options.fill(JSON.stringify({ showShortcuts: false }));
  await page.getByRole("button", { name: "Apply component settings" }).click();
  const drawer = page.getByRole("complementary", {
    name: "Global demo options"
  });
  await drawer.getByRole("button", { name: "Close global options" }).click();
  await page.locator('[data-workspace-kind="menu"]').click();
  let menu = page.locator("ul.jscm-context-menu:visible").first();
  await expect(menu.getByText("Ctrl+C")).toHaveCount(0);

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Global options" }).click();
  await options.fill(JSON.stringify({ showShortcuts: true }));
  await page.getByRole("button", { name: "Apply component settings" }).click();
  await drawer.getByRole("button", { name: "Close global options" }).click();
  await page.locator('[data-workspace-kind="menu"]').click();
  menu = page.locator("ul.jscm-context-menu:visible").first();
  await expect(menu.getByText("Ctrl+C")).toBeVisible();
});

test("global options apply via the dynamic form and playground persists", async ({ page }) => {
  const builder = page.locator('.demo-workspace-switch [data-demo-view="builder"]');
  await builder.click();
  await page.getByRole("button", { name: "Global options" }).click();
  const globalForm = page.locator(".demo-settings-form");
  await expect(globalForm.locator(".demo-settings-form-content.jdf-form"))
    .toBeVisible();
  await globalForm.getByRole("combobox", { name: "Size" }).selectOption("large");
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ))).toMatchObject({ menuSize: "large" });

  await page.getByRole("complementary", { name: "Global demo options" })
    .getByRole("button", { name: "Close global options" }).click();
  await builder.click();
  await expect(page.locator("html")).toHaveAttribute("data-demo-view", "playground");
  await expect(page.locator(".jscmb-structure")).toBeHidden();
  await expect(page.locator(".demo-playground-panel")).toBeVisible();
  await expect(page.locator("#demo-code-panel")).toBeHidden();
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ))).toMatchObject({ menuSize: "large", view: "playground" });

  await gotoDemoPage(page, presetIndex);
  await expect(page.getByRole("navigation", { name: "Workspace layout" })).toBeVisible();
  await choosePreset(page, "simple");
  await expect(page.locator("html")).toHaveAttribute("data-demo-view", "playground");
  await expect(page.locator(".jscmb-structure")).toBeHidden();
});

for (const width of [320, 1280]) {
  test(`options drawer keeps controls compact and aligned at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme: "light" });
    await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
    await page.getByRole("button", { name: "Global options" }).click();
    const form = page.locator(".demo-settings-form-content").first();
    const swatch = form.getByLabel("Primary color", { exact: true });
    await expect(swatch).toBeVisible();
    await expect(form.getByRole("checkbox", {
      name: /^(Use |Customize )/
    })).toHaveCount(0);
    await swatch.fill("#123456");
    await swatch.dispatchEvent("change");
    await expect.poll(() => page.evaluate(() => JSON.parse(
      localStorage.getItem("jscm-demo-preferences")
    ).primaryColor)).toBe("#123456");

    for (const scheme of ["dark", "light"]) {
      if (await page.locator("html").getAttribute("data-demo-scheme") !== scheme) {
        await page.locator(".demo-scheme-toggle").click();
      }
      await expect(page.locator("html")).toHaveAttribute("data-demo-scheme", scheme);
      const layout = await form.evaluate((element) => {
        const rect = (name) => element.querySelector(`[name="${name}"]`)
          .getBoundingClientRect();
        const tops = (names) => names.map((name) => rect(name).top);
        const drawer = element.closest(".demo-settings-drawer");
        return {
          height: element.getBoundingClientRect().height,
          overflow: drawer.scrollWidth - drawer.clientWidth,
          dimensions: tops(["theme", "size"]),
          borders: tops(["radius", "borderWidth"]),
          flags: tops(["bold", "italic", "underline"]),
          colors: [...element.querySelectorAll(".demo-settings-color")]
            .map((row) => {
              const label = row.querySelector(".jdf-combined-label")
                .getBoundingClientRect();
              const color = row.querySelector('input[type="color"]')
                .getBoundingClientRect();
              return Math.abs(
                label.top + label.height / 2 - color.top - color.height / 2
              );
            })
        };
      });
      expect(layout.height).toBeLessThan(600);
      expect(layout.overflow).toBeLessThanOrEqual(1);
      for (const tops of [layout.dimensions, layout.borders, layout.flags]) {
        expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(1);
      }
      for (const delta of layout.colors) expect(delta).toBeLessThan(1);
    }
    await form.getByRole("button", { name: "Reset primary color", exact: true }).click();
    await expect(swatch).toBeVisible();
    await expect.poll(() => page.evaluate(() => JSON.parse(
      localStorage.getItem("jscm-demo-preferences")
    ).primaryColor)).toBeUndefined();
  });
}

test("global color pickers apply their displayed defaults without freezing overrides", async ({ page }) => {
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  await page.getByRole("button", { name: "Global options" }).click();
  const drawer = page.getByRole("complementary", { name: "Global demo options" });
  const theme = drawer.getByRole("combobox", { name: "Theme" });
  const background = drawer.getByLabel("Menu background", { exact: true });
  const text = drawer.getByLabel("Text color", { exact: true });
  await expect(background).toHaveValue("");
  await expect(background).toHaveAttribute("placeholder", "#edebfa");
  await expect(text).toHaveValue("");
  await expect(text).toHaveAttribute("placeholder", "#1d2433");
  await expect(drawer.getByLabel("Primary color", { exact: true }))
    .toHaveValue("#6959d9");
  await theme.selectOption("none");
  await expect(background).toHaveAttribute("placeholder", "#edebfa");
  await expect(text).toHaveAttribute("placeholder", "#1d2433");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(background).toHaveAttribute("placeholder", "#1f1c2e");
  await expect(text).toHaveAttribute("placeholder", "#eef1f7");
  await theme.selectOption("default");
  await expect(background).toHaveAttribute("placeholder", "#1f1c2e");
  await expect(text).toHaveAttribute("placeholder", "#eef1f7");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(background).toHaveAttribute("placeholder", "#edebfa");
  await expect(text).toHaveAttribute("placeholder", "#1d2433");
  await theme.selectOption("glass");
  await drawer.getByRole("spinbutton", { name: "Radius (rem)" }).fill("0.5");
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ).itemStyle)).toBeUndefined();
  await drawer.getByRole("button", { name: "Close global options" }).click();
  await page.locator('[data-workspace-kind="menu"]').click();
  const menu = page.locator(".jscm-context-menu.jscm-is-active").first();
  const alpha = await menu.evaluate((element) => {
    const color = getComputedStyle(element, "::before").backgroundColor;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    return context.getImageData(0, 0, 1, 1).data[3];
  });
  expect(alpha).toBeGreaterThan(0);
  expect(alpha).toBeLessThan(255);
});

test("editing and resetting global colors preserves automatic palette values", async ({ page }) => {
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  await page.getByRole("button", { name: "Global options" }).click();
  const form = page.locator(".demo-settings-form-content").first();
  const primary = form.getByLabel("Primary color", { exact: true });
  const background = form.getByLabel("Menu background", { exact: true });
  const text = form.getByLabel("Text color", { exact: true });
  await primary.fill("#123456");
  await expect(background).toHaveValue("");
  await expect(background).toHaveAttribute("placeholder", "#e3e7eb");
  await expect(form.getByLabel("Choose menu background", { exact: true }))
    .toHaveValue("#e3e7eb");
  await form.getByLabel("Secondary color", { exact: true }).fill("#ffffff");
  await expect(text).toHaveValue("");
  await expect(text).not.toHaveAttribute("placeholder", "#ffffff");
  await form.getByRole("button", { name: "Reset secondary color", exact: true }).click();
  await text.fill("#abcdef");
  await text.dispatchEvent("change");
  await primary.fill("#654321");
  await expect(background).toHaveAttribute("placeholder", "#ede8e4");
  await expect(text).toHaveValue("#abcdef");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-demo-ready", "true");
  await page.getByRole("button", { name: "Global options" }).click();
  await expect(primary).toHaveValue("#654321");
  await expect(text).toHaveValue("#abcdef");
  await text.fill("");
  await text.dispatchEvent("change");
  await expect(text).toHaveValue("");
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ).itemStyle)).toBeUndefined();
  await form.getByLabel("Choose menu background", { exact: true }).fill("#102030");
  await expect(background).toHaveValue("#102030");
  await form.getByRole("button", { name: "Reset menu background", exact: true }).click();
  await expect(background).toHaveValue("");
  await expect(background).toHaveAttribute("placeholder", "#ede8e4");
  await form.getByRole("button", { name: "Reset primary color", exact: true }).click();
  await expect(background).toHaveValue("");
  await expect(background).toHaveAttribute("placeholder", "#edebfa");
  await expect(text).toHaveValue("");
  await expect(text).toHaveAttribute("placeholder", "#1d2433");
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ).itemStyle)).toBeUndefined();
});

test("clearing advanced colors preserves the palette and other settings", async ({ page }) => {
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  await page.getByRole("button", { name: "Global options" }).click();
  const form = page.locator(".demo-settings-form-content").first();
  await form.getByLabel("Primary color", { exact: true }).fill("#123456");
  await form.getByLabel("Secondary color", { exact: true }).fill("#fedcba");
  await form.getByRole("checkbox", { name: "Bold", exact: true }).check();
  const border = form.getByRole("spinbutton", { name: "Border (px)" });
  await border.fill("3");
  await border.dispatchEvent("change");
  const labels = [
    "Menu background", "Border and separator", "Text color",
    "Hover background", "Hover text color"
  ];
  for (const label of labels) {
    await form.getByLabel(`Choose ${label.toLowerCase()}`, { exact: true })
      .fill("#abcdef");
    await expect(form.getByLabel(label, { exact: true })).toHaveValue("#abcdef");
  }
  const before = await page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ));
  await page.evaluate(() => {
    document.addEventListener("jscm-demo:defaultschange", (event) => {
      window.lastGlobalValues = event.detail.formValues;
    });
  });
  await form.getByRole("button", { name: "Clear advanced colors", exact: true }).click();
  for (const label of labels) {
    await expect(form.getByLabel(label, { exact: true })).toHaveValue("");
  }
  await expect(form.getByLabel("Menu background", { exact: true }))
    .toHaveAttribute("placeholder", "#e3e7eb");
  await expect(form.getByLabel("Choose menu background", { exact: true }))
    .toHaveValue("#e3e7eb");
  expect(await page.evaluate(() => window.lastGlobalValues)).toMatchObject({
    background: "", borderColor: "", color: "",
    hoverBackground: "", hoverColor: ""
  });
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ))).toEqual({ ...before, itemStyle: { bold: true, borderWidth: 3 } });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-demo-ready", "true");
  await page.getByRole("button", { name: "Global options" }).click();
  for (const label of labels) {
    await expect(form.getByLabel(label, { exact: true })).toHaveValue("");
  }
  await expect(form.getByLabel("Primary color", { exact: true })).toHaveValue("#123456");
  await expect(form.getByLabel("Secondary color", { exact: true })).toHaveValue("#fedcba");
  await expect(border).toHaveValue("3");
  await expect(form.getByRole("checkbox", { name: "Bold", exact: true })).toBeChecked();
  await form.getByLabel("Primary color", { exact: true }).fill("#102030");
  await form.getByLabel("Secondary color", { exact: true }).fill("#ffffff");
  for (const label of labels) {
    await expect(form.getByLabel(label, { exact: true })).toHaveValue("");
  }
  await page.getByRole("complementary", { name: "Global demo options" })
    .getByRole("button", { name: "Close global options" }).click();
  await page.locator('[data-workspace-kind="menu"]').click();
  const menu = page.locator(".jscm-context-menu.jscm-is-active").first();
  await expect(menu).toHaveCSS("background-color", "rgb(226, 228, 230)");
  await expect(menu).not.toHaveCSS("color", "rgb(255, 255, 255)");
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ).itemStyle)).toEqual({ bold: true, borderWidth: 3 });
});

test("pink and white generate readable light and dark palettes from a local file", async ({ page }) => {
  const file = pathToFileURL(
    resolve("packages/builder/presets/index.html")
  );
  file.search = "?theme=none&size=normal&radius=0&truncateLabels=on&closeOnMouseLeave=on";
  file.hash = "file";
  await gotoDemoPage(page, file.href);
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  const drawer = page.getByRole("complementary", { name: "Global demo options" });
  await page.getByRole("button", { name: "Global options" }).click();
  await drawer.getByLabel("Primary color", { exact: true }).fill("#ff0080");
  await drawer.getByLabel("Secondary color", { exact: true }).fill("#ffffff");
  await drawer.getByRole("button", { name: "Clear advanced colors" }).click();
  await drawer.getByRole("button", { name: "Close global options" }).click();
  const results = [];
  for (const theme of ["none", "default", "glass"]) {
    await page.getByRole("button", { name: "Global options" }).click();
    await drawer.getByRole("combobox", { name: "Theme" }).selectOption(theme);
    await expect(drawer.getByLabel("Menu background", { exact: true })).toHaveValue("");
    await drawer.getByRole("button", { name: "Close global options" }).click();
    const colors = [];
    for (const scheme of ["light", "dark", "light"]) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.locator('[data-workspace-kind="menu"]').click();
      const menu = page.locator(".jscm-context-menu.jscm-is-active").first();
      await expect(menu).toBeVisible();
      const palette = await menu.evaluate((element) => {
        const style = getComputedStyle(element);
        const rgb = (color) => color.match(/\d+/g).slice(0, 3).map(Number);
        const background = rgb(element.dataset.jscmTheme === "glass"
          ? getComputedStyle(element, "::before").backgroundColor
          : style.backgroundColor);
        return {
          background,
          contrast: JSContextMenuBuilder.contrastRatio(rgb(style.color), background)
        };
      });
      expect(palette.background[0]).toBeGreaterThan(palette.background[2]);
      expect(palette.background[2]).toBeGreaterThan(palette.background[1]);
      if (scheme === "light") {
        expect(Math.min(...palette.background)).toBeGreaterThan(220);
      } else {
        expect(Math.max(...palette.background)).toBeLessThan(60);
      }
      expect(palette.contrast).toBeGreaterThanOrEqual(4.5);
      colors.push(palette.background);
      await page.keyboard.press("Escape");
    }
    expect(colors[2]).toEqual(colors[0]);
    results.push(colors);
  }
  expect(results[1]).toEqual(results[0]);
  expect(results[2]).toEqual(results[0]);
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ).itemStyle)).toBeUndefined();
});

test("global border width supports zero, theme defaults and persistence", async ({ page }) => {
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  const drawer = page.getByRole("complementary", { name: "Global demo options" });
  const border = drawer.getByRole("spinbutton", { name: "Border (px)" });
  const open = page.getByRole("button", { name: "Global options" });
  const close = drawer.getByRole("button", { name: "Close global options" });
  for (const theme of ["none", "default", "glass"]) {
    await open.click();
    await drawer.getByRole("combobox", { name: "Theme" }).selectOption(theme);
    for (const value of ["3", "0", ""]) {
      await border.fill(value);
      await border.dispatchEvent("change");
      await close.click();
      await page.locator('[data-workspace-kind="menu"]').click();
      const menu = page.locator("ul.jscm-context-menu:visible").first();
      await expect(menu).toHaveCSS("border-top-width", value ? `${value}px` : "1px");
      await page.keyboard.press("Escape");
      await open.click();
    }
    await close.click();
  }
  await open.click();
  await border.fill("0");
  await border.dispatchEvent("change");
  await close.click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-demo-ready", "true");
  await open.click();
  await expect(border).toHaveValue("0");
  await close.click();
  for (const [preset, kind, selector] of [
    ["tooltip", "tooltip", ".jscm-tooltip"],
    ["toast", "toast", ".jscm-toast"],
    ["dialog", "dialog", ".jscm-dialog"],
    ["popover", "popover", ".jscm-popover"]
  ]) {
    await choosePreset(page, preset);
    const trigger = page.locator(`[data-workspace-kind="${kind}"]`);
    if (kind === "tooltip") await trigger.hover();
    else await trigger.click();
    await expect(page.locator(`${selector}:visible`).first())
      .toHaveCSS("border-top-width", "0px");
    await page.keyboard.press("Escape");
  }
});

test("radius uses a rem number input and empty value restores the theme default", async ({ page }) => {
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  await page.getByRole("button", { name: "Global options" }).click();
  const radius = page.locator(".demo-settings-form")
    .getByRole("spinbutton", { name: "Radius (rem)" });
  await expect(radius).toHaveAttribute("type", "number");
  await expect(radius).toHaveValue("");

  await radius.fill("0.65");
  await radius.dispatchEvent("change");
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ).menuRadius)).toBe(0.65);

  await page.getByRole("complementary", { name: "Global demo options" })
    .getByRole("button", { name: "Close global options" }).click();
  await page.locator('[data-workspace-kind="menu"]').click();
  const menu = page.locator("ul.jscm-context-menu:visible").first();
  await expect(menu).toHaveCSS("border-radius", "10.4px");

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Global options" }).click();
  await radius.fill("");
  await radius.dispatchEvent("change");
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ).menuRadius)).toBeUndefined();
});

test("legacy radius preferences load as numeric rem values", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("jscm-demo-preferences", JSON.stringify({
      menuRadius: "rounded"
    }));
  });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-demo-ready", "true");
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  await page.getByRole("button", { name: "Global options" }).click();
  await expect(page.locator(".demo-settings-form")
    .getByRole("spinbutton", { name: "Radius (rem)" })).toHaveValue("0.75");
  await page.getByRole("complementary", { name: "Global demo options" })
    .getByRole("button", { name: "Close global options" }).click();
  await page.locator('[data-workspace-kind="menu"]').click();
  await expect(page.locator("ul.jscm-context-menu:visible").first())
    .toHaveCSS("border-radius", "12px");
});

test("workspace switches independently toggle the Builder, Playground, and Code", async ({ page }) => {
  const workspace = page.getByRole("navigation", { name: "Workspace layout" });
  const builder = workspace.locator('[data-demo-view="builder"]');
  const playground = workspace.locator('[data-demo-view="playground"]');
  const code = workspace.locator('[data-demo-view="code"]');

  await expect(page.locator("html")).toHaveAttribute("data-demo-view", "playground");
  await expect(builder).toHaveAttribute("aria-pressed", "false");
  await expect(playground).toHaveAttribute("aria-pressed", "true");
  await expect(code).toHaveAttribute("aria-pressed", "false");
  await expect(builder).toHaveAttribute("data-demo-lock", "open");
  await expect(playground).toHaveAttribute("data-demo-lock", "closed");
  await expect(code).toHaveAttribute("data-demo-lock", "open");

  await builder.click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-demo-view",
    "builder-playground"
  );
  await expect(page.locator(".jscmb-structure")).toBeVisible();
  await expect(page.locator(".demo-playground-panel")).toBeVisible();
  await expect(page.locator("#demo-code-panel")).toBeHidden();

  await code.click();
  await expect(page.locator("html")).toHaveAttribute("data-demo-view", "all");
  await expect(page.locator("#demo-code-panel")).toBeVisible();
  await expect(page.locator(
    ".demo-workspace-toolbar .demo-preset-select-host .jdf-select-api-button"
  )).toContainText("Dropdown");
  await expect(page.getByRole("heading", { name: "Playground", exact: true }))
    .toBeVisible();
  await expect(page.locator("#demo-code-panel .demo-code-tabs")).toBeVisible();
  await expect(page.locator(".jscmb-structure-heading")).toBeHidden();
  await expect(page.locator(".jscmb-preview-heading")).toBeHidden();
  const builderBox = await page.locator(".demo-builder-panel").boundingBox();
  const playgroundBox = await page.locator(".demo-playground-panel").boundingBox();
  const codeBox = await page.locator("#demo-code-panel").boundingBox();
  expect(builderBox.x).toBeLessThan(playgroundBox.x);
  expect(playgroundBox.x).toBeLessThan(codeBox.x);
  expect(builderBox.y).toBeCloseTo(playgroundBox.y, 0);
  expect(playgroundBox.y).toBeCloseTo(codeBox.y, 0);
  expect(builderBox.height).toBeCloseTo(playgroundBox.height, 0);
  expect(playgroundBox.height).toBeCloseTo(codeBox.height, 0);
  const pageBox = await page.locator(".demo-preset-page").boundingBox();
  expect(builderBox.y + builderBox.height)
    .toBeCloseTo(pageBox.y + pageBox.height - 16, 0);
  const switchBox = await page.locator(".demo-workspace-switch").boundingBox();
  expect(switchBox.x).toBe(pageBox.x);
  expect(switchBox.width).toBe(pageBox.width);

  await playground.click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-demo-view",
    "builder-code"
  );
  await expect(page.locator(".jscmb-structure")).toBeVisible();
  await expect(page.locator(".jscmb-preview-column")).toBeHidden();
  await expect(page.locator("#demo-code-panel")).toBeVisible();
  await expect(page.locator("#demo-code")).toContainText(
    'from "@octolo/js-contextmenu"'
  );
  await expect(page.locator("#demo-code")).toContainText("mountComponentPlayground");
});

test("the builder and code panels scroll independently", async ({ page }) => {
  await gotoDemoPage(page, `${presetIndex}#complete`);
  await page.setViewportSize({ width: 1280, height: 800 });
  const workspace = page.getByRole("navigation", { name: "Workspace layout" });
  await workspace.locator('[data-demo-view="builder"]').click();
  await workspace.locator('[data-demo-view="playground"]').click();
  await workspace.locator('[data-demo-view="code"]').click();

  for (const selector of [".demo-workspace-components", "#demo-js-panel"]) {
    const metrics = await page.locator(selector).evaluate((element) => ({
      clientHeight: element.clientHeight,
      overflowY: getComputedStyle(element).overflowY,
      scrollHeight: element.scrollHeight
    }));
    expect(metrics.overflowY).toBe("auto");
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);
  }
  await page.getByRole("navigation", { name: "Workspace layout" })
    .locator('[data-demo-view="playground"]').click();
  await expect(page.locator(
    ".demo-workspace-toolbar .demo-preset-select-host .jdf-select-api-button"
  )).toContainText("Complete menu");
  await expect(page.locator(".demo-playground-panel > h2"))
    .toHaveText("Playground");
  await expect(page.locator("#demo-code-panel .demo-code-tabs"))
    .toHaveText("JavaScript HTML");
  const playgroundPanel = page.locator(".demo-playground-panel");
  const playgroundTitle = playgroundPanel.locator(":scope > h2");
  const panelBox = await playgroundPanel.boundingBox();
  const titleBox = await playgroundTitle.boundingBox();
  expect(panelBox).not.toBeNull();
  expect(titleBox).not.toBeNull();
  expect(titleBox.x).toBeGreaterThan(panelBox.x);
  expect(titleBox.y).toBeGreaterThan(panelBox.y);
  await expect(playgroundPanel).toHaveCSS("border-top-width", "1px");
});

test("the centered playground background preserves preview interactions in both themes", async ({ page }) => {
  const playground = page.locator(".demo-playground-panel");
  const trigger = playground.locator('[data-workspace-kind="menu"]');
  for (const [width, scheme] of [[1280, "light"], [320, "dark"]]) {
    await page.setViewportSize({ width, height: 600 });
    await page.emulateMedia({ colorScheme: scheme });
    await expect(playground).toBeVisible();
    const background = await playground.evaluate(element =>
      getComputedStyle(element).backgroundImage
    );
    expect(background).toContain("radial-gradient");
    expect(background).toContain("playground");
    const position = await playground.evaluate(element =>
      getComputedStyle(element).backgroundPosition.split(",")[0].trim()
    );
    expect(position).toBe("50% 50%");
    await trigger.click();
    await expect(page.locator(".jscm-context-menu:visible").first()).toBeVisible();
    await page.keyboard.press("Escape");
  }
});

test("native demo scrollbars keep content width stable and follow the interface colors", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const workspace = page.getByRole("navigation", { name: "Workspace layout" });
  await workspace.locator('[data-demo-view="builder"]').click();
  await workspace.locator('[data-demo-view="code"]').click();
  await workspace.locator('[data-demo-view="playground"]').click();
  const colors = [];
  for (const scheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const selector of [
      ".demo-workspace-components", "#demo-js-panel", "#demo-html-panel"
    ]) {
      if (selector !== ".demo-workspace-components") {
        const source = selector === "#demo-js-panel" ? "JavaScript" : "HTML";
        await page.getByRole("group", { name: "Code source" })
          .getByRole("button", { name: source, exact: true }).click();
      }
      const scroller = page.locator(selector);
      await expect(scroller).toHaveCSS("scrollbar-width", "thin");
      const metrics = await scroller.evaluate((element) => {
        const children = Array.from(element.childNodes);
        const probe = document.createElement("div");
        probe.style.flexShrink = "0";
        element.replaceChildren(probe);
        const before = {
          width: element.clientWidth,
          contentWidth: probe.getBoundingClientRect().width,
          overflows: element.scrollHeight > element.clientHeight
        };
        probe.style.height = `${element.clientHeight * 2}px`;
        const after = {
          width: element.clientWidth,
          contentWidth: probe.getBoundingClientRect().width,
          overflows: element.scrollHeight > element.clientHeight
        };
        const color = getComputedStyle(element).scrollbarColor;
        element.replaceChildren(...children);
        return { before, after, color };
      });
      expect(metrics.before.overflows).toBe(false);
      expect(metrics.after.overflows).toBe(true);
      expect(metrics.after.width).toBe(metrics.before.width);
      expect(metrics.after.contentWidth).toBe(metrics.before.contentWidth);
      if (selector === ".demo-workspace-components") colors.push(metrics.color);
    }
  }
  expect(colors[0]).not.toBe("auto");
  expect(colors[0]).not.toBe(colors[1]);
});

test("the framework selector shares both Vanilla previews alongside React and Vue", async ({ page }) => {
  const trigger = page.locator('[data-workspace-kind="menu"]');
  for (const [framework, packageName] of [
    ["react", 'from "react"'],
    ["vue", 'from "vue"']
  ]) {
    await chooseFramework(page, framework);
    await expect(trigger).toBeVisible();
    await expect(page.locator("#demo-code"))
      .toContainText(packageName);
    await trigger.click();
    await expect(page.locator("ul.jscm-context-menu:visible").first())
      .toBeVisible();
    await page.keyboard.press("Escape");
  }

  await chooseFramework(page, "vanilla-classic");
  await expect(page.locator("#demo-code")).toContainText("JSContextMenu");
  await expect(page.locator("#demo-code")).toContainText("<script");
  await expect(page.locator("#demo-code")).not.toContainText("import ");
  await trigger.click();
  await expect(page.locator("ul.jscm-context-menu:visible").first()).toBeVisible();
  await page.keyboard.press("Escape");

  await chooseFramework(page, "vanilla");
  await expect(page.locator("#demo-code"))
    .toContainText('from "@octolo/js-contextmenu"');
  await expect(trigger).toBeVisible();
  await expect(page.locator("#demo-code")).not.toContainText("<script");
});

test("classic Vanilla HTML runs with edited items and current menu options", async ({ page, context }) => {
  await chooseFramework(page, "vanilla-classic");
  await setGlobalSetting(page, "Theme", "glass");
  await page.getByRole("navigation", { name: "Workspace layout" })
    .locator('[data-demo-view="builder"]').click();
  await openItemEditor(page, page.locator(".jscmb-item").first());
  const label = "Literal </script> <b>menu item</b>";
  const editor = page.getByRole("dialog");
  await editor.getByLabel("Label", { exact: true }).fill(label);
  await editor.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#demo-code")).toContainText('"theme": "glass"');
  const html = await page.locator("#demo-code").textContent();
  const example = await context.newPage();
  const errors = [];
  example.on("pageerror", (error) => errors.push(error.message));
  await routeClassicAssets(example);
  const url = new URL("/classic-example.html", page.url()).href;
  await example.route(url, (route) => route.fulfill({
    contentType: "text/html",
    body: html
  }));
  await example.goto(url);
  expect(errors).toEqual([]);
  await example.locator('[data-workspace-kind="menu"]').click();
  const menu = example.getByRole("menu");
  await expect(menu).toHaveAttribute("data-jscm-theme", "glass");
  await menu.getByRole("menuitem", { name: label, exact: true }).click();
  await expect(menu).toBeHidden();
  await example.close();
});

test("Builder scrollports do not crop the tree's rounded border", async ({ page }) => {
  for (const id of ["dropdown", "toast"]) {
    await choosePreset(page, id);
    const toggle = page.locator('[data-demo-view="builder"]');
    if (await toggle.getAttribute("aria-pressed") !== "true") await toggle.click();
    for (const width of [800, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.locator(".demo-preset-content").evaluate((element) => {
        element.scrollLeft = 0;
      });
      const root = id === "toast"
        ? page.locator("#builder .jscmb-root > .jscmb-list > [data-node-id]")
        : page.locator("#builder .jscmb-root");
      await root.scrollIntoViewIfNeeded();
      const box = await root.boundingBox();
      const radius = await root.evaluate((element) =>
        Number.parseFloat(getComputedStyle(element).borderTopLeftRadius)
      );
      expect(radius).toBeGreaterThan(0);
      const clip = { x: box.x, y: box.y, width: radius + 2, height: radius + 2 };
      const actual = await page.screenshot({ clip, scale: "css" });
      const scrollers = page.locator("#builder .jscmb-structure");
      const originals = await scrollers.evaluateAll((elements) => {
        const styles = elements.map((element) => element.getAttribute("style"));
        elements.forEach((element) => {
          element.style.borderRadius = "0";
        });
        return styles;
      });
      try {
        const unclipped = await page.screenshot({ clip, scale: "css" });
        expect(actual.equals(unclipped), `${id} at ${width}px`).toBe(true);
      } finally {
        await scrollers.evaluateAll((elements, styles) => {
          elements.forEach((element, index) => {
            if (styles[index] === null) element.removeAttribute("style");
            else element.setAttribute("style", styles[index]);
          });
        }, originals);
      }
    }
  }
});

test("source code sits directly below its divided header without an inner frame", async ({ page }) => {
  const workspace = page.getByRole("navigation", { name: "Workspace layout" });
  await workspace.locator('[data-demo-view="code"]').click();
  for (const view of ["builder", "playground"]) {
    const toggle = workspace.locator(`[data-demo-view="${view}"]`);
    if (await toggle.getAttribute("aria-pressed") !== "true") await toggle.click();
  }
  const panel = page.locator("#demo-code-panel");
  const heading = panel.locator(":scope > .demo-code-heading");
  const sources = panel.getByRole("group", { name: "Code source" });
  await expect(heading.locator(":scope > button")).toHaveCount(2);
  await expect(heading.locator(":scope > fieldset, :scope > div")).toHaveCount(0);
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 600 });
    await heading.scrollIntoViewIfNeeded();
    await expect(heading).toBeVisible();
    expect(await heading.evaluate(element => {
      const style = getComputedStyle(element);
      return {
        borders: [style.borderTopWidth, style.borderRightWidth,
          style.borderBottomWidth, style.borderLeftWidth],
        radius: style.borderRadius, shadow: style.boxShadow,
        background: style.backgroundColor
      };
    })).toEqual({
      borders: ["0px", "0px", "1px", "0px"], radius: "0px",
      shadow: "none", background: "rgba(0, 0, 0, 0)"
    });
    for (const [source, id] of [["JavaScript", "js"], ["HTML", "html"]]) {
      await sources.getByRole("button", { name: source, exact: true }).click();
      const content = panel.locator(`:scope > #demo-${id}-panel`);
      await expect(content).toBeVisible();
      expect(await content.evaluate(element => {
        const style = getComputedStyle(element);
        return {
          border: style.borderWidth, radius: style.borderRadius,
          background: style.backgroundColor
        };
      })).toEqual({
        border: "0px", radius: "0px", background: "rgba(0, 0, 0, 0)"
      });
      const headerBox = await heading.boundingBox();
      const contentBox = await content.boundingBox();
      expect(contentBox.y).toBeCloseTo(headerBox.y + headerBox.height, 0);
      expect(contentBox.x).toBeCloseTo(headerBox.x, 0);
      expect(contentBox.width).toBeCloseTo(headerBox.width, 0);
    }
  }
});

test("the source switch shares workspace button styling in light and dark mode", async ({ page }) => {
  await page.getByRole("navigation", { name: "Workspace layout" })
    .locator('[data-demo-view="code"]').click();
  const sources = page.getByRole("group", { name: "Code source" });
  const backgrounds = [];
  for (let mode = 0; mode < 2; mode += 1) {
    await expect(async () => {
      const styles = await page.evaluate(() => [
        ".demo-workspace-switch", ".demo-code-tabs"
      ].map((selector) => {
        const group = document.querySelector(selector);
        const button = getComputedStyle(group.querySelector('[aria-pressed="true"]'));
        return {
          background: button.backgroundColor, border: button.border,
          color: button.color, radius: button.borderRadius
        };
      }));
      expect(styles[1]).toEqual(styles[0]);
      backgrounds[mode] = styles[1].background;
    }).toPass({ timeout: 5000 });
    await sources.getByRole("button", { name: "HTML", exact: true }).click();
    await expect(sources.getByRole("button", { name: "HTML", exact: true }))
      .toHaveAttribute("aria-pressed", "true");
    await expect(sources.getByRole("button", { name: "JavaScript", exact: true }))
      .toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("#demo-html-panel")).toBeVisible();
    await expect(page.locator("#demo-js-panel")).toBeHidden();
    await sources.getByRole("button", { name: "JavaScript", exact: true }).click();
    if (mode === 0) await page.locator("[data-demo-scheme-toggle]").click();
  }
  expect(new Set(backgrounds).size).toBe(2);
  const widths = await sources.getByRole("button").evaluateAll((buttons) =>
    buttons.map((button) => button.getBoundingClientRect().width)
  );
  expect(widths[0]).toBeCloseTo(widths[1], 0);
});

test("the HTML source follows the real preview DOM without replacing JavaScript", async ({ page }) => {
  const workspace = page.getByRole("navigation", { name: "Workspace layout" });
  await workspace.getByRole("button", { name: "Activate Code | Source" }).click();
  const sources = page.getByRole("group", { name: "Code source" });
  const html = page.locator("#demo-html");
  await sources.getByRole("button", { name: "HTML", exact: true }).click();
  await expect(page.locator("#demo-js-panel")).toBeHidden();
  await expect(page.locator("#demo-html-panel")).toBeVisible();
  await page.locator('[data-workspace-kind="menu"]').click();
  const menu = page.locator("ul.jscm-context-menu:visible").first();
  await expect(menu).toBeVisible();
  await expect(html).toContainText(await menu.evaluate((node) => node.outerHTML));
  await expect(html.locator("ul, li")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(html).toContainText('role="menuitem"');

  await chooseFramework(page, "react");
  await page.locator('[data-workspace-kind="menu"]').click();
  await expect(menu).toBeVisible();
  await expect(html).toContainText(await menu.evaluate((node) => node.outerHTML));
  await page.keyboard.press("Escape");
  await sources.getByRole("button", { name: "JavaScript" }).click();
  await expect(page.locator("#demo-html-panel")).toBeHidden();
  await expect(page.locator("#demo-code"))
    .toContainText('from "react"');
});

test("the HTML source drops the previous preset DOM while selected", async ({ page }) => {
  await page.getByRole("navigation", { name: "Workspace layout" })
    .locator('[data-demo-view="code"]').click();
  await page.locator('[data-workspace-kind="menu"]').click();
  await expect(page.getByRole("menuitem", { name: "Help", exact: true }))
    .toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("group", { name: "Code source" })
    .getByRole("button", { name: "HTML", exact: true }).click();
  const html = page.locator("#demo-html");
  await expect(html).toContainText("Help");
  await choosePreset(page, "simple");
  await page.locator('[data-workspace-kind="menu"]').click();
  await expect(html).toContainText("Primary action");
  await expect(html).not.toContainText("Help");
});

test("the context menu preview opens from its visible trigger in every framework", async ({ page }) => {
  await gotoDemoPage(page, `${presetIndex}#simple`);
  const previewPanel = page.locator(".demo-playground-panel");
  const menu = page.locator("ul.jscm-context-menu:visible").first();

  const vanillaTrigger = previewPanel.locator('[data-workspace-kind="menu"]');
  await expect(vanillaTrigger).toBeVisible();
  await vanillaTrigger.click();
  await expect(menu.getByText("Primary action")).toBeVisible();
  await expect(page.locator("#demo-code")).toContainText("mountComponentPlayground");
  await page.keyboard.press("Escape");

  for (const framework of ["react", "vue"]) {
    await chooseFramework(page, framework);
    const trigger = previewPanel.locator('[data-workspace-kind="menu"]');
    await expect(trigger).toBeVisible();
    await trigger.click();
    await expect(menu.getByText("Primary action")).toBeVisible();
    await expect(page.locator("#demo-code")).toContainText("mountComponentPlayground");
    await page.keyboard.press("Escape");
  }
});

test("builder labels and controls remain visible in narrow panels", async ({ page }) => {
  await gotoDemoPage(page, `${presetIndex}#styled`);
  const workspace = page.getByRole("navigation", { name: "Workspace layout" });
  for (const name of ["builder", "playground", "code"]) {
    const button = workspace.locator(`[data-demo-view="${name}"]`);
    if (await button.getAttribute("aria-pressed") !== "true") await button.click();
  }
  for (const width of [800, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const structure = page.locator(".jscmb-structure");
    const name = structure.locator('.jscmb-name[title="Primary action (action)"]');
    const labelBounds = await name.evaluate((element) => {
      const text = element.querySelector(".jscmb-title");
      if (!text) throw new Error("Missing action label");
      const textBounds = text.getBoundingClientRect();
      const nameBounds = element.getBoundingClientRect();
      return { textLeft: textBounds.left, textRight: textBounds.right,
        textWidth: textBounds.width,
        nameLeft: nameBounds.left, nameRight: nameBounds.right };
    });
    expect(labelBounds.textLeft).toBeGreaterThanOrEqual(labelBounds.nameLeft);
    expect(labelBounds.textRight).toBeLessThanOrEqual(labelBounds.nameRight);
    expect(labelBounds.textWidth).toBeGreaterThan(0);
    const outsideButtons = await structure.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return [...element.querySelectorAll(".jscmb-actions button")].filter((button) => {
        const rect = button.getBoundingClientRect();
        if (!rect.width || !rect.height) return false;
        return rect.left < bounds.left - 1 || rect.right > bounds.right + 1;
      }).length;
    });
    expect(outsideButtons).toBe(0);
  }
  await page.setViewportSize({ width: 1024, height: 800 });
  const action = page.locator(".jscmb-item", { hasText: "Primary action" });
  await openItemEditor(page, action);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog").getByLabel("Label", { exact: true }))
    .toHaveValue("Primary action");
});

test("builder rows truncate labels and keep movement and overflow actions usable", async ({ page }) => {
  await gotoDemoPage(page, `${presetIndex}#styled`);
  const label = "A deliberately long action title ".repeat(8).trim();
  await editContentLabel(page, label);
  for (const [view, enabled] of [["builder", true], ["playground", false], ["code", false]]) {
    const toggle = page.locator(`.demo-workspace-switch [data-demo-view="${view}"]`);
    if ((await toggle.getAttribute("aria-pressed") === "true") !== enabled) {
      await toggle.click();
    }
  }
  await page.setViewportSize({ width: 1100, height: 800 });
  const row = page.locator("#builder .jscmb-item").first();
  const id = await row.getAttribute("data-node-id");
  const action = page.locator(`#builder [data-node-id="${id}"]`);
  await expect(action.getByRole("button", { name: "Edit", exact: true })).toBeVisible();
  await expect(action.getByRole("button", { name: "More actions" })).toBeHidden();

  await page.setViewportSize({ width: 390, height: 800 });
  const title = action.locator(".jscmb-title");
  const text = await title.evaluate((element) => ({
    width: element.clientWidth,
    contentWidth: element.scrollWidth,
    overflow: getComputedStyle(element).textOverflow
  }));
  expect(text.width).toBeGreaterThan(0);
  expect(text.contentWidth).toBeGreaterThan(text.width);
  expect(text.overflow).toBe("ellipsis");
  await expect(action.locator(".jscmb-name")).toHaveAttribute("title", `${label} (action)`);
  const visible = action.locator(".jscmb-actions button:visible");
  expect(await visible.evaluateAll((buttons) =>
    buttons.map((button) => button.getAttribute("aria-label"))
  )).toEqual(["More actions", "Move up", "Move down", "Delete"]);
  const group = await action.locator(".jscmb-move").boundingBox();
  await expect(action.getByRole("button", { name: "Move up" })).toHaveText("▴");
  await expect(action.getByRole("button", { name: "Move down" })).toHaveText("▾");
  const up = await action.getByRole("button", { name: "Move up" }).boundingBox();
  const down = await action.getByRole("button", { name: "Move down" }).boundingBox();
  expect(group.width).toBeCloseTo(group.height, 0);
  expect(up.x).toBe(down.x);
  expect(up.height).toBeCloseTo(down.height, 0);
  expect(up.y + up.height).toBeCloseTo(down.y, 0);
  expect(down.y + down.height).toBeCloseTo(group.y + group.height, 0);
  await action.getByRole("button", { name: "Move down" }).click();
  const siblings = page.locator('#builder [data-list="root"] > [data-node-id]');
  await expect(siblings.nth(1)).toHaveAttribute("data-node-id", id);
  await action.getByRole("button", { name: "Move up" }).click();
  await expect(siblings.first()).toHaveAttribute("data-node-id", id);
  await action.getByRole("button", { name: "More actions" }).press("Enter");
  const menu = page.getByRole("menu", { name: "Builder actions" });
  await expect(menu.getByRole("menuitem", { name: "Add sub-item" })).toBeVisible();
  await menu.getByRole("menuitem", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("dialog").getByLabel("Label", { exact: true }))
    .toHaveValue(label);
});

test("all content builders follow interface colors and retain constrained actions", async ({ page }) => {
  for (const presetId of ["dropdown", "tooltip", "tooltip-discovery", ...primitiveComponents]) {
    await choosePreset(page, presetId);
    const toggle = page.locator('.demo-workspace-switch [data-demo-view="builder"]');
    if (await toggle.getAttribute("aria-pressed") !== "true") await toggle.click();
    const root = page.locator("#builder .jscmb");
    const colors = [];
    for (const scheme of ["dark", "light", "auto"]) {
      await page.locator("[data-demo-scheme-toggle]").click();
      await expect(page.locator("html")).toHaveAttribute("data-demo-scheme", scheme);
      if (scheme !== "auto") {
        await expect(root).toHaveAttribute("data-jscm-color-scheme", scheme);
      }
      const palette = await root.evaluate((element) => {
        const probe = document.createElement("span");
        probe.style.color = "var(--demo-text)";
        probe.style.backgroundColor = "var(--demo-surface)";
        element.append(probe);
        const expected = getComputedStyle(probe);
        const result = {
          text: getComputedStyle(element.querySelector(".jscmb-icon[data-more]")).color,
          surface: getComputedStyle(element.querySelector(".jscmb-item")).backgroundColor,
          expectedText: expected.color,
          expectedSurface: expected.backgroundColor
        };
        probe.remove();
        return result;
      });
      expect(palette.text).toBe(palette.expectedText);
      expect(palette.surface).toBe(palette.expectedSurface);
      colors.push(palette.surface);
    }
    expect(colors[0]).not.toBe(colors[1]);
    if (presetId === "tooltip" || presetId === "tooltip-discovery") {
      await root.locator(".jscmb-item").getByRole("button", { name: "More actions" }).click();
      const menu = page.getByRole("menu", { name: "Builder actions" });
      await expect(menu.getByRole("menuitem")).toHaveText([
        "Add row", "Add heading", "Add separator", "Add block", "Edit"
      ]);
      await page.keyboard.press("Escape");
      await expect(root.locator(".jscmb-move")).toBeHidden();
    }
  }
});

test("custom backgrounds keep menu text readable without a text override", async ({ page }) => {
  await gotoDemoPage(page, `${presetIndex}#complete`);
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  const drawer = page.getByRole("complementary", {
    name: "Global demo options"
  });
  await page.getByRole("button", { name: "Global options" }).click();
  const global = drawer.locator(".demo-settings-form").first();
  await global.getByLabel("Menu background", { exact: true }).fill("#000000");
  await global.getByLabel("Menu background", { exact: true }).dispatchEvent("change");
  const textColor = await global.getByLabel("Text color", { exact: true })
    .getAttribute("placeholder");
  await drawer.getByRole("button", { name: "Close global options" }).click();

  for (const framework of ["vanilla", "react", "vue"]) {
    if (framework !== "vanilla") await chooseFramework(page, framework);
    const trigger = page.locator('[data-workspace-kind="menu"]');
    await trigger.click();
    const menu = page.locator(".jscm-context-menu.jscm-is-active").first();
    await expectReadableText(menu.getByText("Copy", { exact: true }));
    await expectReadableText(menu.locator(".jscm-heading").first());
    await expectReadableText(menu.locator(".jscm-is-danger"));
    await expect(page.locator("#demo-code"))
      .toContainText(`"color": "${textColor}"`);
    await page.keyboard.press("Escape");
  }

  await page.getByRole("button", { name: "Global options" }).click();
  await global.getByRole("combobox", { name: "Theme" }).selectOption("glass");
  await drawer.getByRole("button", { name: "Close global options" }).click();
  await page.locator('[data-workspace-kind="menu"]').click();
  const glassMenu = page.locator(".jscm-context-menu.jscm-is-active").first();
  await expectReadableText(glassMenu.getByText("Copy", { exact: true }));
  expect(await glassMenu.evaluate((menu) =>
    getComputedStyle(menu, "::before").backgroundColor
  )).toBe("rgb(0, 0, 0)");
  await page.keyboard.press("Escape");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-demo-ready", "true");
  await page.locator('[data-workspace-kind="menu"]').click();
  await expectReadableText(page.locator(".jscm-context-menu.jscm-is-active").first()
    .getByText("Copy", { exact: true }));
});

test("custom background colors respect explicit text overrides", async ({ page }) => {
  await gotoDemoPage(page, `${presetIndex}#simple`);
  await page.getByRole("button", { name: "Switch to dark interface" }).click();
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  await page.getByRole("button", { name: "Global options" }).click();
  const local = page.locator(".demo-settings-form");
  await local.getByLabel("Menu background", { exact: true }).fill("#ffffff");
  await local.getByLabel("Menu background", { exact: true }).dispatchEvent("change");
  const automaticColor = await local.getByLabel("Text color", { exact: true })
    .getAttribute("placeholder");
  await expect(page.locator("#demo-code"))
    .toContainText(`"color": "${automaticColor}"`);
  await local.getByLabel("Text color", { exact: true }).fill("#123456");
  await local.getByLabel("Text color", { exact: true }).dispatchEvent("change");
  await expect(page.locator("#demo-code")).toContainText('"color": "#123456"');
  await page.getByRole("complementary", { name: "Global demo options" })
    .getByRole("button", { name: "Close global options" }).click();
  await page.locator('[data-workspace-kind="menu"]').click();
  await expect(page.getByRole("menuitem", { name: /Primary action/ }))
    .toHaveCSS("color", "rgb(18, 52, 86)");
});

test("saved custom backgrounds remain readable on reload", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("jscm-demo-preferences", JSON.stringify({
      demoScheme: "light",
      view: "all",
      menuTheme: "default",
      menuSize: "small",
      wrapLabels: true,
      closeOnMouseLeave: true,
      itemStyle: {
        background: "#000000",
        borderColor: "#000000",
        hoverBackground: "#000000"
      }
    }));
  });
  await gotoDemoPage(page, `${presetIndex}#complete`);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-demo-ready", "true");
  const trigger = page.locator('[data-workspace-kind="menu"]');
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await trigger.click();
    const menu = page.locator(".jscm-context-menu.jscm-is-active").first();
    await expect(menu).toHaveCSS("background-color", "rgb(0, 0, 0)");
    const item = menu.getByRole("menuitem", { name: /Copy/ }).first();
    await expectReadableText(item);
    await item.hover();
    await expectReadableText(item);
    await page.reload();
    await expect(page.locator("html"))
      .toHaveAttribute("data-demo-ready", "true");
  }
});

test("custom hover backgrounds generate readable hover text", async ({ page }) => {
  await gotoDemoPage(page, `${presetIndex}#simple`);
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  await page.getByRole("button", { name: "Global options" }).click();
  const global = page.getByRole("complementary", {
    name: "Global demo options"
  }).locator(".demo-settings-form").first();
  await global.getByLabel("Hover background", { exact: true }).fill("#000000");
  await global.getByLabel("Hover background", { exact: true }).dispatchEvent("change");
  await global.getByRole("combobox", { name: "Theme" }).selectOption("glass");
  await page.getByRole("complementary", { name: "Global demo options" })
    .getByRole("button", { name: "Close global options" }).click();
  await page.locator('[data-workspace-kind="menu"]').click();
  const item = page.getByRole("menuitem", { name: /Primary action/ });
  await item.hover();
  await expect(item).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expectReadableText(item);
});

test("the styled menu preset keeps readable contrast in dark mode", async ({ page }) => {
  if (
    await page.locator("html").getAttribute("data-demo-scheme") !== "dark"
  ) {
    await page.locator("[data-demo-scheme-toggle]").click();
  }
  await expect(page.locator("html")).toHaveAttribute("data-demo-scheme", "dark");
  await gotoDemoPage(page, `${presetIndex}#styled`);
  await page.locator('[data-workspace-kind="menu"]').click();
  const settingsItem = page.locator(
    ".jscm-context-menu.jscm-is-active > .jscm-item"
  ).nth(1);
  await expect(settingsItem).toContainText("Settings");
  const contrastRatio = await settingsItem.evaluate((item) => {
    const luminance = (color) => {
      const channels = color.match(/[\d.]+/g).slice(0, 3).map(Number);
      const linear = channels.map((channel) => {
        const normalized = channel / 255;
        return normalized <= 0.04045
          ? normalized / 12.92
          : ((normalized + 0.055) / 1.055) ** 2.4;
      });
      return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
    };
    const menu = item.closest(".jscm-context-menu");
    const foreground = luminance(getComputedStyle(item).color);
    const background = luminance(getComputedStyle(menu).backgroundColor);
    const [lighter, darker] = [foreground, background].sort((a, b) => b - a);
    return (lighter + 0.05) / (darker + 0.05);
  });
  expect(contrastRatio).toBeGreaterThanOrEqual(4.5);
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 800, height: 600 },
  { width: 390, height: 844 }
]) {
  test(`workspace margins stay balanced at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const viewportWidth = await page.evaluate(
      () => document.documentElement.clientWidth
    );
    const pageBox = await page.locator(".demo-preset-page").boundingBox();
    const previewBox = await page.locator("#preset-renderer").boundingBox();
    const playgroundBox = await page.locator(".demo-playground-panel").boundingBox();
    const switchBox = await page.locator(".demo-workspace-switch").boundingBox();
    const headerBox = await page.locator(".demo-header").boundingBox();
    const selectorsBox = await page.locator(".demo-selectors").boundingBox();
    expect(selectorsBox.y).toBeGreaterThanOrEqual(headerBox.y);
    expect(selectorsBox.y + selectorsBox.height)
      .toBeLessThanOrEqual(headerBox.y + headerBox.height);
    await expect(page.locator(".jscmb-structure-heading")).toBeHidden();
    await expect(page.locator(".jscmb-preview-heading")).toBeHidden();
    expect(pageBox.x).toBeGreaterThan(0);
    expect(pageBox.width).toBeLessThan(viewportWidth);
    expect(playgroundBox.x).toBe(pageBox.x);
    expect(playgroundBox.width).toBe(pageBox.width);
    expect(previewBox.x).toBeGreaterThan(playgroundBox.x);
    expect(previewBox.x + previewBox.width)
      .toBeLessThan(playgroundBox.x + playgroundBox.width);
    expect(switchBox.x).toBe(pageBox.x);
    expect(switchBox.width).toBe(pageBox.width);

    for (const view of ["playground", "all"]) {
      if (view === "all") {
        const workspace = page.getByRole("navigation", {
          name: "Workspace layout"
        });
        await workspace.locator('[data-demo-view="builder"]').click();
        await workspace.locator('[data-demo-view="code"]').click();
      }
      const margins = await page.evaluate(() => {
        const header = document.querySelector(".demo-header")
          .getBoundingClientRect();
        const workspace = document.querySelector(".demo-workspace-switch")
          .getBoundingClientRect();
        const panel = document.querySelector(".demo-playground-panel")
          .getBoundingClientRect();
        return [
          workspace.left,
          document.documentElement.clientWidth - workspace.right,
          workspace.top - header.bottom,
          panel.top - workspace.bottom,
          document.documentElement.clientHeight - panel.bottom
        ];
      });
      expect(Math.min(...margins)).toBeGreaterThan(0);
      expect(Math.max(...margins) - Math.min(...margins)).toBeLessThan(1);
    }
    await page.getByRole("button", { name: "Global options" }).click();
    const drawer = page.getByRole("complementary", {
      name: "Global demo options"
    });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("button", { name: "Close global options" }).click();
  });
}

test("dynamic forms use the demo colors and control shape", async ({ page }) => {
  const form = page.locator(".demo-component-select-host .jdf-form");
  const control = form.locator(".jdf-select-api-button");
  const surface = form.locator(".jdf-control-frame").first();
  await expect(surface).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(surface).toHaveCSS("border-top-width", "1px");
  const lightRadius = await surface.evaluate((element) =>
    Number.parseFloat(getComputedStyle(element).borderRadius)
  );
  expect(lightRadius).toBeCloseTo(11.2);

  await page.getByRole("button", { name: "Switch to dark interface" }).click();
  await expect(surface).toHaveCSS("background-color", "rgb(26, 32, 44)");
  await expect(control).toHaveCSS("color", "rgb(238, 241, 247)");
});

test("menu settings locally override global defaults", async ({ page }) => {
  await page.locator('[data-demo-view="builder"]').click();
  await page.getByRole("button", { name: "Component options" }).click();
  const localSettings = page.getByLabel("Component options JSON");
  await localSettings.fill(JSON.stringify({ theme: "glass" }));
  await page.getByRole("button", { name: "Apply component settings" }).click();
  await expect(page.locator("#demo-code")).toContainText('"theme": "glass"');
  await setGlobalSetting(page, "Theme", "default");
  await page.getByRole("button", { name: "Global options" }).click();
  await expect(localSettings).toHaveValue('{"theme":"glass"}');
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ))).toMatchObject({ menuTheme: "default" });

});

test("the preset select API stacks selected titles and subtitles", async ({ page }) => {
  const component = page.locator(".demo-component-select-host");
  await expect(component.locator("[data-select-api-value] .jdf-select-api-title"))
    .toHaveText("Menu");
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  const host = page.locator(".demo-preset-select-host");
  await expect(host.getByRole("button", { name: /Preset : Dropdown/ }))
    .toBeVisible();
  const selectedValue = host.locator("[data-select-api-value]");
  await expect(selectedValue.locator(".jdf-select-api-title"))
    .toHaveText("Dropdown");
  await expect(selectedValue.locator(".jdf-select-api-hint"))
    .toContainText(/Menu patterns.*anchored dropdown/i);

  await choosePreset(page, "tooltip-discovery", "tooltip discovery");
  await expect(component.locator("[data-select-api-value] .jdf-select-api-title"))
    .toHaveText("Tooltip discovery");
  await expect(host.getByRole("button", { name: /Preset : Tooltip discovery/ }))
    .toBeVisible();
  await expect(selectedValue.locator(".jdf-select-api-title"))
    .toHaveText("Tooltip discovery");
  await expect(selectedValue.locator(".jdf-select-api-hint"))
    .toContainText(/Tooltips.*Delegated discovery/i);
  await choosePreset(page, "dialog", "simple dialog");
  await expect(component.locator("[data-select-api-value] .jdf-select-api-title"))
    .toHaveText("Dialog");
  await expect(host.getByRole("button", { name: /Preset : Simple dialog/ }))
    .toBeVisible();
});

test("preset search filters choices without desynchronizing the active preset", async ({ page }) => {
  await gotoDemoPage(page, `${presetIndex}#complete`);
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  const host = page.locator(".demo-preset-select-host");
  await host.locator(".jdf-select-api-button").click();
  const search = host.locator("[data-select-api-search]");
  await search.fill("submenu");
  const option = host.locator('[data-select-api-option="submenu"]');
  await expect(option).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute("data-demo-preset", "complete");
  await option.click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-demo-preset",
    "submenu"
  );

  await host.locator(".jdf-select-api-button").click();
  await host.locator("[data-select-api-search]").fill("tooltip discovery");
  await expect(host.locator('[data-select-api-option="tooltip-discovery"]'))
    .toHaveCount(0);
  await expect(page.locator("body")).toHaveAttribute(
    "data-demo-preset",
    "submenu"
  );
});

test("component navigation filters presets and remembers each component's selection", async ({ page }) => {
  const component = page.locator(".demo-component-select-host");
  await component.locator(".jdf-select-api-button").click();
  await expect(component.locator('[data-select-api-option="menu"]')).toBeVisible();
  await expect(component.locator('[data-select-api-option="dropdown"]'))
    .toHaveCount(0);
  await page.keyboard.press("Escape");
  await choosePreset(page, "checkbox");
  await chooseComponent(page, "tooltip");
  await expect(page.locator("body")).toHaveAttribute("data-demo-preset", "tooltip");
  await chooseComponent(page, "menu");
  await expect(page.locator("body"))
    .toHaveAttribute("data-demo-preset", "checkbox");
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  const presets = page.locator(".demo-workspace-toolbar .demo-preset-select-host");
  await presets.locator(".jdf-select-api-button").click();
  await expect(presets.locator('[data-select-api-option="radio"]')).toBeVisible();
  await expect(presets.locator('[data-select-api-option="tooltip"]')).toHaveCount(0);
});

test("the local preset selector survives rebuilds and follows direct preset hashes", async ({ page }) => {
  await setGlobalSetting(page, "Size", "large");
  await choosePreset(page, "radio");
  await expect(page.locator(".demo-preset-select-host")).toHaveCount(1);
  await page.evaluate(() => { location.hash = "#tooltip-discovery"; });
  await expect(page.locator(
    ".demo-component-select-host [data-select-api-value] .jdf-select-api-title"
  ))
    .toHaveText("Tooltip discovery");
  await expect(page.locator(
    ".demo-preset-select-host [data-select-api-value] .jdf-select-api-title"
  ))
    .toHaveText("Tooltip discovery");
  await page.evaluate(() => { location.hash = "#dropdown"; });
  await expect(page.locator(
    ".demo-component-select-host [data-select-api-value] .jdf-select-api-title"
  ))
    .toHaveText("Menu");
  await expect(page.locator(
    ".demo-preset-select-host [data-select-api-value] .jdf-select-api-title"
  ))
    .toHaveText("Dropdown");
});

test("every component uses the same Builder, Playground, and Code source panels", async ({ page }) => {
  for (const component of ["tooltip", "tooltip-discovery", ...primitiveComponents]) {
    await chooseComponent(page, component);
    for (const panel of ["builder", "playground", "code"]) {
      const toggle = page.locator(`[data-demo-view="${panel}"]`).first();
      if (await toggle.getAttribute("aria-pressed") !== "true") {
        await toggle.click();
      }
    }
    await expect(page.locator(".demo-builder-panel")).toBeVisible();
    await expect(page.locator(".demo-playground-panel")).toBeVisible();
    await expect(page.locator("#demo-code-panel")).toBeVisible();
    await expect(page.locator(".demo-workspace-toolbar .demo-preset-select-host"))
      .toHaveCount(1);
    await expect(page.locator("#demo-code")).toContainText("mountComponentPlayground");
    await transform(await page.locator("#demo-code").textContent(), { loader: "js" });
    await expect(page.locator(".demo-code-section")).toHaveCount(0);
    await page.getByRole("button", { name: "HTML", exact: true }).click();
    await expect(page.locator("#demo-html-panel")).toBeVisible();
    await page.getByRole("button", { name: "JavaScript", exact: true }).click();
  }
});

test("integration choices stay available for every component and preserve edits", async ({ page }) => {
  for (const component of ["tooltip", "tooltip-discovery", ...primitiveComponents]) {
    await chooseComponent(page, component);
    await editContentLabel(page, `Edited ${component} content`);
    const builder = await page.locator("#builder .jscmb").elementHandle();
    for (const [framework, marker] of [
      ["react", 'from "react"'],
      ["vue", 'from "vue"'],
      ["vanilla-classic", "<!doctype html>"],
      ["vanilla", 'import * as JSContextMenu']
    ]) {
      await chooseFramework(page, framework);
      await expect(page.locator("#demo-code")).toContainText(marker);
      await expect(page.locator("#demo-code"))
        .toContainText(`Edited ${component} content`);
      expect(await builder.evaluate((element) => element.isConnected)).toBe(true);
    }
  }
  await chooseFramework(page, "vue");
  await chooseComponent(page, "toast");
  await expect(page.locator(".demo-framework-select-host")).toContainText("Vue");
  await expect(page.locator("#demo-code")).toContainText('from "vue"');
  await chooseComponent(page, "menu");
  await expect(page.locator(".demo-framework-select-host")).toContainText("Vue");
  await expect(page.locator("#demo-code"))
    .toContainText('from "vue"');
});

for (const framework of ["vanilla", "vanilla-classic", "react", "vue"]) {
  test(`${framework} generated component examples render edited content and dispose`, async ({ page, context }) => {
    for (const component of [
      "toast", "dialog", "tooltip", "tooltip-discovery", "workspace"
    ]) {
      if (component === "workspace") {
        await gotoEmptyBuilder(page);
        await addWorkspaceComponent(page, "toast");
        await addWorkspaceComponent(page, "toast-info");
        await addWorkspaceComponent(page, "layout-row");
        await addWorkspaceComponent(page, "layout-block");
      } else if (component === "dialog") await choosePreset(page, "dialog-form");
      else await chooseComponent(page, component);
      await chooseFramework(page, framework);
      const label = `Literal </script> <b>${component}</b>`;
      await editContentLabel(page, label);
      await expect(page.locator("#demo-code")).toContainText(component);
      const source = await page.locator("#demo-code").textContent();
      const example = await context.newPage();
      const errors = [];
      example.on("pageerror", (error) => errors.push(error.message));
      if (framework === "vanilla-classic") {
        await routeClassicAssets(example);
        const url = new URL("/component-example.html", page.url()).href;
        await example.route(url, (route) => route.fulfill({
          contentType: "text/html", body: source
        }));
        await example.goto(url);
      } else {
        const bundle = await build({
          stdin: {
            contents: source, resolveDir: resolve("."),
            sourcefile: "generated-component.js"
          },
          bundle: true, format: "iife", globalName: "IntegrationExample",
          write: false, loader: { ".css": "empty" }, logLevel: "silent"
        });
        await example.setContent('<div id="app"></div>');
        await example.addStyleTag({ path: resolve("packages/core/src/base.css") });
        await example.addScriptTag({ content: bundle.outputFiles[0].text });
      }
      const trigger = example.getByRole("button").first();
      if (component.startsWith("tooltip")) {
        await trigger.hover();
      } else {
        await trigger.click();
      }
      await expect(example.getByText(label, { exact: true })).toBeVisible();
      if (component === "workspace") {
        await expect(example.locator("[data-workspace-layout]")).toHaveCount(2);
        await expect(example.getByText("Row", { exact: true })).toBeVisible();
        await expect(example.locator('[data-workspace-kind="toast"]')).toHaveCount(1);
        await trigger.click();
        await expect(example.getByText(label, { exact: true })).toHaveCount(0);
        await expect(example.locator(".jscm-toast")).toContainText("A new version is available");
      }
      if (component === "dialog") {
        await expect(example.getByLabel("Display name")).toHaveValue("Alex");
      }
      if (framework === "vanilla-classic") {
        await example.evaluate("dispose()");
      } else {
        await example.evaluate(() => window.IntegrationExample.unmount());
      }
      await expect(example.getByText(label, { exact: true })).toHaveCount(0);
      await expect(example.getByRole("button")).toHaveCount(0);
      await expect(example.locator("[data-workspace-layout]")).toHaveCount(0);
      expect(await example.evaluate(() => document.body.style.overflow)).toBe("");
      expect(errors).toEqual([]);
      await example.close();
    }
  });
}

test("tooltip content uses the shared row editor and supports composition without submenus", async ({ page }) => {
  await gotoDemoPage(page, `${presetIndex}#tooltip`);
  await editContentLabel(page, "A shared content row");
  const toggle = page.locator('.demo-workspace-switch [data-demo-view="builder"]');
  await toggle.click();
  await expect(page.locator("#builder [data-add-child]")).toHaveAttribute("title", "Add row");
  await expect(page.locator("#builder [data-add-root]:visible")).toHaveCount(0);
  await openItemEditor(page, page.locator("#builder .jscmb-item"));
  const editor = page.locator("#builder dialog[open]");
  await editor.getByLabel("Detail", { exact: true }).fill("A shared subtitle");
  await editor.getByRole("radio", { name: "Icons" }).check();
  await editor.getByRole("button", { name: "Add icon" }).click();
  const decorative = editor.locator("[data-inline-action]").last();
  await decorative.locator("[data-inline-icon-text]").fill("★");
  await editor.getByRole("button", { name: "Add icon" }).click();
  const action = editor.locator("[data-inline-action]").last();
  await action.locator("[data-inline-name]").fill("edit");
  await action.locator("[data-inline-label]").fill("Edit content");
  await action.locator("[data-inline-icon-text]").fill("✎");
  await editor.getByRole("button", { name: "Save", exact: true }).click();
  await toggle.click();
  await page.locator('[data-workspace-kind="tooltip"]').hover();
  const tooltip = page.getByRole("dialog", { name: "A shared content row" });
  await expect(tooltip.locator(".jscm-detail")).toHaveText("A shared subtitle");
  await expect(tooltip.getByRole("button", { name: "Edit content" }))
    .toBeVisible();
  await expect(page.locator("#demo-code")).toContainText('"icons"');
  await page.locator('[data-demo-view="code"]').click();
  await page.getByRole("button", { name: "HTML", exact: true }).click();
  await expect(page.locator("#demo-html")).toContainText("jscm-content-row");
});

test("a tooltip root accepts nested blocks while only its root stays protected", async ({ page }) => {
  await chooseComponent(page, "tooltip");
  const toggle = page.locator('[data-demo-view="builder"]');
  if (await toggle.getAttribute("aria-pressed") !== "true") await toggle.click();
  await page.locator("#builder .jscmb-item").getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menu", { name: "Builder actions" })
    .getByRole("menuitem", { name: "Add block", exact: true }).click();
  const editor = page.locator("#builder dialog[open]");
  await editor.getByRole("combobox", { name: "External content", exact: true }).selectOption("text");
  await editor.getByLabel("Content", { exact: true }).fill("Nested tooltip block");
  await editor.getByRole("button", { name: "Save", exact: true }).click();
  const parent = page.locator("#builder .jscmb-root > .jscmb-list > .jscmb-nested");
  await expect(parent.getByRole("button", { name: "Component options" })).toBeVisible();
  await expect(parent.getByRole("button", { name: "Delete component" })).toBeVisible();
  await expect(parent.locator(":scope > .jscmb-nested-header [data-remove]")).toBeHidden();
  await expect(parent.locator(":scope > .jscmb-list > .jscmb-nested > .jscmb-nested-header [data-remove]")).toBeVisible();
  await toggle.click();
  await page.locator('[data-workspace-kind="tooltip"]').hover();
  await expect(page.getByRole("tooltip")).toContainText("Nested tooltip block");
  await expect(page.locator("#demo-code")).toContainText("Nested tooltip block");
  await expect(page.locator("#demo-code")).not.toContainText('"subMenu"');
});

test("nested composition and external HTML stay editable in the real dialog tree", async ({ page }) => {
  await choosePreset(page, "dialog-form");
  const builderToggle = page.locator('[data-demo-view="builder"]');
  if (await builderToggle.getAttribute("aria-pressed") !== "true") await builderToggle.click();
  const row = page.locator("#builder .jscmb-item").filter({
    has: page.getByText("Team workspace", { exact: true })
  });
  await openItemEditor(page, row);
  const editor = page.locator("#builder dialog[open]");
  await expect(editor.getByLabel("Link URL", { exact: true })).toBeHidden();
  await expect(editor.getByLabel("File picker", { exact: true })).toBeHidden();
  await expect(editor.getByLabel("Disabled", { exact: true })).toBeHidden();
  await expect(editor.locator('select[name="itemType"]')).toHaveValue("action");
  await expect(editor.getByRole("option", { name: "Row", exact: true })).toHaveCount(1);
  await editor.getByLabel("Padding", { exact: true }).fill("4px");
  await editor.getByLabel("Margin", { exact: true }).fill("8px 12px");
  await editor.getByLabel("Fill available space", { exact: true }).check();
  await editor.getByLabel("Scroll overflowing content", { exact: true }).check();
  await editor.getByRole("combobox", { name: "External content", exact: true }).selectOption("html");
  await editor.getByLabel("Content", { exact: true }).fill(
    '<strong>External details</strong><script>window.executed=true</script>'
  );
  await editor.getByRole("button", { name: "Save", exact: true }).click();
  await openItemEditor(page, row);
  await expect(editor.getByLabel("Fill available space", { exact: true })).toBeChecked();
  await expect(editor.getByLabel("Scroll overflowing content", { exact: true })).toBeChecked();
  await expect(editor.getByLabel("Padding", { exact: true })).toHaveValue("4px");
  await expect(editor.getByLabel("Margin", { exact: true })).toHaveValue("8px 12px");
  await expect(editor.getByLabel("Content", { exact: true })).toHaveValue(/External details/);
  await editor.getByRole("button", { name: "Cancel", exact: true }).click();
  await builderToggle.click();
  await page.locator('[data-workspace-kind="dialog"]').click();
  const dialog = page.getByRole("dialog", { name: "Account settings" });
  await expect(dialog.getByLabel("Display name")).toHaveValue("Alex");
  const nested = dialog.locator(".jscm-row").filter({
    has: page.getByText("Team workspace", { exact: true })
  }).last();
  await expect(nested).toHaveClass(/jscm-grow/);
  await expect(nested).toHaveClass(/jscm-scroll/);
  await expect(nested).toHaveCSS("padding", "4px");
  await expect(nested).toHaveCSS("margin", "8px 12px");
  await expect(nested.locator("strong")).toHaveText("External details");
  await expect(dialog.locator("script")).toHaveCount(0);
  expect(await page.evaluate(() => window.executed)).toBeUndefined();
  await dialog.getByRole("button", { name: "Close account form" }).click();
  await expect(page.locator("#demo-code")).toContainText('"grow": true');
  await expect(page.locator("#demo-code")).toContainText('"margin": "8px 12px"');
  await expect(page.locator("#demo-code")).toContainText("External details");
});

test("the drawer body fills the remaining height between its editable header and footer", async ({ page }) => {
  await choosePreset(page, "drawer");
  await page.locator('[data-workspace-kind="drawer"]').click();
  const drawer = page.getByRole("dialog", { name: "Right drawer" });
  const bounds = await drawer.evaluate((element) => {
    const root = element.querySelector(".jscm-block");
    const [header, body, footer] = root.children;
    return {
      header: header.getBoundingClientRect().height,
      body: body.getBoundingClientRect().height,
      bottom: element.getBoundingClientRect().bottom - footer.getBoundingClientRect().bottom,
      scroll: getComputedStyle(body).overflowY
    };
  });
  expect(bounds.header).toBeGreaterThan(15);
  expect(bounds.body).toBeGreaterThan(300);
  expect(bounds.bottom).toBeGreaterThan(0);
  expect(bounds.bottom).toBeLessThan(40);
  expect(bounds.scroll).toBe("auto");
});

test("a dialog composes editable shared rows and blocks with an optional footer", async ({ page }) => {
  await gotoDemoPage(page, dialogPreset);
  await editContentLabel(page, "A composed dialog header");
  await page.locator('[data-workspace-kind="dialog"]').click();
  const dialog = page.getByRole("dialog", { name: "Dialog example", exact: true });
  await expect(dialog.locator(".jscm-block .jscm-content-row").first())
    .toContainText("A composed dialog header");
  await expect(dialog).toContainText("The page is inert while open.");
  await dialog.getByRole("button", { name: "Close dialog", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("#demo-code")).toContainText("createContentBlock");
  await page.locator('[data-demo-view="builder"]').click();
  await page.locator('#builder .jscmb-item [data-remove]').last().click();
  await page.locator('[data-demo-view="builder"]').click();
  await page.locator('[data-workspace-kind="dialog"]').click();
  await expect(dialog.getByRole("button", { name: "Close dialog", exact: true }))
    .toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("each primitive has varied presets with editable live content and matching source", async ({ page }) => {
  test.setTimeout(60_000);
  const presets = await page.evaluate((kinds) =>
    globalThis.JSContextMenuPresetCatalog.filter((preset) =>
      kinds.includes(preset.config.kind)
    ), primitiveComponents
  );
  const levelColors = new Map();
  for (const kind of primitiveComponents) {
    expect(presets.filter((preset) => preset.config.kind === kind).length)
      .toBeGreaterThanOrEqual(2);
  }
  for (const preset of presets) {
    await page.setViewportSize({
      width: preset.id === "dialog-editor" ? 390 : 800, height: 800
    });
    await choosePreset(page, preset.id);
    const config = preset.config;
    let label = config.items[0].label;
    if (preset.id === config.kind) {
      label = `Edited ${config.kind} content`;
      await editContentLabel(page, label);
    }
    const codeToggle = page.locator('[data-demo-view="code"]');
    if (await codeToggle.getAttribute("aria-pressed") !== "true") {
      await codeToggle.click();
    }
    await expect(page.locator("#demo-code")).toContainText(label);
    await page.getByRole("button", { name: "HTML", exact: true }).click();
    const trigger = page.locator(`[data-workspace-kind="${config.kind}"]`);
    if (config.kind === "hover-card") await trigger.hover();
    else await trigger.click();
    const notification = ["toast", "snackbar"].includes(config.kind);
    const preview = notification
      ? page.locator(".jscm-toast").last()
      : page.getByRole(config.kind === "alert-dialog" ? "alertdialog" : "dialog", {
        name: config.options.label ?? config.options.title, exact: true
      });
    await expect(preview).toBeVisible();
    await expect(preview).toContainText(label);
    if (preset.id === "dialog-editor") {
      const bounds = await preview.evaluate((element) => {
        const dialog = element.getBoundingClientRect();
        const header = element.querySelector(".jscm-label-text").getBoundingClientRect();
        return {
          padding: header.left - dialog.left,
          outside: [...element.querySelectorAll("button")].some((button) => {
            const rect = button.getBoundingClientRect();
            return rect.left < 0 || rect.right > innerWidth;
          })
        };
      });
      expect(bounds.padding).toBeGreaterThan(8);
      expect(bounds.outside).toBe(false);
    }
    await expect(page.locator("#demo-html")).toContainText(label);
    if (notification) {
      await expect(preview.locator(".jscm-toast-progress"))
        .toHaveCount(config.options.progress && config.options.duration > 0 ? 1 : 0);
      if (config.options.level) {
        await expect(preview).toHaveAttribute("data-jscm-level", config.options.level);
        levelColors.set(config.options.level, await preview.evaluate((element) =>
          getComputedStyle(element).borderInlineStartColor
        ));
      }
      await preview.locator(".jscm-toast-dismiss").click();
      await expect(page.locator(".jscm-toast-region")).toHaveCount(0);
    } else {
      await page.keyboard.press("Escape");
      await expect(preview).toBeHidden();
    }
  }
  expect(new Set(levelColors.values()).size).toBe(4);
});

test("drawer presets stay scoped and remembered, and old gallery links resolve to Dialog", async ({ page }) => {
  await gotoDemoPage(page, `${presetIndex}#overlays`);
  await expect(page.locator("body")).toHaveAttribute("data-demo-preset", "dialog");
  await choosePreset(page, "bottom-drawer");
  await chooseComponent(page, "toast");
  await chooseComponent(page, "drawer");
  await expect(page.locator("body")).toHaveAttribute("data-demo-preset", "bottom-drawer");
  const builder = page.locator('[data-demo-view="builder"]');
  if (await builder.getAttribute("aria-pressed") !== "true") await builder.click();
  const host = page.locator(".demo-preset-select-host");
  await host.locator(".jdf-select-api-button").click();
  expect(await host.locator('[data-select-api-option]:not([data-select-api-option=""])').evaluateAll((options) =>
    options.map((option) => option.dataset.selectApiOption)
  )).toEqual(["drawer", "bottom-drawer"]);
});

test("global truncation applies to menu and tooltip previews and persists", async ({ page }) => {
  const options = page.getByRole("complementary", { name: "Global demo options" });
  await page.locator('.demo-workspace-switch [data-demo-view="builder"]').click();
  await page.getByRole("button", { name: "Global options" }).click();
  const truncate = options.getByLabel("Truncate titles and subtitles");
  await expect(truncate).toBeVisible();
  await expect(truncate).toBeChecked();
  for (const enabled of [true, false]) {
    if (enabled) await truncate.check();
    else await truncate.uncheck();
    await options.getByRole("button", { name: "Close global options" }).click();
    for (const [presetId, kind] of [
      ["dropdown", "menu"], ["tooltip-actions", "tooltip"],
      ["tooltip-independent", "tooltip-discovery"]
    ]) {
      await choosePreset(page, presetId);
      const trigger = page.locator(`[data-workspace-kind="${kind}"]`);
      if (kind === "menu") await trigger.click();
      else await trigger.hover();
      const overlay = kind === "menu"
        ? page.locator(".jscm-context-menu:not(.jscm-tooltip):visible").first()
        : page.locator(".jscm-tooltip:visible");
      if (enabled) {
        await expect(overlay).not.toHaveAttribute("data-jscm-wrap-labels", "true");
      } else {
        await expect(overlay).toHaveAttribute("data-jscm-wrap-labels", "true");
      }
      await page.keyboard.press("Escape");
    }
    await page.getByRole("button", { name: "Global options" }).click();
  }
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ).wrapLabels)).toBe(true);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-demo-ready", "true");
  await page.getByRole("button", { name: "Global options" }).click();
  await expect(truncate).not.toBeChecked();
  await truncate.check();
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem("jscm-demo-preferences")
  ).wrapLabels)).toBe(false);
});

test("rich tooltip presets expose actions and independent discovery behavior", async ({ page }) => {
  for (const [id, kind, label, action] of [
    ["tooltip-actions", "tooltip", "Quarterly report", "Open report"],
    ["tooltip-independent", "tooltip-discovery", "Independent preview", "More information"]
  ]) {
    await choosePreset(page, id);
    const target = page.locator(`[data-workspace-kind="${kind}"]`);
    await target.hover();
    const tooltip = page.getByRole("dialog", { name: label, exact: true });
    await expect(tooltip).toBeVisible();
    if (id === "tooltip-independent") {
      await expect(target).toHaveAttribute("data-jscm-tooltip-mode", "instance");
      await page.mouse.move(0, 0);
      await expect(tooltip).toBeVisible();
    }
    await tooltip.getByRole("button", { name: action }).click();
    await expect(tooltip).toBeHidden();
  }
});

test("menu presets retain lazy submenus and custom preview content", async ({ page }) => {
  for (const [presetId, label] of [
    ["lazy", "Recent"], ["complete", "Recent files"]
  ]) {
    await choosePreset(page, presetId);
    await page.locator('[data-workspace-kind="menu"]').click();
    await page.getByRole("menuitem", { name: new RegExp(label) }).hover();
    await expect(page.getByRole("menuitem", { name: "Report.pdf" })).toBeVisible();
    if (presetId === "complete") {
      await expect(page.getByText("Preview-only HTML. It is not part of the menu JSON."))
        .toBeVisible();
    }
    await page.keyboard.press("Escape");
  }
  await choosePreset(page, "sections");
  await page.locator('[data-workspace-kind="menu"]').click();
  const controls = page.locator(".demo-custom-menu-controls");
  await controls.getByLabel("Name").fill("Alex");
  await controls.getByLabel("Enable notifications").check();
  await controls.getByLabel("Category").selectOption("Work");
  await controls.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator(".jscm-context-menu:visible")).toHaveCount(0);
});

test("the preset browser works from a static file without fetching JSON", async ({ page }) => {
  let catalogRequests = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/presets.json")) catalogRequests += 1;
  });

  const file = pathToFileURL(
    resolve("packages/builder/presets/index.html")
  ).href;
  await page.goto(file);
  await expect(page.locator("html")).toHaveAttribute("data-demo-ready", "true");
  await expect(page.locator("body")).toHaveAttribute(
    "data-demo-preset",
    "complete"
  );
  expect(catalogRequests).toBe(0);
});

test("the icon preset renders its native icons", async ({ page }) => {
  await gotoDemoPage(page, `${presetIndex}#icons`);
  await page.locator('[data-demo-view="builder"]').click();
  const icon = page.locator("#builder .jscmb-item-icon").first();
  await expect(icon).toHaveText("★");
});

test("notification options are applied in the shared Builder", async ({ page }) => {
  await choosePreset(page, "toast");
  await page.locator('[data-demo-view="builder"]').click();
  await page.getByRole("button", { name: "Component options" }).click();
  await page.getByLabel("Component options JSON").fill(JSON.stringify({
    duration: 0, position: "top-left", role: "alert"
  }));
  await page.getByRole("button", { name: "Apply component settings" }).click();
  await page.getByRole("complementary", { name: "Global demo options" })
    .getByRole("button", { name: "Close global options" }).click();
  await page.locator('[data-workspace-kind="toast"]').click();
  const toast = page.locator(".jscm-toast-region-top-left .jscm-toast");
  await expect(toast).toBeVisible();
  await expect(toast.locator('[role="alert"]')).toHaveCount(1);
  await toast.locator(".jscm-toast-dismiss").click();
  await expect(toast).toHaveCount(0);
});

test("the builder dropdown opens below its button with the configured gap", async ({ page }) => {
  const trigger = page.locator('[data-workspace-kind="menu"]');
  await trigger.click();
  const menu = page.locator("ul.jscm-context-menu:not(.jscm-sub-menu):visible");
  await expect(menu).toBeVisible();
  const triggerBox = await trigger.boundingBox();
  const menuBox = await menu.boundingBox();
  expect(menuBox.x).toBeCloseTo(triggerBox.x, 0);
  expect(menuBox.y).toBeCloseTo(triggerBox.y + triggerBox.height + 8, 0);
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(menu).toBeHidden();
});

test("the attached parent anchors child clicks and aligns right or flips above", async ({ page }) => {
  await page.evaluate(() => {
    const trigger = document.createElement("button");
    trigger.id = "edge-trigger";
    trigger.style.cssText = "position:fixed; right:10px; bottom:10px; width:60px; height:40px; margin:4px";
    trigger.innerHTML = "<span>Edge trigger</span>";
    document.body.append(trigger);
    const menu = globalThis.JSContextMenu.createContextMenu({ closeOnMouseLeave: false });
    menu.attach(trigger, () => [{ label: "A wide menu action" }], {
      openEvents: ["click"],
      position: "anchor",
      offset: 8,
      longPressMs: false
    });
  });
  const trigger = page.locator("#edge-trigger");
  await trigger.locator("span").click();
  const menu = page.locator("ul.jscm-context-menu:not(.jscm-sub-menu):visible");
  const triggerBox = await trigger.boundingBox();
  const menuBox = await menu.boundingBox();
  expect(menuBox.x + menuBox.width).toBeCloseTo(triggerBox.x + triggerBox.width, 0);
  expect(menuBox.y + menuBox.height).toBeCloseTo(triggerBox.y - 8, 0);
});

test("the default gap is zero and right alignment preserves a custom height limit", async ({ page }) => {
  await page.evaluate(() => {
    const trigger = document.createElement("button");
    trigger.id = "right-trigger";
    trigger.textContent = "Right trigger";
    trigger.style.cssText = "position:fixed; right:10px; top:100px; width:80px; height:40px; margin:4px";
    document.body.append(trigger);
    const menu = globalThis.JSContextMenu.createContextMenu({ closeOnMouseLeave: false });
    menu.element.style.setProperty("--jscm-max-height", "60px");
    menu.attach(trigger, () => Array.from({ length: 10 }, (_, i) => ({ label: `A wide menu action ${i}` })), {
      openEvents: ["click"],
      position: "anchor",
      longPressMs: false
    });
  });
  const trigger = page.locator("#right-trigger");
  await trigger.click();
  const menu = page.locator("ul.jscm-context-menu:not(.jscm-sub-menu):visible");
  const triggerBox = await trigger.boundingBox();
  const menuBox = await menu.boundingBox();
  expect(menuBox.x + menuBox.width).toBeCloseTo(triggerBox.x + triggerBox.width, 0);
  expect(menuBox.y).toBeCloseTo(triggerBox.y + triggerBox.height, 0);
  expect(menuBox.height).toBeLessThanOrEqual(60);
});

test("a tall anchored menu scrolls on the side with more room", async ({ page }) => {
  await page.evaluate(() => {
    const trigger = document.createElement("button");
    trigger.id = "tall-trigger";
    trigger.textContent = "Tall trigger";
    trigger.style.cssText = "position:fixed; left:20px; top:240px; height:40px";
    document.body.append(trigger);
    const menu = globalThis.JSContextMenu.createContextMenu({ closeOnMouseLeave: false });
    menu.attach(trigger, () => Array.from({ length: 60 }, (_, i) => ({ label: `Action ${i}` })), {
      openEvents: ["click"],
      position: "anchor",
      offset: 8,
      longPressMs: false
    });
  });
  const trigger = page.locator("#tall-trigger");
  await trigger.click();
  const menu = page.locator("ul.jscm-context-menu:not(.jscm-sub-menu):visible");
  const triggerBox = await trigger.boundingBox();
  const menuBox = await menu.boundingBox();
  expect(menuBox.y).toBeCloseTo(triggerBox.y + triggerBox.height + 8, 0);
  expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(600);
  expect(await menu.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true);
});

test("rebuilding the preview does not retain previous dropdown listeners", async ({ page }) => {
  await page.evaluate(() => {
    const host = document.createElement("div");
    host.id = "other-builder";
    document.body.append(host);
    globalThis.previewCalls = 0;
    const builder = globalThis.JSContextMenuBuilder.createContextMenuBuilder(
      host,
      [{ label: "Action" }],
      {
        previewDropdown: {},
        closeOnMouseLeave: false,
        transformPreviewItems(items) {
          globalThis.previewCalls += 1;
          return items;
        }
      }
    );
    builder.setItems([{ label: "Updated" }]);
    builder.setItems([{ label: "Updated again" }]);
  });
  await page.locator("#other-builder [data-preview-dropdown]").click();
  expect(await page.evaluate(() => globalThis.previewCalls)).toBe(1);
  await expect(page.getByRole("menuitem", { name: "Updated again" })).toBeVisible();
});

test("the tooltip preview changes position, size, and wraps long text", async ({ page }) => {
  await choosePreset(page, "tooltip");
  await page.locator('[data-demo-view="builder"]').click();
  await page.getByRole("button", { name: "Component options" }).click();
  await page.getByLabel("Component options JSON").fill(JSON.stringify({
    position: "bottom", delay: 0, size: "large", wrapLabels: true
  }));
  await page.getByRole("button", { name: "Apply component settings" }).click();
  await page.getByRole("complementary", { name: "Global demo options" })
    .getByRole("button", { name: "Close global options" }).click();
  await page.locator('[data-workspace-kind="tooltip"]').hover();
  const tooltip = page.locator(".jscm-tooltip:visible");
  await expect(tooltip).toHaveAttribute("data-jscm-position", "bottom");
  await expect(tooltip).toHaveAttribute("data-jscm-wrap-labels", "true");
  await expect(tooltip).toHaveCSS("font-size", "15px");
});

test("the configured text is safely shown in the preview and code", async ({ page }) => {
  await choosePreset(page, "tooltip");
  const text = 'First <b>line</b>\nA "second" line';
  await editContentLabel(page, text);
  await page.locator('[data-workspace-kind="tooltip"]').hover();
  const tooltip = page.locator(".jscm-tooltip:visible");
  await expect(tooltip).toContainText('First <b>line</b>');
  await expect(tooltip.locator("b")).toHaveCount(0);
  await expect(page.locator("#demo-code")).toContainText(JSON.stringify(text));
});
