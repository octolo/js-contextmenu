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
