import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setContent("<main id='root'></main>");
  await page.addScriptTag({
    path: resolve("packages/core/browser/js-contextmenu.js")
  });
});

test("discovers registry menus with one shared menu and emits selection details", async ({ page }) => {
  await page.evaluate(() => {
    const root = document.querySelector("#root");
    root.innerHTML = `
      <button id="first" data-jscm-menu="files"><span>First file</span></button>
      <button id="second" data-jscm-menu="files"><span>Second file</span></button>
    `;
    window.menuDefinition = {
      items: [{ label: "Select file" }],
      data: { source: "file-list" }
    };
    window.selections = [];
    root.addEventListener("jscm:menu-select", (event) => {
      window.selections.push({
        ...event.detail,
        keys: Object.keys(event.detail).sort(),
        isMenu: event.detail.menu === window.menuDefinition
      });
    });
    window.discovery = window.JSContextMenu.createContextMenuDiscovery(root, {
      menus: { files: window.menuDefinition }
    });
  });

  await page.locator("#first span").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Select file" }).click();
  await page.locator("#second span").click({ button: "right" });
  await expect(page.locator("ul.jscm-context-menu:not(.jscm-sub-menu):visible"))
    .toHaveCount(1);
  const secondTarget = await page.evaluate(() => {
    const selection = window.selections[0];
    return {
      isMenu: selection.isMenu,
      itemLabel: selection.item.label,
      data: selection.data,
      targetId: selection.target.id,
      keys: selection.keys
    };
  });
  expect(secondTarget).toEqual({
    isMenu: true,
    itemLabel: "Select file",
    data: { source: "file-list" },
    targetId: "first",
    keys: ["data", "item", "menu", "target"]
  });
  await page.evaluate(() => window.discovery.destroy());
});

test("resolves factories for independent menu instances", async ({ page }) => {
  await page.evaluate(() => {
    const root = document.querySelector("#root");
    root.innerHTML = `
      <button id="one" data-jscm-menu="dynamic" data-jscm-menu-mode="instance">One</button>
      <button id="two" data-jscm-menu="dynamic" data-jscm-menu-mode="instance">Two</button>
    `;
    window.factoryCalls = [];
    window.discovery = window.JSContextMenu.createContextMenuDiscovery(root, {
      closeOnMouseLeave: false,
      getMenu(target, key) {
        window.factoryCalls.push([target.id, key]);
        return { items: [{ label: `Action ${target.id}` }] };
      }
    });
  });

  await page.locator("#one").click({ button: "right" });
  await page.locator("#two").click({ button: "right" });
  await expect(page.locator("ul.jscm-context-menu:not(.jscm-sub-menu):visible"))
    .toHaveCount(1);
  expect(await page.locator("ul.jscm-context-menu:not(.jscm-sub-menu)").count())
    .toBe(2);
  await expect(page.getByRole("menuitem", { name: "Action two" })).toBeVisible();
  expect(await page.evaluate(() => window.factoryCalls)).toEqual([
    ["one", "dynamic"],
    ["two", "dynamic"]
  ]);
  await page.evaluate(() => window.discovery.destroy());
});

test("resolves JSON action identifiers and emits events for actionless items", async ({ page }) => {
  await page.evaluate(() => {
    const root = document.querySelector("#root");
    const target = document.createElement("button");
    target.id = "json-target";
    target.setAttribute("data-jscm-menu", JSON.stringify({
      items: [
        { label: "Save", action: "save" },
        { type: "checkbox", label: "Toggle", checked: false },
        { label: "Select" }
      ],
      data: { id: 7 }
    }));
    root.append(target);
    window.saveCalls = 0;
    window.selections = [];
    root.addEventListener("jscm:menu-select", (event) => {
      window.selections.push({
        menuData: event.detail.menu.data,
        itemLabel: event.detail.item.label,
        data: event.detail.data,
        targetId: event.detail.target.id,
        checked: event.detail.checked
      });
    });
    window.discovery = window.JSContextMenu.createContextMenuDiscovery(root, {
      actions: { save: () => { window.saveCalls += 1; } }
    });
  });

  await page.locator("#json-target").click({ button: "right" });
  await page.getByRole("menuitemcheckbox", { name: "Toggle" }).click();
  expect(await page.evaluate(() => window.selections[0].checked)).toBe(true);
  await page.getByRole("menuitem", { name: "Save" }).click();
  expect(await page.evaluate(() => window.saveCalls)).toBe(1);
  expect(await page.evaluate(() => window.selections)).toHaveLength(1);

  await page.locator("#json-target").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Select" }).click();
  const selection = await page.evaluate(() => window.selections[0]);
  expect(selection.menuData).toEqual({ id: 7 });
  expect(selection.itemLabel).toBe("Toggle");
  expect(selection.data).toEqual({ id: 7 });
  expect(selection.targetId).toBe("json-target");
  const lastSelection = await page.evaluate(() => window.selections.at(-1));
  expect(lastSelection.itemLabel).toBe("Select");
  await page.evaluate(() => window.discovery.destroy());
});

test("resolves callbacks for named icons in JSON menu definitions", async ({ page }) => {
  await page.evaluate(() => {
    const root = document.querySelector("#root");
    const target = document.createElement("button");
    target.id = "icons-target";
    target.setAttribute("data-jscm-menu", JSON.stringify([{
      label: "File",
      icons: [
        { icon: "★" },
        { name: "edit", label: "Edit", icon: "✎", action: "editFile" }
      ]
    }]));
    root.append(target);
    window.iconCalls = 0;
    window.discovery = JSContextMenu.createContextMenuDiscovery(root, {
      actions: { editFile: () => { window.iconCalls += 1; } }
    });
  });
  await page.locator("#icons-target").click({ button: "right" });
  await expect(page.locator('.jscm-item > .jscm-inline-icon[aria-hidden="true"]'))
    .toHaveText("★");
  await page.getByRole("menuitem", { name: "Edit" }).click();
  expect(await page.evaluate(() => window.iconCalls)).toBe(1);
  await page.evaluate(() => window.discovery.destroy());
});

test("reports invalid discovered menu keys", async ({ page }) => {
  await page.evaluate(() => {
    const root = document.querySelector("#root");
    root.innerHTML = '<button data-jscm-menu="missing">Missing</button>';
    window.menuErrors = [];
    root.addEventListener("jscm:menu-error", (event) => {
      window.menuErrors.push(event.detail.error.message);
    });
    window.discovery = window.JSContextMenu.createContextMenuDiscovery(root);
  });

  await page.locator("#root button").click({ button: "right" });
  expect(await page.evaluate(() => window.menuErrors)).toEqual([
    "Unknown menu config: missing"
  ]);
  await page.evaluate(() => window.discovery.destroy());
});
