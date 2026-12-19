import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.setContent('<button id="outside">Outside</button>');
  await page.addStyleTag({ path: resolve("packages/core/src/base.css") });
  await page.addScriptTag({
    path: resolve("packages/core/browser/js-contextmenu.js")
  });
});

test("rich timed notifications pause their progress and deadline together", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:01Z"));
  await page.evaluate(() => {
    window.toast = JSContextMenu.createToast({
      label: "Saved",
      detail: "Your document is ready.",
      icon: "✓"
    }, { duration: 1000, progress: true, level: "success" });
  });
  const toast = page.locator(".jscm-toast");
  const bar = toast.locator(".jscm-toast-progress");
  await expect(toast.locator(".jscm-detail")).toHaveText("Your document is ready.");
  await page.clock.runFor(400);
  await toast.dispatchEvent("pointerenter");
  const progress = await bar.evaluate((element) => {
    const animation = element.getAnimations()[0];
    return {
      time: animation.currentTime,
      state: animation.playState,
      fraction: new DOMMatrix(getComputedStyle(element).transform).m11
    };
  });
  expect(progress.time).toBe(400);
  expect(progress.state).toBe("paused");
  expect(progress.fraction).toBeCloseTo(0.6, 2);
  await page.clock.runFor(2000);
  await expect(toast).toBeVisible();
  await toast.locator(".jscm-toast-dismiss").focus();
  await toast.dispatchEvent("pointerleave");
  await page.clock.runFor(2000);
  await expect(toast).toBeVisible();
  await page.locator("#outside").focus();
  await page.clock.runFor(599);
  await expect(toast).toBeVisible();
  await page.clock.runFor(1);
  await expect(toast).toHaveCount(0);
  expect(await page.evaluate(() => window.toast.isOpen())).toBe(false);
});

test("the progress bar stays inside strongly rounded toast corners", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => {
    const toast = JSContextMenu.createToast("Progress", {
      radius: "48px", progress: true, duration: 60000, level: "success"
    });
    toast.element.dispatchEvent(new PointerEvent("pointerenter"));
    toast.element.querySelector(".jscm-toast-progress")
      .getAnimations()[0].currentTime = 0;
  });
  const toast = page.locator(".jscm-toast");
  await expect(toast).toHaveCSS("animation-name", "none");
  const box = await toast.boundingBox();
  const corner = { x: box.x + 5, y: box.y + box.height - 2, width: 1, height: 1 };
  const center = {
    x: box.x + box.width / 2, y: box.y + box.height - 2, width: 1, height: 1
  };
  const cornerBefore = await page.screenshot({ clip: corner, scale: "css" });
  const centerBefore = await page.screenshot({ clip: center, scale: "css" });
  await toast.locator(".jscm-toast-progress").evaluate((bar) => {
    bar.style.visibility = "hidden";
  });
  const cornerAfter = await page.screenshot({ clip: corner, scale: "css" });
  const centerAfter = await page.screenshot({ clip: center, scale: "css" });
  expect(centerAfter.equals(centerBefore)).toBe(false);
  expect(cornerAfter.equals(cornerBefore)).toBe(true);
});

test("progressColor styles the bar independently from the level accent", async ({ page }) => {
  await page.evaluate(() => {
    JSContextMenu.createToast("Custom bar", {
      duration: 60000,
      progress: true,
      level: "success",
      progressColor: "rgb(14, 165, 233)"
    });
  });
  const toast = page.locator(".jscm-toast");
  await expect(toast).toHaveAttribute("data-jscm-level", "success");
  await expect(toast).toHaveCSS("--jscm-toast-progress", "rgb(14, 165, 233)");
  await expect(toast.locator(".jscm-toast-progress")).toHaveCSS(
    "background-color", "rgb(14, 165, 233)"
  );
  const accent = await toast.evaluate((element) =>
    getComputedStyle(element).getPropertyValue("--jscm-toast-accent").trim()
  );
  expect(accent).toBe("#22c55e");
  await toast.locator(".jscm-toast-dismiss").click();
});

test("persistent rich errors omit progress and support dismissing row actions", async ({ page }) => {
  await page.evaluate(() => {
    JSContextMenu.createToast({
      label: "Upload failed",
      detail: "Try again.",
      inlineActions: [{
        name: "retry", label: "Retry upload", icon: "↻", closeOnActivate: true
      }]
    }, { duration: 0, progress: true, level: "error", role: "alert" });
  });
  await expect(page.getByRole("alert")).toContainText("Upload failed");
  await expect(page.locator(".jscm-toast-progress")).toHaveCount(0);
  await page.getByRole("button", { name: "Retry upload" }).click();
  await expect(page.locator(".jscm-toast-region")).toHaveCount(0);
  for (const [options, message] of [
    [{ level: "unknown" }, "Toast level must be"],
    [{ progress: "yes" }, "Toast progress must be a boolean"],
    [{ progressColor: "not-a-color" }, "Invalid CSS color for progressColor"]
  ]) {
    await expect(page.evaluate((settings) =>
      JSContextMenu.createToast("Invalid", settings), options
    )).rejects.toThrow(message);
  }
  await expect(page.locator(".jscm-toast-region")).toHaveCount(0);
});

