import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.setContent(`
    <button id="trigger" type="button"
      aria-haspopup="listbox"
      aria-expanded="true"
      aria-controls="existing-panel jscm-dropdown-menu-1"
      style="position:fixed; left:200px; top:200px; width:120px; height:40px">
      <span>Actions</span>
    </button>
    <button id="outside">Outside</button>
  `);
  await page.addStyleTag({ path: resolve("packages/core/src/base.css") });
  await page.addScriptTag({
    path: resolve("packages/core/browser/js-contextmenu.js")
  });
  await page.evaluate(() => {
    window.openChanges = [];
    window.selectedItems = [];
    window.dropdown = JSContextMenu.createDropdownMenu(
      document.querySelector("#trigger"),
      [
        {
          label: "Save",
          action: () => window.selectedItems.push("save")
        },
        { label: "Delete", action: () => window.selectedItems.push("delete") }
      ],
      {
        offset: 8,
        onOpenChange: (open) => window.openChanges.push(open)
      }
    );
  });
});

test("opens an anchored menu and toggles it with the trigger", async ({ page }) => {
  const trigger = page.locator("#trigger");
  const menu = page.getByRole("menu");

  await trigger.locator("span").click();
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute("id", "jscm-dropdown-menu-2");
  await expect(trigger).toHaveAttribute("aria-haspopup", "menu");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(trigger).toHaveAttribute(
    "aria-controls",
    "existing-panel jscm-dropdown-menu-1 jscm-dropdown-menu-2"
  );
  await expect(page.getByRole("menuitem", { name: "Save" })).toBeFocused();

  const triggerBox = await trigger.boundingBox();
  const menuBox = await menu.boundingBox();
  expect(menuBox.x).toBeCloseTo(triggerBox.x, 0);
  expect(menuBox.y).toBeCloseTo(triggerBox.y + triggerBox.height + 8, 0);

  await trigger.locator("span").click();
  await expect(menu).toBeHidden();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");

  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
  await expect(page.evaluate(() => window.openChanges)).resolves.toEqual([
    true,
    false,
    true,
    false
  ]);
});

test("selecting an action closes the dropdown and updates open state", async ({ page }) => {
  await page.locator("#trigger").click();
  await page.getByRole("menuitem", { name: "Save" }).click();

  await expect(page.locator("#trigger")).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#trigger")).toBeFocused();
  await expect(page.evaluate(() => window.selectedItems)).resolves.toEqual(["save"]);
});

test("outside clicks close the dropdown", async ({ page }) => {
  await page.locator("#trigger").click();
  await page.locator("#outside").click();

  await expect(page.getByRole("menu")).toBeHidden();
  await expect(page.locator("#trigger")).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#outside")).toBeFocused();
});

test("destroy unbinds the trigger and restores its original ARIA attributes", async ({ page }) => {
  await page.evaluate(() => window.dropdown.destroy());

  const trigger = page.locator("#trigger");
  await expect(trigger).toHaveAttribute("aria-haspopup", "listbox");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(trigger).toHaveAttribute(
    "aria-controls",
    "existing-panel jscm-dropdown-menu-1"
  );
  await expect(page.locator(".jscm-context-menu")).toHaveCount(0);

  await trigger.click();
  await expect(page.locator(".jscm-context-menu")).toHaveCount(0);
});

test("rejects an invalid offset before creating a menu", async ({ page }) => {
  await page.evaluate(() => window.dropdown.destroy());
  await expect(page.evaluate(() => {
    JSContextMenu.createDropdownMenu(
      document.querySelector("#trigger"),
      [{ label: "Invalid" }],
      { offset: -1 }
    );
  })).rejects.toThrow("Dropdown menu offset");
  await expect(page.locator(".jscm-context-menu")).toHaveCount(0);
});
