import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";

const preset = pathToFileURL(resolve("packages/builder/presets/dropdown.html")).href;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.goto(preset);
  await page.evaluate(() => {
    const description = document.createElement("span");
    description.id = "existing-description";
    description.textContent = "Existing description";
    document.body.append(description);
    const target = document.createElement("button");
    target.id = "tooltip-target";
    target.textContent = "Target";
    target.setAttribute("aria-describedby", description.id);
    target.style.cssText = "position:fixed; left:200px; top:200px; width:100px; height:40px";
    document.body.append(target);
  });
});

test("hover delay is cancelled on exit and the tooltip is non-interactive", async ({ page }) => {
  const now = new Date("2025-01-01T00:00:00Z");
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now);
  await page.evaluate(() => {
    window.tooltip = window.JSContextMenu.createTooltip(
      document.querySelector("#tooltip-target"), "<b>Save</b>", { delay: 500 }
    );
  });
  const target = page.locator("#tooltip-target");
  const tooltip = page.locator('[role="tooltip"]');
  await target.dispatchEvent("pointerenter", { pointerType: "mouse" });
  await page.clock.fastForward(499);
  await expect(tooltip).toBeHidden();
  await target.dispatchEvent("pointerleave", { pointerType: "mouse" });
  await page.clock.fastForward(1000);
  await expect(tooltip).toBeHidden();
  await target.dispatchEvent("pointerenter", { pointerType: "mouse" });
  await page.clock.fastForward(500);
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveText("<b>Save</b>");
  await expect(tooltip.locator("b")).toHaveCount(0);
  await expect(tooltip).toHaveCSS("pointer-events", "none");
  await expect(tooltip).toHaveCSS("font-size", "12px");
  await target.dispatchEvent("pointerleave", { pointerType: "mouse" });
  await expect(tooltip).toBeHidden();
});

test("the tooltip follows real pointer entry and exit", async ({ page }) => {
  await page.evaluate(() => {
    window.JSContextMenu.createTooltip(document.querySelector("#tooltip-target"), "Pointer hint", { delay: 0 });
  });
  const tooltip = page.locator('[role="tooltip"]');
  await page.locator("#tooltip-target").hover();
  await expect(tooltip).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(tooltip).toBeHidden();
});

test("a target that is already focused shows its tooltip", async ({ page }) => {
  const target = page.locator("#tooltip-target");
  await target.focus();
  await page.evaluate(() => {
    window.JSContextMenu.createTooltip(document.querySelector("#tooltip-target"), "Already focused", { delay: 0 });
  });
  await expect(page.locator('[role="tooltip"]')).toBeVisible();
  await target.blur();
  await expect(page.locator('[role="tooltip"]')).toBeHidden();
});

test("tooltip appearance accepts menu styles and can be updated while open", async ({ page }) => {
  await page.evaluate(() => {
    window.tooltip = window.JSContextMenu.createTooltip(
      document.querySelector("#tooltip-target"), "Styled tooltip", {
        delay: 0,
        radius: "12px",
        itemStyle: {
          background: "#234567", borderColor: "#88aacc", color: "#fefefe",
          bold: true, italic: true, underline: true
        }
      }
    );
  });
  const target = page.locator("#tooltip-target");
  const tooltip = page.locator('[role="tooltip"]');
  await target.focus();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveCSS("background-color", "rgb(35, 69, 103)");
  await expect(tooltip).toHaveCSS("border-color", "rgb(136, 170, 204)");
  await expect(tooltip).toHaveCSS("border-radius", "12px");
  const content = tooltip.locator(".jscm-tooltip-content");
  await expect(content).toHaveCSS("color", "rgb(254, 254, 254)");
  await expect(content).toHaveCSS("font-weight", "700");
  await expect(content).toHaveCSS("font-style", "italic");
  await expect(content).toHaveCSS("text-decoration-line", "underline");
  const arrow = await tooltip.evaluate((element) => {
    const style = getComputedStyle(element, "::after");
    return { background: style.backgroundColor, border: style.borderBottomColor };
  });
  expect(arrow).toEqual({ background: "rgb(35, 69, 103)", border: "rgb(136, 170, 204)" });
  await page.evaluate(() => {
    window.tooltip.setTheme("glass");
    window.tooltip.setSize("large");
    window.tooltip.setColorScheme("dark");
    window.tooltip.setRadius();
  });
  await expect(tooltip).toHaveAttribute("data-jscm-theme", "glass");
  await expect(tooltip).toHaveAttribute("data-jscm-color-scheme", "dark");
  await expect(tooltip).toHaveCSS("font-size", "15px");
  await expect(tooltip).toHaveCSS("border-radius", "16px");
  const targetBox = await target.boundingBox();
  const box = await tooltip.boundingBox();
  expect(box.x + box.width / 2).toBeCloseTo(targetBox.x + targetBox.width / 2, 0);
  expect(box.y + box.height).toBeCloseTo(targetBox.y - 8, 0);
});

