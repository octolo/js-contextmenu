import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.setContent(`
    <button id="trigger" type="button"
      style="position:fixed; left:200px; top:200px; width:100px; height:40px">
      Profile
    </button>
    <div id="origin">
      <section id="content">
        <p>Profile preview</p>
        <button id="details">View details</button>
      </section>
    </div>
    <button id="outside">Outside</button>
  `);
  await page.addStyleTag({ path: resolve("packages/core/src/base.css") });
  await page.addScriptTag({
    path: resolve("packages/core/browser/js-contextmenu.js")
  });
  await page.evaluate(() => {
    window.hoverCard = JSContextMenu.createHoverCard(
      document.querySelector("#trigger"),
      document.querySelector("#content"),
      { label: "Profile preview", openDelay: 100, closeDelay: 120 }
    );
  });
});

test("opens after hover delay without stealing focus and stays open across the gap", async ({ page }) => {
  const trigger = page.locator("#trigger");
  const outside = page.locator("#outside");
  const card = page.getByRole("dialog", { name: "Profile preview" });
  await outside.focus();
  await trigger.hover();
  await page.waitForTimeout(40);
  await expect(card).toBeHidden();
  await expect(card).toBeVisible();
  await expect(outside).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");

  await card.hover();
  await page.waitForTimeout(150);
  await expect(card).toBeVisible();
  await page.mouse.move(780, 580);
  await expect(card).toBeHidden();
});

test("opens immediately on keyboard focus and dismisses on Escape", async ({ page }) => {
  const trigger = page.locator("#trigger");
  const card = page.getByRole("dialog", { name: "Profile preview" });
  await trigger.focus();

  await expect(card).toBeVisible();
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("click opens without toggling closed and outside interaction dismisses", async ({ page }) => {
  const trigger = page.locator("#trigger");
  const card = page.getByRole("dialog", { name: "Profile preview" });
  await trigger.click();
  await expect(card).toBeVisible();
  await trigger.click();
  await expect(card).toBeVisible();

  await page.locator("#outside").click();
  await expect(card).toBeHidden();
});

test("cancels a pending open when the pointer leaves", async ({ page }) => {
  await page.locator("#trigger").hover();
  await page.waitForTimeout(30);
  await page.mouse.move(780, 580);
  await page.waitForTimeout(150);

  await expect(page.getByRole("dialog", { name: "Profile preview" })).toBeHidden();
});

test("focus inside the card prevents closing until focus leaves", async ({ page }) => {
  await page.locator("#trigger").focus();
  const card = page.getByRole("dialog", { name: "Profile preview" });
  await expect(card).toBeVisible();
  await page.locator("#details").focus();
  await page.mouse.move(780, 580);
  await page.waitForTimeout(150);
  await expect(card).toBeVisible();

  await page.locator("#outside").focus();
  await expect(card).toBeHidden();
});

test("destroy cancels timers, restores content and trigger attributes", async ({ page }) => {
  const trigger = page.locator("#trigger");
  await trigger.hover();
  await page.evaluate(() => window.hoverCard.destroy());
  await page.waitForTimeout(150);

  await expect(page.locator("#origin #content")).toBeVisible();
  await expect(page.locator(".jscm-hover-card")).toHaveCount(0);
  await expect(trigger).not.toHaveAttribute("aria-haspopup");
  await expect(trigger).not.toHaveAttribute("aria-expanded");
});

test("rejects invalid delays before moving content", async ({ page }) => {
  await page.evaluate(() => window.hoverCard.destroy());
  await expect(page.evaluate(() => {
    JSContextMenu.createHoverCard(
      document.querySelector("#trigger"),
      document.querySelector("#content"),
      { label: "Profile preview", openDelay: -1 }
    );
  })).rejects.toThrow("HoverCard open delay must be a non-negative finite number");
  await expect(page.evaluate(() => {
    JSContextMenu.createHoverCard(
      document.querySelector("#trigger"),
      document.querySelector("#content"),
      { label: "Profile preview", closeDelay: Number.POSITIVE_INFINITY }
    );
  })).rejects.toThrow("HoverCard close delay must be a non-negative finite number");
  await expect(page.locator("#content").locator("xpath=..")).toHaveAttribute(
    "id",
    "origin"
  );
  await expect(page.locator(".jscm-hover-card")).toHaveCount(0);
});