test("announces plain text and offers an accessible dismiss button", async ({ page }) => {
  await page.evaluate(() => {
    window.toast = JSContextMenu.createToast("<img src=x>", { duration: 0 });
  });

  const toast = page.locator(".jscm-toast");
  await expect(toast).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("<img src=x>");
  await expect(page.getByRole("button", { name: "Dismiss notification" })).toBeVisible();
  await page.getByRole("button", { name: "Dismiss notification" }).click();
  await expect(toast).toHaveCount(0);
  expect(await page.evaluate(() => window.toast.isOpen())).toBe(false);
  await expect(page.locator(".jscm-toast-region")).toHaveCount(0);
});

test("reuses and removes regions as toasts are dismissed", async ({ page }) => {
  await page.evaluate(() => {
    window.firstToast = JSContextMenu.createToast("First", { duration: 0 });
    window.secondToast = JSContextMenu.createToast("Second", { duration: 0 });
    window.otherPositionToast = JSContextMenu.createToast("Third", {
      duration: 0,
      position: "top-left"
    });
  });

  await expect(page.locator(".jscm-toast-region")).toHaveCount(2);
  await page.evaluate(() => window.firstToast.close());
  await expect(page.locator(".jscm-toast-region-bottom-right .jscm-toast")).toHaveCount(1);
  await page.evaluate(() => {
    window.secondToast.destroy();
    window.otherPositionToast.close();
  });
  await expect(page.locator(".jscm-toast-region")).toHaveCount(0);
});

test("uses assertive announcements and keeps alerts persistent by default", async ({ page }) => {
  await page.clock.install();
  await page.evaluate(() => {
    window.toast = JSContextMenu.createToast("Action required", { role: "alert" });
  });

  const alert = page.getByRole("alert");
  await page.clock.fastForward(10_000);
  await expect(alert).toHaveAttribute("aria-live", "assertive");
  await expect(alert).toHaveAttribute("aria-atomic", "true");
  await expect(page.locator(".jscm-toast")).toBeVisible();
  await page.evaluate(() => window.toast.close());
  await expect(page.locator(".jscm-toast")).toHaveCount(0);
});

test("auto-dismisses status messages after the configured duration", async ({ page }) => {
  await page.evaluate(() => {
    window.toast = JSContextMenu.createToast("Saved", { duration: 40 });
  });

  await expect(page.locator(".jscm-toast")).toHaveCount(0);
  expect(await page.evaluate(() => window.toast.isOpen())).toBe(false);
});

test("pauses the timeout while hovered or focused", async ({ page }) => {
  await page.evaluate(() => {
    window.toast = JSContextMenu.createToast("Working", { duration: 500 });
  });
  const toast = page.locator(".jscm-toast");
  await toast.hover();
  await page.waitForTimeout(550);
  await expect(toast).toBeVisible();
  await page.mouse.move(400, 300);
  await expect(toast).toHaveCount(0);

  await page.evaluate(() => {
    window.toast = JSContextMenu.createToast("Still working", { duration: 500 });
  });
  const secondToast = page.locator(".jscm-toast");
  await secondToast.getByRole("button").focus();
  await page.waitForTimeout(550);
  await expect(secondToast).toBeVisible();
  await page.locator("#outside").focus();
  await expect(secondToast).toHaveCount(0);
});

test("rejects empty messages and invalid timing, role, position, or label", async ({ page }) => {
  await expect(page.evaluate(() => JSContextMenu.createToast(" "))).rejects.toThrow(
    "Toast message must be a non-empty string"
  );
  await expect(page.evaluate(() => JSContextMenu.createToast("Saved", {
    duration: -1
  }))).rejects.toThrow("Toast duration must be between 0 and 2147483647");
  await expect(page.evaluate(() => JSContextMenu.createToast("Saved", {
    role: "urgent"
  }))).rejects.toThrow("Toast role must be status or alert");
  await expect(page.evaluate(() => JSContextMenu.createToast("Saved", {
    position: "middle"
  }))).rejects.toThrow("Toast position must be a supported screen edge");
  await expect(page.evaluate(() => JSContextMenu.createToast("Saved", {
    closeLabel: " "
  }))).rejects.toThrow("Toast close label must be a non-empty string");
  await expect(page.locator(".jscm-toast-region")).toHaveCount(0);
});