test("invalid tooltip appearance is rejected without modifying the target", async ({ page }) => {
  for (const options of [{ radius: "invalid" }, { itemStyle: { background: "not-a-color" } }]) {
    await expect(page.evaluate((appearance) => {
      window.JSContextMenu.createTooltip(document.querySelector("#tooltip-target"), "Invalid", appearance);
    }, options)).rejects.toThrow("Invalid CSS");
  }
  await expect(page.locator('[role="tooltip"]')).toHaveCount(0);
  await expect(page.locator("#tooltip-target")).toHaveAttribute("aria-describedby", "existing-description");
  await page.evaluate(() => {
    window.tooltip = window.JSContextMenu.createTooltip(document.querySelector("#tooltip-target"), "Valid", { radius: "8px" });
  });
  await expect(page.evaluate(() => window.tooltip.setRadius("invalid"))).rejects.toThrow("Invalid CSS border radius");
  await expect(page.locator('[role="tooltip"]')).toHaveCSS("border-radius", "8px");
});

test("focus, Escape and destruction preserve unrelated descriptions", async ({ page }) => {
  await page.clock.install();
  await page.evaluate(() => {
    window.tooltip = window.JSContextMenu.createTooltip(
      document.querySelector("#tooltip-target"), "Keyboard hint", { delay: 100 }
    );
  });
  const target = page.locator("#tooltip-target");
  const tooltip = page.locator('[role="tooltip"]');
  const id = await tooltip.getAttribute("id");
  await expect(target).toHaveAttribute("aria-describedby", `existing-description ${id}`);
  await expect(target).toHaveAccessibleDescription("Existing description Keyboard hint");
  await target.focus();
  await page.clock.fastForward(100);
  await expect(tooltip).toBeVisible();
  await expect(target).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(tooltip).toBeHidden();
  await expect(target).toBeFocused();
  await target.blur();
  await target.focus();
  await page.evaluate(() => {
    document.querySelector("#tooltip-target").setAttribute(
      "aria-describedby", `existing-description ${window.tooltip.element.id} added-later`
    );
    window.tooltip.destroy();
    window.tooltip.destroy();
  });
  await page.clock.fastForward(100);
  await expect(tooltip).toHaveCount(0);
  await expect(target).toHaveAttribute("aria-describedby", "existing-description added-later");
  await target.blur();
  await target.focus();
  await page.clock.fastForward(100);
  await expect(tooltip).toHaveCount(0);
});

