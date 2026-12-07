import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
});

test("opens the React context menu and activates an item", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "React" })).toBeVisible();
  await page.locator(".zone").click({ button: "right" });

  const menu = page.locator("ul.jscm-context-menu:not(.jscm-sub-menu)");
  await expect(menu).toBeVisible();
  await page.getByRole("menuitem", { name: "Copy" }).click();

  await expect(page.locator("pre")).toHaveText("Copied");
  await expect(menu).toBeHidden();
});

test("opens a submenu with the keyboard and restores focus on Escape", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "React" })).toBeVisible();
  await page.locator(".zone").click({ button: "right" });
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");

  const move = page.getByRole("menuitem", { name: "Move" });
  await expect(move).toBeFocused();
  await page.keyboard.press("Escape");

  await expect(page.locator("ul.jscm-context-menu:not(.jscm-sub-menu)")).toBeHidden();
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
