import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.setContent(`
    <button id="opener" type="button">Open dialog</button>
    <div id="origin">
      <section id="content">
        <button id="first">First</button>
        <button id="last">Last</button>
      </section>
      <section id="second-content"><button id="second-focus">Second</button></section>
    </div>
    <button id="outside">Outside</button>
  `);
  await page.addStyleTag({ path: resolve("packages/core/src/base.css") });
  await page.addScriptTag({
    path: resolve("packages/core/browser/js-contextmenu.js")
  });
  await page.evaluate(() => {
    document.documentElement.style.overflow = "clip";
    document.body.style.overflow = "auto";
    window.dialog = JSContextMenu.createDialog(
      document.querySelector("#content"),
      { label: "Edit record" }
    );
    window.secondDialog = JSContextMenu.createDialog(
      document.querySelector("#second-content"),
      { label: "Confirm changes" }
    );
  });
});

test("traps focus, locks the background, and restores focus on Escape", async ({ page }) => {
  const opener = page.locator("#opener");
  await opener.click();
  await page.evaluate(() => window.dialog.open());

  const dialog = page.getByRole("dialog", { name: "Edit record" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect(page.locator("#first")).toBeFocused();
  const bounds = await dialog.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.x + bounds.width / 2).toBeCloseTo(400, 0);
  expect(bounds.y + bounds.height / 2).toBeCloseTo(300, 0);
  await expect(page.locator("#outside")).toHaveAttribute("inert", "");
  await expect(page.locator("html")).toHaveCSS("overflow", "hidden");
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");

  await page.keyboard.press("Tab");
  await expect(page.locator("#last")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#first")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("#last")).toBeFocused();
  await page.keyboard.press("Escape");

  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(page.locator("#outside")).not.toHaveAttribute("inert");
  await expect(page.locator("html")).toHaveCSS("overflow", "clip");
  await expect(page.locator("body")).toHaveCSS("overflow", "auto");
});

test("keeps an empty dialog focused", async ({ page }) => {
  await page.evaluate(() => {
    window.dialog.destroy();
    const emptyContent = document.createElement("section");
    document.querySelector("#origin").append(emptyContent);
    window.dialog = JSContextMenu.createDialog(
      emptyContent,
      { label: "Read only details" }
    );
    window.dialog.open();
  });

  const dialog = page.getByRole("dialog", { name: "Read only details" });
  await expect(dialog).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog).toBeFocused();
});

test("disabling Escape keeps the modal and underlying dialog open", async ({ page }) => {
  await page.evaluate(() => {
    window.secondDialog.destroy();
    window.secondDialog = JSContextMenu.createDialog(
      document.querySelector("#second-content"),
      { label: "Confirm changes", closeOnEscape: false }
    );
    window.dialog.open();
    window.secondDialog.open();
  });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Confirm changes" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Edit record" })).toBeVisible();
  await page.evaluate(() => window.secondDialog.close());
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Edit record" })).toBeHidden();
});

test("keeps background clicks from dismissing unless enabled", async ({ page }) => {
  await page.evaluate(() => window.dialog.open());
  await page.mouse.click(4, 4);
  await expect(page.getByRole("dialog", { name: "Edit record" })).toBeVisible();

  await page.evaluate(() => {
    window.dialog.destroy();
    window.dialog = JSContextMenu.createDialog(
      document.querySelector("#content"),
      { label: "Edit record", closeOnBackdrop: true }
    );
    window.dialog.open();
  });
  await page.mouse.click(4, 4);
  await expect(page.getByRole("dialog", { name: "Edit record" })).toBeHidden();
});

test("only the topmost dialog handles Escape and holds the modal lock", async ({ page }) => {
  const opener = page.locator("#opener");
  await opener.click();
  await page.evaluate(() => {
    window.dialog.open();
    window.secondDialog.open();
  });

  await expect(page.locator("#second-focus")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Confirm changes" })).toBeHidden();
  await expect(page.getByRole("dialog", { name: "Edit record" })).toBeVisible();
  await expect(page.locator("#first")).toBeFocused();
  await expect(page.locator("#outside")).toHaveAttribute("inert", "");
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Edit record" })).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(page.locator("#outside")).not.toHaveAttribute("inert");
});

test("keeps a dialog-mounted dropdown above the backdrop and on the Escape stack", async ({ page }) => {
  await page.evaluate(() => {
    const trigger = document.createElement("button");
    trigger.id = "dialog-menu-trigger";
    trigger.textContent = "Actions";
    window.dialog.element.append(trigger);
    window.dialog.open();
    window.dropdown = JSContextMenu.createDropdownMenu(
      trigger,
      [{ label: "Archive" }],
      { mount: window.dialog.element }
    );
  });
  await page.locator("#dialog-menu-trigger").click();

  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute("data-jscm-position");
  await page.keyboard.press("Escape");

  await expect(menu).toBeHidden();
  await expect(page.getByRole("dialog", { name: "Edit record" })).toBeVisible();
});

test("destroy restores content and invalid options leave it untouched", async ({ page }) => {
  await page.evaluate(() => window.dialog.open());
  await page.evaluate(() => window.dialog.destroy());
  await expect(page.locator("#content").locator("xpath=..")).toHaveAttribute(
    "id",
    "origin"
  );
  await expect(page.locator(".jscm-dialog-layer")).toHaveCount(1);

  await page.evaluate(() => {
    window.secondDialog.destroy();
  });
  await expect(page.locator("#second-content").locator("xpath=..")).toHaveAttribute(
    "id",
    "origin"
  );
  await expect(page.evaluate(() => {
    JSContextMenu.createDialog(
      document.querySelector("#content"),
      { label: " " }
    );
  })).rejects.toThrow("Dialog label must be a non-empty string");
  await expect(page.locator("#content").locator("xpath=..")).toHaveAttribute(
    "id",
    "origin"
  );
});
