import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";

const preset = pathToFileURL(resolve("packages/builder/presets/dropdown.html")).href;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.goto(preset);
});

test("the builder dropdown opens below its button with the configured gap", async ({ page }) => {
  const trigger = page.getByRole("button", { name: "Open dropdown" });
  await trigger.click();
  const menu = page.locator("ul.jscm-context-menu:not(.jscm-sub-menu)");
  await expect(menu).toBeVisible();
  const triggerBox = await trigger.boundingBox();
  const menuBox = await menu.boundingBox();
  expect(menuBox.x).toBeCloseTo(triggerBox.x, 0);
  expect(menuBox.y).toBeCloseTo(triggerBox.y + triggerBox.height + 8, 0);
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page.locator("[data-log]")).toHaveText("Action: Settings");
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
    trigger.style.cssText = "position:fixed; right:10px; top:20px; width:80px; height:40px; margin:4px";
    document.body.append(trigger);
    const menu = globalThis.JSContextMenu.createContextMenu({ closeOnMouseLeave: false });
    menu.element.style.setProperty("--jscm-max-height", "60px");
    menu.attach(trigger, () => Array.from({ length: 10 }, (_, i) => ({ label: `Long action ${i}` })), {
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
  await page.goto(pathToFileURL(resolve("packages/builder/presets/index.html")).href);
  await page.getByRole("link", { name: /Tooltip/ }).click();
  await expect(page.getByRole("heading", { name: "Tooltip" })).toBeVisible();
  const positionInput = page.getByRole("combobox", { name: "Position" });
  const button = page.getByRole("button", { name: "Show tooltip" });
  await button.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const text = await page.getByLabel("Tooltip text").inputValue();
  for (const position of ["top", "bottom", "left", "right"]) {
    await positionInput.selectOption(position);
    await button.focus();
    const example = page.getByRole("tooltip");
    await expect(example).toBeVisible();
    await expect(example).toHaveText(text);
    await expect(example).toHaveAttribute("data-jscm-position", position);
  }
  for (const [size, fontSize] of [
    ["small", "12px"],
    ["normal", "13px"],
    ["large", "15px"]
  ]) {
    await page.getByRole("combobox", { name: "Size" }).selectOption(size);
    await button.focus();
    const example = page.getByRole("tooltip");
    await expect(example).toBeVisible();
    await expect(example).toHaveText(text);
    await expect(example).toHaveCSS("font-size", fontSize);
  }
  await page.getByLabel("Tooltip text").fill("A very long tooltip text ".repeat(10));
  await button.focus();
  const multiline = page.getByRole("tooltip");
  await expect(multiline).toBeVisible();
  expect(await multiline.locator(".jscm-tooltip-content").evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getClientRects().length;
  })).toBeGreaterThan(1);
});

test("tooltip preview controls apply appearance to every example", async ({ page }) => {
  await page.goto(pathToFileURL(resolve("packages/builder/presets/tooltip.html")).href);
  await page.getByRole("combobox", { name: "Theme" }).selectOption("glass");
  await page.getByLabel("Dark", { exact: true }).check();
  await page.getByRole("combobox", { name: "Size" }).selectOption("large");
  await page.getByLabel("Menu border radius").fill("12px");
  await page.getByLabel("Primary color", { exact: true }).fill("#234567");
  await page.getByLabel("Primary color", { exact: true }).dispatchEvent("change");
  await expect(page.locator("#example-code")).toContainText('"background": "#234567"');
  await page.getByLabel("Menu background", { exact: true }).fill("#234567");
  await page.getByRole("textbox", { name: "Text color", exact: true }).fill("#fefefe");
  await page.getByLabel("Border and separator", { exact: true }).fill("#88aacc");
  await page.getByLabel("Bold").check();
  await expect(page.locator('[role="tooltip"]')).toHaveCount(1);
  const button = page.getByRole("button", { name: "Show tooltip" });
  await button.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await button.focus();
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveAttribute("data-jscm-theme", "glass");
  await expect(tooltip).toHaveAttribute("data-jscm-color-scheme", "dark");
  await expect(tooltip).toHaveCSS("font-size", "15px");
  await expect(tooltip).toHaveCSS("border-radius", "12px");
  await expect(tooltip).toHaveCSS("border-color", "rgb(136, 170, 204)");
  await expect(tooltip.locator(".jscm-tooltip-content")).toHaveCSS("color", "rgb(254, 254, 254)");
  await expect(tooltip.locator(".jscm-tooltip-content")).toHaveCSS("font-weight", "700");
  const arrowBackground = await tooltip.evaluate((element) => getComputedStyle(element, "::after").backgroundColor);
  expect(arrowBackground).toBe("rgb(35, 69, 103)");
  await expect(page.locator("#example-code")).toContainText('"background": "#234567"');

  const primary = page.getByLabel("Primary color", { exact: true });
  await primary.fill("");
  await primary.dispatchEvent("change");
  const background = page.getByLabel("Menu background", { exact: true });
  await background.fill("not-a-color");
  await background.dispatchEvent("change");
  expect(await background.evaluate((element) => element.validationMessage)).toContain("valid CSS color");
  await expect(page.locator('[role="tooltip"]')).toHaveCount(1);
  await background.fill("");
  await background.dispatchEvent("change");
  await button.focus();
  await expect(tooltip).toBeVisible();
  expect(await tooltip.evaluate((element) => element.style.getPropertyValue("--jscm-custom-bg"))).toBe("");
});

test("the configured text is safely shown in the preview and code", async ({ page }) => {
  await page.goto(pathToFileURL(resolve("packages/builder/presets/tooltip.html")).href);
  const text = 'First <b>line</b>\nA "second" line';
  await page.getByLabel("Tooltip text").fill(text);
  const tooltips = page.locator('[role="tooltip"]');
  await expect(tooltips).toHaveCount(1);
  await expect(tooltips).toHaveText(text);
  await expect(tooltips.locator("b")).toHaveCount(0);
  await expect(page.locator("#example-code")).toContainText(JSON.stringify(text));
  await page.getByRole("combobox", { name: "Position" }).selectOption("bottom");
  await expect(page.locator("#example-code")).toContainText('"position": "bottom"');
  await page.getByRole("button", { name: "Show tooltip" }).focus();
  const visible = page.getByRole("tooltip");
  await expect(visible).toBeVisible();
  const lines = await visible.locator(".jscm-tooltip-content").evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getClientRects().length;
  });
  expect(lines).toBeGreaterThan(1);
});

test("the vanilla example updates its tooltip with the selected theme", async ({ page }) => {
  await page.goto(pathToFileURL(resolve("examples/vanilla/index.html")).href);
  const trigger = page.getByRole("button", { name: "Show tooltip" });
  const tooltip = page.locator('[role="tooltip"]');
  await trigger.focus();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveText("A hint from the core API");
  await expect(tooltip).toHaveAttribute("data-jscm-theme", "glass");
  await page.getByLabel("Theme").selectOption("default");
  await expect(tooltip).toHaveCount(1);
  await trigger.focus();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveAttribute("data-jscm-theme", "default");
});

test("the web component example includes a core tooltip", async ({ page }) => {
  await page.goto(pathToFileURL(resolve("examples/web-component/index.html")).href);
  await page.getByRole("button", { name: "Show tooltip" }).focus();
  await expect(page.getByRole("tooltip")).toHaveText("A hint from the core API");
  await page.keyboard.press("Escape");
  await expect(page.locator('[role="tooltip"]')).toBeHidden();
});