test("the tooltip prefers above and repositions below near viewport edges", async ({ page }) => {
  await page.evaluate(() => {
    window.tooltip = window.JSContextMenu.createTooltip(
      document.querySelector("#tooltip-target"), "A glass tooltip", {
        delay: 0, offset: 8, theme: "glass", colorScheme: "dark"
      }
    );
  });
  const target = page.locator("#tooltip-target");
  const tooltip = page.locator('[role="tooltip"]');
  await target.focus();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveAttribute("data-jscm-theme", "glass");
  await expect(tooltip).toHaveAttribute("data-jscm-color-scheme", "dark");
  let targetBox = await target.boundingBox();
  let tooltipBox = await tooltip.boundingBox();
  expect(tooltipBox.y + tooltipBox.height).toBeCloseTo(targetBox.y - 8, 0);
  await page.evaluate(() => {
    document.querySelector("#tooltip-target").style.cssText =
      "position:fixed; right:5px; top:5px; width:80px; height:40px";
    window.dispatchEvent(new Event("resize"));
  });
  targetBox = await target.boundingBox();
  tooltipBox = await tooltip.boundingBox();
  expect(tooltipBox.y).toBeCloseTo(targetBox.y + targetBox.height + 8, 0);
  expect(tooltipBox.x).toBeGreaterThanOrEqual(0);
  expect(tooltipBox.x + tooltipBox.width).toBeLessThanOrEqual(800);
  await page.evaluate(() => {
    document.querySelector("#tooltip-target").style.top = "-80px";
    window.dispatchEvent(new Event("resize"));
  });
  tooltipBox = await tooltip.boundingBox();
  expect(tooltipBox.y).toBeGreaterThanOrEqual(0);
  await target.blur();
  await expect(tooltip).toBeHidden();
});

for (const position of ["top", "bottom"]) {
  test(`a multiline ${position} tooltip stays centered and fits at both viewport edges`, async ({ page }) => {
    await page.evaluate((preferred) => {
      const target = document.querySelector("#tooltip-target");
      target.style.cssText = "position:fixed; left:350px; top:250px; width:100px; height:40px";
      window.tooltip = window.JSContextMenu.createTooltip(target,
        "A longer tooltip wraps across multiple lines, remains centered on its target, and keeps its arrow pointing toward that target near viewport edges.",
        { delay: 0, position: preferred }
      );
    }, position);
    const target = page.locator("#tooltip-target");
    const tooltip = page.locator('[role="tooltip"]');
    await target.focus();
    await expect(tooltip).toBeVisible();
    let targetBox = await target.boundingBox();
    let box = await tooltip.boundingBox();
    expect(box.width).toBeLessThanOrEqual(320);
    expect(box.x + box.width / 2).toBeCloseTo(targetBox.x + targetBox.width / 2, 0);
    const content = tooltip.locator(".jscm-tooltip-content");
    const metrics = await content.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return {
        lines: range.getClientRects().length,
        clientHeight: element.clientHeight,
        scrollHeight: element.scrollHeight
      };
    });
    expect(metrics.lines).toBeGreaterThan(1);
    expect(metrics.scrollHeight).toBe(metrics.clientHeight);

    for (const edge of ["left:0", "right:0"]) {
      await page.evaluate((side) => {
        document.querySelector("#tooltip-target").style.cssText =
          `position:fixed; ${side}; top:250px; width:100px; height:40px`;
        window.dispatchEvent(new Event("resize"));
      }, edge);
      targetBox = await target.boundingBox();
      box = await tooltip.boundingBox();
      if (edge === "left:0") expect(box.x).toBeCloseTo(0, 0);
      else expect(box.x + box.width).toBeCloseTo(800, 0);
      const arrowOffset = await tooltip.evaluate((element) =>
        Number.parseFloat(element.style.getPropertyValue("--jscm-tooltip-arrow-offset"))
      );
      expect(box.x + arrowOffset).toBeCloseTo(targetBox.x + targetBox.width / 2, 0);
    }

    await page.evaluate(() => {
      window.tooltip.element.style.setProperty("--jscm-width", "12rem");
      window.dispatchEvent(new Event("resize"));
    });
    box = await tooltip.boundingBox();
    expect(box.width).toBeLessThanOrEqual(192);
  });
}

