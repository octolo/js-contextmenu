import { expect, test } from "@playwright/test";

test("opens the Vue context menu and activates an item", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Vue" })).toBeVisible();
  await page.locator(".zone").click({ button: "right" });

  const menu = page.locator("ul.jscm-context-menu:not(.jscm-sub-menu)");
  await expect(menu).toBeVisible();
  await page.getByRole("menuitem", { name: "Copy" }).click();

  await expect(page.locator("pre")).toHaveText("Copied");
  await expect(menu).toBeHidden();
});

test("shows the core tooltip on focus and dismisses it on Escape", async ({ page }) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Show tooltip" });
  await button.focus();
  await expect(page.getByRole("tooltip")).toHaveText("A hint from the core API");
  await page.keyboard.press("Escape");
  await expect(page.locator('[role="tooltip"]')).toBeHidden();
  await expect(button).toBeFocused();
});
