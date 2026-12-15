import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.setContent(`
    <button id="trigger" type="button">Open filters</button>
    <div id="origin">
      <section id="content"><button id="first">First filter</button></section>
    </div>
    <button id="outside">Outside</button>
  `);
  await page.addStyleTag({ path: resolve("packages/core/src/base.css") });
  await page.addScriptTag({
    path: resolve("packages/core/browser/js-contextmenu.js")
  });
  await page.evaluate(() => {
    window.drawer = JSContextMenu.createDrawer(
      document.querySelector("#content"),
      { label: "Filters" }
    );
  });
});

test("opens from the right and reuses modal focus and Escape handling", async ({ page }) => {
  const trigger = page.locator("#trigger");
  await trigger.click();
  await page.evaluate(() => window.drawer.open());

  const drawer = page.getByRole("dialog", { name: "Filters" });
  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveClass(/jscm-drawer-right/);
  await expect(drawer).toHaveCSS("transform", "none");
  await expect(page.locator("#first")).toBeFocused();
  const bounds = await drawer.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.x + bounds.width).toBeCloseTo(800, 0);
  expect(bounds.width).toBeCloseTo(448, 0);

  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.locator("#outside")).not.toHaveAttribute("inert");
});

test("supports left and bottom placements", async ({ page }) => {
  await page.evaluate(() => {
    window.drawer.destroy();
    window.drawer = JSContextMenu.createDrawer(
      document.querySelector("#content"),
      { label: "Filters", side: "left" }
    );
    window.drawer.open();
  });
  const leftDrawer = page.getByRole("dialog", { name: "Filters" });
  await expect(leftDrawer).toHaveCSS("transform", "none");
  let bounds = await leftDrawer.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.x).toBeCloseTo(0, 0);

  await page.evaluate(() => {
    window.drawer.destroy();
    window.drawer = JSContextMenu.createDrawer(
      document.querySelector("#content"),
      { label: "Filters", side: "bottom" }
    );
    window.drawer.open();
  });
  const bottomDrawer = page.getByRole("dialog", { name: "Filters" });
  await expect(bottomDrawer).toHaveClass(/jscm-drawer-bottom/);
  await expect(bottomDrawer).toHaveCSS("transform", "none");
  bounds = await bottomDrawer.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.y + bounds.height).toBeCloseTo(600, 0);
  expect(bounds.width).toBeCloseTo(800, 0);
});

test("respects reduced-motion preferences", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => window.drawer.open());

  await expect(page.getByRole("dialog", { name: "Filters" })).toHaveCSS(
    "animation-name",
    "none"
  );
});

test("closes on backdrop only when configured", async ({ page }) => {
  await page.evaluate(() => {
    window.drawer.destroy();
    window.drawer = JSContextMenu.createDrawer(
      document.querySelector("#content"),
      { label: "Filters", closeOnBackdrop: true }
    );
    window.drawer.open();
  });
  await page.mouse.click(4, 4);
  await expect(page.getByRole("dialog", { name: "Filters" })).toBeHidden();
});

test("destroy restores content and removes modal state", async ({ page }) => {
  await page.evaluate(() => window.drawer.open());
  await page.evaluate(() => window.drawer.destroy());

  await expect(page.locator("#origin #content")).toBeVisible();
  await expect(page.locator(".jscm-dialog-layer")).toHaveCount(0);
  await expect(page.locator("#outside")).not.toHaveAttribute("inert");
});

test("rejects an invalid side without moving content", async ({ page }) => {
  await page.evaluate(() => window.drawer.destroy());
  await expect(page.evaluate(() => {
    JSContextMenu.createDrawer(
      document.querySelector("#content"),
      { label: "Filters", side: "top" }
    );
  })).rejects.toThrow("Drawer side must be left, right, or bottom");
  await expect(page.locator("#content").locator("xpath=..")).toHaveAttribute(
    "id",
    "origin"
  );
  await expect(page.locator(".jscm-dialog-layer")).toHaveCount(0);
});