for (const [position, opposite, edge] of [
  ["top", "bottom", "left:350px; top:2px"],
  ["bottom", "top", "left:350px; bottom:2px"],
  ["left", "right", "left:2px; top:250px"],
  ["right", "left", "right:2px; top:250px"]
]) {
  test(`the ${position} tooltip points toward its target and flips at the edge`, async ({ page }) => {
    await page.evaluate((preferred) => {
      const target = document.querySelector("#tooltip-target");
      target.style.cssText = "position:fixed; left:350px; top:250px; width:100px; height:40px";
      window.JSContextMenu.createTooltip(target, "Positioned tooltip", {
        delay: 0, offset: 8, position: preferred
      });
    }, position);
    const target = page.locator("#tooltip-target");
    const tooltip = page.locator('[role="tooltip"]');
    await target.focus();
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveAttribute("data-jscm-position", position);

    async function checkPlacement(actual) {
      const targetBox = await target.boundingBox();
      const box = await tooltip.boundingBox();
      if (actual === "top") expect(box.y + box.height).toBeCloseTo(targetBox.y - 8, 0);
      if (actual === "bottom") expect(box.y).toBeCloseTo(targetBox.y + targetBox.height + 8, 0);
      if (actual === "left") expect(box.x + box.width).toBeCloseTo(targetBox.x - 8, 0);
      if (actual === "right") expect(box.x).toBeCloseTo(targetBox.x + targetBox.width + 8, 0);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(800);
      expect(box.y + box.height).toBeLessThanOrEqual(600);
      const arrow = await tooltip.evaluate((element) => {
        const style = getComputedStyle(element, "::after");
        return {
          content: style.content,
          width: style.width,
          borders: [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth],
          offset: Number.parseFloat(element.style.getPropertyValue("--jscm-tooltip-arrow-offset")),
          overflow: getComputedStyle(element).overflow
        };
      });
      expect(arrow.content).toBe('""');
      expect(arrow.width).toBe("8px");
      expect(arrow.overflow).toBe("visible");
      expect(arrow.borders).toEqual({
        top: ["0px", "1px", "1px", "0px"],
        bottom: ["1px", "0px", "0px", "1px"],
        left: ["1px", "1px", "0px", "0px"],
        right: ["0px", "0px", "1px", "1px"]
      }[actual]);
      const arrowCenter = (actual === "top" || actual === "bottom" ? box.x : box.y) + arrow.offset;
      const targetStart = actual === "top" || actual === "bottom" ? targetBox.x : targetBox.y;
      const targetSize = actual === "top" || actual === "bottom" ? targetBox.width : targetBox.height;
      expect(arrowCenter).toBeGreaterThanOrEqual(targetStart);
      expect(arrowCenter).toBeLessThanOrEqual(targetStart + targetSize);
    }

    await checkPlacement(position);
    await page.evaluate((style) => {
      document.querySelector("#tooltip-target").style.cssText =
        `position:fixed; ${style}; width:100px; height:40px`;
      window.dispatchEvent(new Event("resize"));
    }, edge);
    await expect(tooltip).toHaveAttribute("data-jscm-position", opposite);
    await checkPlacement(opposite);
  });
}

test("long tooltip content remains bounded while the arrow stays visible", async ({ page }) => {
  await page.evaluate(() => {
    const target = document.querySelector("#tooltip-target");
    target.style.cssText = "position:fixed; left:350px; top:250px; width:100px; height:40px";
    window.JSContextMenu.createTooltip(target, "Long text ".repeat(1200), { delay: 0, position: "left" });
  });
  await page.locator("#tooltip-target").focus();
  const tooltip = page.locator('[role="tooltip"]');
  await expect(tooltip).toBeVisible();
  const box = await tooltip.boundingBox();
  expect(box.width).toBeLessThanOrEqual(800);
  expect(box.height).toBeLessThanOrEqual(600);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  const content = tooltip.locator(".jscm-tooltip-content");
  expect(await content.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await expect(tooltip).toHaveCSS("overflow", "visible");
});

test("invalid positions are rejected", async ({ page }) => {
  await expect(page.evaluate(() => {
    window.JSContextMenu.createTooltip(document.querySelector("#tooltip-target"), "Invalid", { position: "center" });
  })).rejects.toThrow("Invalid tooltip position");
  await expect(page.locator('[role="tooltip"]')).toHaveCount(0);
});
