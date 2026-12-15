import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.setContent("");
  await page.addStyleTag({ path: resolve("packages/core/src/base.css") });
  await page.addScriptTag({
    path: resolve("packages/core/browser/js-contextmenu.js")
  });
});

test("rich content and timed progress preserve the native action focus order", async ({ page }) => {
  await page.evaluate(() => {
    window.snackbar = JSContextMenu.createSnackbar({
      label: "Report archived",
      detail: "You can undo this change.",
      inlineActions: [{ name: "details", label: "View details", icon: "ⓘ" }]
    }, {
      duration: 10000,
      progress: true,
      action: { label: "Undo", onAction: () => { window.undone = true; } }
    });
  });
  await expect(page.locator(".jscm-toast-progress")).toBeVisible();
  await expect(page.getByRole("status")).toContainText("You can undo this change.");
  await page.getByRole("button", { name: "View details" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Undo" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Dismiss notification" })).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).click();
  expect(await page.evaluate(() => window.undone)).toBe(true);
  await expect(page.locator(".jscm-toast")).toHaveCount(0);
});

test("uses a bottom-center status region and runs its action", async ({ page }) => {
  await page.evaluate(() => {
    window.snackbar = JSContextMenu.createSnackbar("Record archived", {
      duration: 0,
      action: {
        label: "Undo",
        onAction: () => {
          window.undone = true;
        }
      }
    });
  });

  const snackbar = page.locator(".jscm-toast");
  await expect(page.locator(".jscm-toast-region-bottom-center")).toHaveCount(1);
  await expect(page.getByRole("status")).toHaveText("Record archived");
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  expect(await page.evaluate(() => window.undone)).toBe(true);
  await expect(snackbar).toHaveCount(0);
  expect(await page.evaluate(() => window.snackbar.isOpen())).toBe(false);
});

test("supports a snackbar without an action and configurable positions", async ({ page }) => {
  await page.evaluate(() => {
    window.snackbar = JSContextMenu.createSnackbar("Saved", {
      position: "top-center",
      duration: 0
    });
  });

  await expect(page.locator(".jscm-toast-region-top-center")).toHaveCount(1);
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".jscm-snackbar-action")).toHaveCount(0);
  await page.evaluate(() => window.snackbar.close());
  await expect(page.locator(".jscm-toast-region")).toHaveCount(0);
});

test("leaves the snackbar open and surfaces an action error", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.evaluate(() => {
    window.snackbar = JSContextMenu.createSnackbar("Failed action", {
      duration: 0,
      action: {
        label: "Retry",
        onAction: () => {
          throw new Error("action failed");
        }
      }
    });
  });

  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.locator(".jscm-toast")).toBeVisible();
  expect(pageErrors).toContain("action failed");
});

test("rejects incomplete actions without creating a toast", async ({ page }) => {
  await expect(page.evaluate(() => JSContextMenu.createSnackbar("Saved", {
    action: {
      label: " ",
      onAction: () => {}
    }
  }))).rejects.toThrow("Snackbar action requires a label and callback");
  await expect(page.locator(".jscm-toast-region")).toHaveCount(0);
});
