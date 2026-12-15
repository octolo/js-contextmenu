import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.setContent(`
    <button id="trigger" type="button">View image</button>
    <figure id="origin">
      <img
        id="image"
        alt="A mountain at sunset"
        width="1200"
        height="800"
        src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
      >
    </figure>
    <button id="outside">Outside</button>
  `);
  await page.addStyleTag({ path: resolve("packages/core/src/base.css") });
  await page.addScriptTag({
    path: resolve("packages/core/browser/js-contextmenu.js")
  });
  await page.evaluate(() => {
    window.lightbox = JSContextMenu.createLightbox(
      document.querySelector("#image"),
      { label: "Image viewer" }
    );
  });
});

test("opens an accessible modal and constrains media to the viewport", async ({ page }) => {
  const trigger = page.locator("#trigger");
  await trigger.click();
  await page.evaluate(() => window.lightbox.open());

  const lightbox = page.getByRole("dialog", { name: "Image viewer" });
  await expect(lightbox).toBeVisible();
  await expect(lightbox).toHaveClass(/jscm-lightbox/);
  await expect(page.getByRole("img", { name: "A mountain at sunset" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Close image viewer" })).toBeFocused();
  const bounds = await page.locator("#image").boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.y).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(800);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(600);

  await page.keyboard.press("Escape");
  await expect(lightbox).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("closes on backdrop by default and supports disabling backdrop dismissal", async ({ page }) => {
  await page.evaluate(() => window.lightbox.open());
  await page.mouse.click(4, 4);
  await expect(page.getByRole("dialog", { name: "Image viewer" })).toBeHidden();

  await page.evaluate(() => {
    window.lightbox.destroy();
    window.lightbox = JSContextMenu.createLightbox(
      document.querySelector("#image"),
      { label: "Image viewer", closeOnBackdrop: false }
    );
    window.lightbox.open();
  });
  await page.mouse.click(4, 4);
  const lightbox = page.getByRole("dialog", { name: "Image viewer" });
  await expect(lightbox).toBeVisible();
  await page.getByRole("button", { name: "Close image viewer" }).click();
  await expect(lightbox).toBeHidden();
});

test("destroy restores content and removes the close control", async ({ page }) => {
  await page.evaluate(() => {
    window.lightbox.open();
    window.lightbox.destroy();
  });

  await expect(page.locator("#origin #image")).toBeVisible();
  await expect(page.locator(".jscm-lightbox-layer")).toHaveCount(0);
  await expect(page.locator(".jscm-lightbox-close")).toHaveCount(0);
});

test("rejects an invalid close label before moving content", async ({ page }) => {
  await page.evaluate(() => window.lightbox.destroy());
  await expect(page.evaluate(() => {
    JSContextMenu.createLightbox(
      document.querySelector("#image"),
      { label: "Image viewer", closeLabel: " " }
    );
  })).rejects.toThrow("Lightbox close label must be a non-empty string");
  await expect(page.locator("#image").locator("xpath=..")).toHaveAttribute(
    "id",
    "origin"
  );
  await expect(page.locator(".jscm-dialog-layer")).toHaveCount(0);
});

test("respects reduced-motion preferences", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => window.lightbox.open());

  await expect(page.getByRole("dialog", { name: "Image viewer" })).toHaveCSS(
    "animation-name",
    "none"
  );
});
