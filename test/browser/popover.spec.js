import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.setContent(`
    <button id="trigger" type="button"
      aria-controls="existing-panel jscm-popover-1"
      style="position:fixed; left:200px; top:200px; width:100px; height:40px">
      Settings
    </button>
    <div id="origin">
      <section id="content"><button id="inside">Save</button></section>
    </div>
    <button id="outside">Outside</button>
  `);
  await page.addStyleTag({ path: resolve("packages/core/src/base.css") });
  await page.addScriptTag({
    path: resolve("packages/core/browser/js-contextmenu.js")
  });
  await page.evaluate(() => {
    window.popover = JSContextMenu.createPopover(
      document.querySelector("#trigger"),
      document.querySelector("#content"),
      { label: "Settings" }
    );
  });
});

test("opens as an accessible anchored dialog and closes on Escape", async ({ page }) => {
  const trigger = page.locator("#trigger");
  const popover = page.getByRole("dialog", { name: "Settings" });

  await trigger.click();
  await expect(popover).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(trigger).toHaveAttribute("aria-controls", /existing-panel jscm-popover-/);
  await expect(popover).toBeFocused();
  await expect(popover).toHaveAttribute("data-jscm-position", "bottom-left");

  await page.keyboard.press("Tab");
  await expect(page.locator("#inside")).toBeFocused();
  await page.keyboard.press("Escape");

  await expect(popover).toBeHidden();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
});

test("outside pointer interaction dismisses without stealing focus", async ({ page }) => {
  const trigger = page.locator("#trigger");
  const outside = page.locator("#outside");

  await trigger.click();
  await outside.click();

  await expect(page.getByRole("dialog", { name: "Settings" })).toBeHidden();
  await expect(outside).toBeFocused();
});

test("flips above the trigger near the viewport edge and updates appearance", async ({ page }) => {
  await page.locator("#trigger").evaluate((trigger) => {
    trigger.style.top = "550px";
    window.popover.setTheme("glass");
    window.popover.setSize("large");
    window.popover.setColorScheme("dark");
    window.popover.setRadius("12px");
  });
  await page.locator("#trigger").click();

  const popover = page.getByRole("dialog", { name: "Settings" });
  await expect(popover).toHaveAttribute("data-jscm-position", "top-left");
  await expect(popover).toHaveAttribute("data-jscm-theme", "glass");
  await expect(popover).toHaveAttribute("data-jscm-color-scheme", "dark");
  await expect(popover).toHaveCSS("font-size", "15px");
  await expect(popover).toHaveCSS("border-radius", "12px");
});

test("destroy restores content and trigger attributes while preserving other controls", async ({ page }) => {
  await page.locator("#trigger").evaluate((trigger) => {
    trigger.setAttribute("aria-controls", `${trigger.getAttribute("aria-controls")} another-panel`);
    window.popover.open();
    window.popover.destroy();
    window.popover.destroy();
  });

  await expect(page.locator("#content")).toHaveCount(1);
  await expect(page.locator("#content").locator("xpath=..")).toHaveAttribute("id", "origin");
  await expect(page.locator("#trigger")).toHaveAttribute(
    "aria-controls",
    "existing-panel jscm-popover-1 another-panel"
  );
  await expect(page.locator("#trigger")).not.toHaveAttribute("aria-haspopup");
  await expect(page.locator("#trigger")).not.toHaveAttribute("aria-expanded");
  await expect(page.locator(".jscm-popover")).toHaveCount(0);
});

test("invalid options do not move content or modify the trigger", async ({ page }) => {
  await page.evaluate(() => window.popover.destroy());
  const invalidOptions = [
    { label: " " },
    { label: "Settings", radius: "invalid" }
  ];
  for (const options of invalidOptions) {
    await expect(page.evaluate((popoverOptions) => {
      JSContextMenu.createPopover(
        document.querySelector("#trigger"),
        document.querySelector("#content"),
        popoverOptions
      );
    }, options)).rejects.toThrow(/Popover label|Invalid CSS border radius/);
  }

  await expect(page.locator("#content").locator("xpath=..")).toHaveAttribute("id", "origin");
  await expect(page.locator("#trigger")).not.toHaveAttribute("aria-haspopup");
  await expect(page.locator(".jscm-popover")).toHaveCount(0);
});
