import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.setContent(`
    <div id="bounds" style="
      position: fixed; left: 200px; top: 200px;
      width: 300px; height: 200px; box-sizing: border-box;
    ">
      <section id="keyboard-panel" style="
        position: fixed; left: 250px; top: 250px;
        width: 100px; height: 80px;
      ">
        <button id="keyboard-handle" type="button">Move panel</button>
      </section>
    </div>
    <section id="pointer-panel" style="
      position: fixed; left: 50px; top: 50px;
      width: 120px; height: 80px;
    ">
      <button id="pointer-handle" type="button">Move panel</button>
    </section>
  `);
  await page.addScriptTag({
    path: resolve(process.cwd(), "packages/core/browser/js-contextmenu.js")
  });
});

test("moves by keyboard within element bounds and restores attributes", async ({ page }) => {
  await page.evaluate(() => {
    window.moveInteraction = JSContextMenu.createMoveInteraction(
      document.querySelector("#keyboard-panel"),
      {
        handle: document.querySelector("#keyboard-handle"),
        bounds: document.querySelector("#bounds"),
        step: 50
      }
    );
  });
  const handle = page.locator("#keyboard-handle");
  await expect(handle).toHaveAttribute(
    "aria-keyshortcuts",
    "ArrowUp ArrowDown ArrowLeft ArrowRight"
  );
  await expect(handle).toHaveAttribute("aria-description", /Hold Shift/);
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");

  const moved = await page.locator("#keyboard-panel").boundingBox();
  expect(moved.x).toBe(400);
  expect(moved.y).toBe(320);

  await page.evaluate(() => window.moveInteraction.destroy());
  await expect(handle).not.toHaveAttribute("aria-keyshortcuts");
  await expect(handle).not.toHaveAttribute("aria-description");
  await page.keyboard.press("ArrowLeft");
  const unchanged = await page.locator("#keyboard-panel").boundingBox();
  expect(unchanged.x).toBe(250);
  expect(unchanged.y).toBe(250);
});

test("drags by pointer and clamps to the viewport", async ({ page }) => {
  await page.evaluate(() => {
    window.moveInteraction = JSContextMenu.createMoveInteraction(
      document.querySelector("#pointer-panel"),
      { handle: document.querySelector("#pointer-handle") }
    );
  });
  await page.mouse.move(60, 60);
  await page.mouse.down();
  await page.mouse.move(780, 580);
  await page.mouse.up();

  const moved = await page.locator("#pointer-panel").boundingBox();
  expect(moved.x).toBe(680);
  expect(moved.y).toBe(520);
  await page.evaluate(() => window.moveInteraction.destroy());
});
