import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setContent(`
    <button id="trigger" type="button" aria-controls="existing-panel">
      Delete record
    </button>
    <button id="outside">Outside</button>
  `);
  await page.addStyleTag({ path: resolve("packages/core/src/base.css") });
  await page.addScriptTag({
    path: resolve("packages/core/browser/js-contextmenu.js")
  });
  await page.evaluate(() => {
    window.confirmed = 0;
    window.openChanges = [];
    window.alertDialog = JSContextMenu.createAlertDialog(
      document.querySelector("#trigger"),
      {
        title: "Delete record?",
        description: "This action cannot be undone.",
        cancelLabel: "Keep record",
        confirmLabel: "Delete",
        onConfirm: () => {
          window.confirmed += 1;
        },
        onOpenChange: (open) => {
          window.openChanges.push(open);
        }
      }
    );
  });
});

test("rich supporting content preserves native confirmation semantics and ownership", async ({ page }) => {
  await page.evaluate(() => {
    window.alertDialog.destroy();
    window.support = JSContextMenu.createContentBlock([{
      label: "Report.pdf",
      detail: "The selected document",
      icon: "▣",
      inlineActions: [{ name: "inspect", label: "Inspect document", icon: "ⓘ" }]
    }]);
    document.body.append(window.support);
    window.alertDialog = JSContextMenu.createAlertDialog(
      document.querySelector("#trigger"),
      {
        title: "Delete record?",
        description: "This action cannot be undone.",
        content: window.support,
        cancelLabel: "Keep record",
        confirmLabel: "Delete",
        onConfirm: () => { window.confirmed += 1; }
      }
    );
  });

  await page.locator("#trigger").click();
  const alert = page.getByRole("alertdialog", { name: "Delete record?" });
  await expect(alert).toContainText("Report.pdf");
  await expect(alert.locator(".jscm-detail")).toHaveText("The selected document");
  await expect(alert.getByRole("button", { name: "Inspect document" })).toBeVisible();
  await expect(alert.getByRole("button", { name: "Keep record" })).toBeFocused();
  await alert.getByRole("button", { name: "Delete", exact: true }).click();
  expect(await page.evaluate(() => window.confirmed)).toBe(1);
  await page.evaluate(() => window.alertDialog.destroy());
  expect(await page.evaluate(() => window.support.parentElement === document.body)).toBe(true);
  await expect(page.locator(".jscm-dialog-layer")).toHaveCount(0);
});

test("a full composition owns the visible layout while native confirmation and safe focus remain intact", async ({ page }) => {
  await page.evaluate(() => {
    window.alertDialog.destroy();
    window.composition = JSContextMenu.createContentBlock([
      { label: "Custom title" },
      { type: "block", content: "Custom explanation" },
      { label: "", inlineActions: [
        { name: "confirm", label: "Confirm composed action", icon: "✓", showLabel: true },
        { name: "cancel", label: "Cancel composed action", icon: "×", showLabel: true }
      ] }
    ]);
    document.body.append(window.composition);
    window.alertDialog = JSContextMenu.createAlertDialog(
      document.querySelector("#trigger"), {
        title: "Accessible title", description: "Accessible explanation",
        cancelLabel: "Unused default cancel", confirmLabel: "Unused default confirm",
        layout: window.composition,
        onConfirm: () => { window.confirmed += 1; }
      }
    );
  });
  await page.locator("#trigger").click();
  const alert = page.getByRole("alertdialog", { name: "Accessible title" });
  await expect(alert).toHaveAccessibleDescription("Accessible explanation");
  await expect(alert.getByText("Custom title", { exact: true })).toBeVisible();
  await expect(alert.locator(".jscm-alert-dialog-title")).toHaveCount(0);
  await expect(alert.getByRole("button")).toHaveCount(2);
  await expect(alert.getByText("Confirm composed action", { exact: true })).toBeVisible();
  await expect(alert.getByRole("button", { name: "Cancel composed action" })).toBeFocused();
  await alert.getByRole("button", { name: "Confirm composed action" }).click();
  expect(await page.evaluate(() => window.confirmed)).toBe(1);
  await page.evaluate(() => window.alertDialog.destroy());
  expect(await page.evaluate(() => window.composition.parentElement === document.body)).toBe(true);
  await expect(page.locator('[data-jscm-action="cancel"]')).not.toHaveAttribute("autofocus");
  await page.evaluate(() => window.composition.destroy());
});

test("confirms or cancels with accessible labels and trigger state", async ({ page }) => {
  const trigger = page.locator("#trigger");
  await expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toHaveAttribute("aria-controls", /existing-panel jscm-dialog-/);

  await trigger.click();
  const alert = page.getByRole("alertdialog", { name: "Delete record?" });
  await expect(alert).toBeVisible();
  await expect(alert).toHaveAttribute("aria-describedby", /jscm-alert-description-/);
  await expect(page.getByText("This action cannot be undone.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Delete record?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Keep record" })).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");

  await page.getByRole("button", { name: "Keep record" }).click();
  await expect(alert).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.locator("#trigger")).toHaveAttribute("aria-expanded", "false");
  await expect(page.evaluate(() => window.confirmed)).resolves.toBe(0);

  await trigger.click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(alert).toBeHidden();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(page.evaluate(() => window.confirmed)).resolves.toBe(1);
});

test("Escape closes the alert and reports open-state changes", async ({ page }) => {
  await page.locator("#trigger").click();
  await page.keyboard.press("Escape");

  await expect(page.getByRole("alertdialog")).toBeHidden();
  await expect(page.locator("#trigger")).toHaveAttribute("aria-expanded", "false");
  await expect(page.evaluate(() => window.openChanges)).resolves.toEqual([
    true,
    false
  ]);
});

test("destroy restores trigger attributes and removes the alert", async ({ page }) => {
  await page.evaluate(() => {
    window.alertDialog.open();
    window.alertDialog.destroy();
    window.alertDialog.destroy();
  });

  await expect(page.locator("#trigger")).not.toHaveAttribute("aria-haspopup");
  await expect(page.locator("#trigger")).not.toHaveAttribute("aria-expanded");
  await expect(page.locator("#trigger")).toHaveAttribute(
    "aria-controls",
    "existing-panel"
  );
  await expect(page.locator(".jscm-dialog-layer")).toHaveCount(0);
});

test("rejects incomplete options before modifying the trigger", async ({ page }) => {
  await page.evaluate(() => window.alertDialog.destroy());
  await expect(page.evaluate(() => {
    JSContextMenu.createAlertDialog(
      document.querySelector("#trigger"),
      {
        title: " ",
        description: "Explanation",
        cancelLabel: "Cancel",
        confirmLabel: "Confirm",
        onConfirm: () => {}
      }
    );
  })).rejects.toThrow("Alert dialog title must be a non-empty string");

  await expect(page.locator("#trigger")).not.toHaveAttribute("aria-haspopup");
  await expect(page.locator(".jscm-dialog-layer")).toHaveCount(0);
});
