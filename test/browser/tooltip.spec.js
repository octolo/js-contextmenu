import { expect, test } from "@playwright/test";

const preset = "/packages/builder/presets/dev.html#dropdown";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(preset);
  await expect(page.locator("html")).toHaveAttribute("data-demo-ready", "true");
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
          background: "#234567", backgroundOpacity: 1, backgroundBlur: "0px",
          borderColor: "#88aacc", color: "#fefefe",
          bold: true, italic: true, underline: true
        }
      }
    );
  });
  const target = page.locator("#tooltip-target");
  const tooltip = page.locator('[role="tooltip"]');
  await target.focus();
  await expect(tooltip).toBeVisible();
  const surfaces = await tooltip.evaluate((element) => {
    const sample = (color) => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data];
    };
    const style = getComputedStyle(element);
    const arrow = getComputedStyle(element, "::after");
    return {
      background: sample(style.backgroundColor),
      border: sample(style.borderColor),
      opacity: element.style.getPropertyValue("--jscm-custom-bg-opacity"),
      blur: element.style.getPropertyValue("--jscm-custom-bg-blur"),
      arrowBackground: sample(arrow.backgroundColor),
      arrowBorder: sample(arrow.borderBottomColor)
    };
  });
  expect(surfaces.background.slice(0, 3)).toEqual([35, 69, 103]);
  expect(surfaces.border.slice(0, 3)).toEqual([136, 170, 204]);
  expect(surfaces.opacity).toBe("1");
  expect(surfaces.blur).toBe("0px");
  expect(surfaces.arrowBackground.slice(0, 3)).toEqual([35, 69, 103]);
  expect(surfaces.arrowBorder.slice(0, 3)).toEqual([136, 170, 204]);
  await expect(tooltip).toHaveCSS("border-radius", "12px");
  const content = tooltip.locator(".jscm-tooltip-content");
  await expect(content).toHaveCSS("color", "rgb(254, 254, 254)");
  await expect(content).toHaveCSS("font-weight", "700");
  await expect(content).toHaveCSS("font-style", "italic");
  await expect(content).toHaveCSS("text-decoration-line", "underline");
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
    window.JSContextMenu.createTooltip(target, "Long text ".repeat(1200), {
      delay: 0, position: "left", wrapLabels: true
    });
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

test("tooltip discovery delegates over dynamic targets and reuses one tooltip", async ({ page }) => {
  await page.evaluate(() => {
    const root = document.createElement("div");
    root.id = "tooltip-table";
    for (let index = 0; index < 500; index += 1) {
      const target = document.createElement("button");
      target.dataset.jscmTooltip = `Cell ${index}`;
      target.id = `tooltip-cell-${index}`;
      root.appendChild(target);
    }
    document.body.appendChild(root);
    window.discovery = window.JSContextMenu.createTooltipDiscovery(root, { delay: 0 });
  });
  const tooltip = page.getByRole("tooltip");
  await page.locator("#tooltip-cell-10").hover();
  await expect(tooltip).toHaveText("Cell 10");
  await page.locator("#tooltip-cell-11").hover();
  await expect(tooltip).toHaveText("Cell 11");
  await expect(page.locator('[role="tooltip"]')).toHaveCount(1);

  await page.evaluate(() => {
    const target = document.createElement("button");
    target.id = "tooltip-cell-late";
    target.dataset.jscmTooltip = "Added later";
    document.querySelector("#tooltip-table").appendChild(target);
  });
  await page.locator("#tooltip-cell-late").hover();
  await expect(tooltip).toHaveText("Added later");
  await page.evaluate(() => window.discovery.destroy());
  await expect(tooltip).toHaveCount(0);
});

test("discovery tries ordered corner placements", async ({ page }) => {
  await page.evaluate(() => {
    const target = document.querySelector("#tooltip-target");
    target.dataset.jscmTooltip = "Positioned automatically";
    target.dataset.jscmTooltipPosition = "top,bottom-left";
    target.style.cssText = "position:fixed; z-index:21; left:200px; top:5px; width:100px; height:40px";
    window.discovery = window.JSContextMenu.createTooltipDiscovery(document.body, { delay: 0 });
  });
  await page.locator("#tooltip-target").hover();
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toHaveAttribute("data-jscm-position", "bottom-left");
  const targetBox = await page.locator("#tooltip-target").boundingBox();
  const tooltipBox = await tooltip.boundingBox();
  expect(tooltipBox.x).toBeCloseTo(targetBox.x, 0);
  expect(tooltipBox.y).toBeGreaterThan(targetBox.y + targetBox.height);
  await page.mouse.move(0, 0);
  await page.locator("#tooltip-target").evaluate((target) => {
    target.dataset.jscmTooltipPosition = "top";
  });
  await page.locator("#tooltip-target").hover();
  await expect(tooltip).toHaveAttribute("data-jscm-position", "bottom");
});

test("shared tooltip actions work without creating per-target instances", async ({ page }) => {
  await page.evaluate(() => {
    const root = document.createElement("div");
    const target = document.createElement("button");
    target.id = "shared-action-target";
    target.dataset.jscmTooltip = "Shared hint";
    root.id = "shared-action-root";
    root.appendChild(target);
    document.body.appendChild(root);
    root.addEventListener("jscm:tooltip-action", (event) => {
      root.dataset.action = event.detail.name;
    });
    window.discovery = window.JSContextMenu.createTooltipDiscovery(root, {
      delay: 0,
      getActions: () => [{ name: "open", label: "Open", icon: "↗", position: "left" }]
    });
  });
  await page.locator("#shared-action-target").hover();
  const dialog = page.getByRole("dialog", { name: "Shared hint" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Open" }).click();
  await expect(page.locator("#shared-action-root")).toHaveAttribute("data-action", "open");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.evaluate(() => window.discovery.destroy());
});

test("instance tooltips stay open and emit named icon actions", async ({ page }) => {
  await page.evaluate(() => {
    const target = document.querySelector("#tooltip-target");
    target.dataset.jscmTooltip = "Persistent details";
    target.dataset.jscmTooltipMode = "instance";
    document.body.addEventListener("jscm:tooltip-action", (event) => {
      document.body.dataset.action = event.detail.name;
      document.body.dataset.actionTarget = event.detail.target.id;
    });
    window.discovery = window.JSContextMenu.createTooltipDiscovery(document.body, {
      delay: 0,
      getActions: () => [
        {
          name: "previous", label: "Previous", icon: "‹", position: "left",
          closeOnActivate: true
        },
        { name: "edit", label: "Edit", icon: { class: "example-icon", text: "edit" }, position: "right" }
      ]
    });
  });
  await page.locator("#tooltip-target").hover();
  const dialog = page.getByRole("dialog", { name: "Persistent details" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".jscm-content-row > button").first()).toHaveAttribute("aria-label", "Previous");
  await expect(dialog.locator('button[data-jscm-tooltip-action="edit"]')).toHaveAttribute("aria-label", "Edit");
  const alignment = await dialog.evaluate((element) => {
    const left = element.querySelector('[data-jscm-action="previous"]')
      .getBoundingClientRect();
    const content = element.querySelector(".jscm-tooltip-content > .jscm-label")
      .getBoundingClientRect();
    const right = element.querySelector('[data-jscm-action="edit"]')
      .getBoundingClientRect();
    return {
      centers: [left, content, right].map((box) => box.y + box.height / 2),
      ordered: left.right <= content.left && content.right <= right.left
    };
  });
  expect(alignment.ordered).toBe(true);
  expect(Math.max(...alignment.centers) - Math.min(...alignment.centers))
    .toBeLessThan(1);
  await page.mouse.move(0, 0);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Edit" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-action", "edit");
  await expect(page.locator("body")).toHaveAttribute("data-action-target", "tooltip-target");
  await dialog.getByRole("button", { name: "Previous" }).click();
  await expect(dialog).toHaveCount(0);
  await page.locator("#tooltip-target").hover();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Close tooltip" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("#tooltip-target")).not.toHaveAttribute("aria-controls", /jscm-tooltip/);
  await page.evaluate(() => window.discovery.destroy());
});

test("discovered structured rows keep callbacks and clean up when retargeted", async ({ page }) => {
  await page.evaluate(() => {
    const root = document.createElement("div");
    root.id = "row-tooltip-root";
    root.innerHTML = `
      <button id="row-first" data-jscm-tooltip="First">First</button>
      <button id="row-second" data-jscm-tooltip="Second">Second</button>
    `;
    document.body.append(root);
    window.rowEvents = [];
    root.addEventListener("jscm:tooltip-action", event =>
      window.rowEvents.push(`event:${event.detail.target.id}:${event.detail.name}`)
    );
    window.discovery = JSContextMenu.createTooltipDiscovery(root, {
      delay: 0,
      getContent: target => ({
        label: target.textContent,
        content: host => {
          host.textContent = "Extra";
          return () => window.rowEvents.push(`cleanup:${target.id}`);
        },
        inlineActions: [{
          name: "edit", label: "Edit", icon: "✎",
          action: () => window.rowEvents.push(`callback:${target.id}`)
        }]
      }),
      getActions: () => [{ name: "open", label: "Open", icon: "↗" }]
    });
  });
  await page.locator("#row-first").hover();
  await page.getByRole("dialog", { name: "First" })
    .getByRole("button", { name: "Edit" }).click();
  await page.locator("#row-second").hover();
  const second = page.getByRole("dialog", { name: "Second" });
  await expect(second.getByText("Extra")).toBeVisible();
  await second.getByRole("button", { name: "Open" }).click();
  expect(await page.evaluate(() => window.rowEvents)).toEqual([
    "callback:row-first", "event:row-first:edit",
    "cleanup:row-first", "event:row-second:open"
  ]);
  await page.evaluate(() => window.discovery.destroy());
  expect(await page.evaluate(() => window.rowEvents.at(-1)))
    .toBe("cleanup:row-second");
});

test("menus and both tooltip modes truncate or wrap titles and subtitles", async ({ page }) => {
  const text = {
    label: "A very long title with enough words to overflow a narrow component",
    detail: "A very long subtitle with enough words to overflow a narrow component",
    inlineActions: [{ name: "edit", label: "Edit", icon: "✎" }]
  };
  await page.addStyleTag({ content: `
    .jscm-tooltip, .truncate-test-menu { --jscm-width: 180px; }
  ` });
  for (const kind of ["menu", "direct", "discovery"]) {
    for (const wrapLabels of [false, true]) {
      await page.mouse.move(0, 0);
      await page.evaluate(({ kind, wrapLabels, text }) => {
        const target = document.querySelector("#tooltip-target");
        const options = wrapLabels ? { wrapLabels: true } : {};
        if (kind === "menu") {
          window.truncateMenu = JSContextMenu.createContextMenu(options);
          window.truncateMenu.element.classList.add("truncate-test-menu");
          window.truncateMenu.open(new MouseEvent("contextmenu", {
            clientX: 400, clientY: 200
          }), [text]);
        } else if (kind === "direct") {
          window.truncateTooltip = JSContextMenu.createTooltip(target, text, {
            delay: 0, ...options
          });
        } else {
          target.dataset.jscmTooltip = text.label;
          window.truncateDiscovery = JSContextMenu.createTooltipDiscovery(document.body, {
            delay: 0, ...options, getContent: () => text
          });
        }
      }, { kind, wrapLabels, text });
      if (kind !== "menu") await page.locator("#tooltip-target").hover();
      const surface = kind === "menu"
        ? page.locator(".truncate-test-menu")
        : page.locator(".jscm-tooltip:visible");
      await expect(surface).toBeVisible();
      for (const [selector, value] of [
        [".jscm-label-text", text.label], [".jscm-detail", text.detail]
      ]) {
        const node = surface.locator(selector);
        await expect(node).toHaveText(value);
        const metrics = await node.evaluate(element => {
          const style = getComputedStyle(element);
          return {
            overflow: style.textOverflow,
            whiteSpace: style.whiteSpace,
            width: element.clientWidth,
            scrollWidth: element.scrollWidth,
            height: element.getBoundingClientRect().height,
            lineHeight: Number.parseFloat(style.lineHeight)
          };
        });
        if (wrapLabels) {
          expect(metrics.whiteSpace).toBe("normal");
          expect(metrics.height).toBeGreaterThan(metrics.lineHeight * 1.5);
          expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.width);
        } else {
          expect(metrics.overflow).toBe("ellipsis");
          expect(metrics.whiteSpace).toBe("nowrap");
          expect(metrics.scrollWidth).toBeGreaterThan(metrics.width);
          expect(metrics.height).toBeLessThan(metrics.lineHeight * 1.5);
        }
      }
      await expect(surface.getByRole(kind === "menu" ? "menuitem" : "button", {
        name: "Edit", exact: true
      })).toBeVisible();
      await page.evaluate((kind) => {
        if (kind === "menu") window.truncateMenu.destroy();
        else if (kind === "direct") window.truncateTooltip.destroy();
        else window.truncateDiscovery.destroy();
      }, kind);
    }
  }
});

test("plain text tooltips truncate by default and can wrap", async ({ page }) => {
  const text = "A plain tooltip title that is long enough to overflow its available width";
  await page.addStyleTag({ content: ".jscm-tooltip { --jscm-width: 150px; }" });
  for (const wrapLabels of [false, true]) {
    await page.mouse.move(0, 0);
    await page.evaluate(({ text, wrapLabels }) => {
      window.truncateTooltip = JSContextMenu.createTooltip(
        document.querySelector("#tooltip-target"), text,
        { delay: 0, ...(wrapLabels ? { wrapLabels: true } : {}) }
      );
    }, { text, wrapLabels });
    await page.locator("#tooltip-target").hover();
    const label = page.getByRole("tooltip").locator(".jscm-label");
    await expect(label).toHaveText(text);
    const metrics = await label.evaluate(element => ({
      width: element.clientWidth,
      scrollWidth: element.scrollWidth,
      whiteSpace: getComputedStyle(element).whiteSpace
    }));
    expect(metrics.whiteSpace).toBe(wrapLabels ? "normal" : "nowrap");
    if (wrapLabels) expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.width);
    else expect(metrics.scrollWidth).toBeGreaterThan(metrics.width);
    await page.evaluate(() => window.truncateTooltip.destroy());
  }
});

test("decorative icons do not make tooltips interactive", async ({ page }) => {
  for (const kind of ["direct", "discovery"]) {
    await page.evaluate((mode) => {
      const target = document.querySelector("#tooltip-target");
      target.dataset.jscmTooltip = "Decorative";
      const content = { label: "Decorative", icons: [{ icon: "★" }] };
      window.iconTooltip = mode === "direct"
        ? JSContextMenu.createTooltip(target, content, { delay: 0 })
        : JSContextMenu.createTooltipDiscovery(document.body, {
          delay: 0, getContent: () => content
        });
    }, kind);
    await page.locator("#tooltip-target").focus();
    const tooltip = page.getByRole("tooltip");
    await expect(tooltip.locator('.jscm-icon[aria-hidden="true"]')).toHaveText("★");
    await expect(tooltip.locator("button")).toHaveCount(0);
    await page.evaluate(() => {
      window.iconTooltip.destroy();
      document.querySelector("#tooltip-target").blur();
    });
  }
});

test("direct and discovered tooltips distinguish decorative and named icons", async ({ page }) => {
  for (const kind of ["direct", "discovery"]) {
    await page.evaluate((mode) => {
      const target = document.querySelector("#tooltip-target");
      target.dataset.jscmTooltip = "Icons";
      window.iconCalls = [];
      const content = {
        label: "Icons",
        icons: [
          { icon: "★" },
          { icon: "✎", name: "edit", label: "Edit", action: () => window.iconCalls.push("edit") }
        ]
      };
      target.addEventListener("jscm:tooltip-action", (event) => {
        window.iconCalls.push(event.detail.name);
      }, { once: true });
      window.iconTooltip = mode === "direct"
        ? JSContextMenu.createTooltip(target, content, { delay: 0 })
        : JSContextMenu.createTooltipDiscovery(document.body, {
          delay: 0, getContent: () => content
        });
    }, kind);
    await page.locator("#tooltip-target").focus();
    const tooltip = page.getByRole("dialog", { name: "Icons" });
    await expect(tooltip.locator('.jscm-content-row > .jscm-inline-icon[aria-hidden="true"]'))
      .toHaveText("★");
    await tooltip.getByRole("button", { name: "Edit" }).click();
    expect(await page.evaluate(() => window.iconCalls.sort())).toEqual(["edit", "edit"]);
    await page.evaluate(() => {
      window.iconTooltip.destroy();
      document.querySelector("#tooltip-target").blur();
    });
  }
});

test("menu and direct or discovered tooltips share full-height row actions", async ({ page }) => {
  const action = { name: "edit", label: "Edit", icon: "✎" };
  await page.evaluate((itemAction) => {
    window.menu = JSContextMenu.createContextMenu({ size: "small" });
    window.menu.open(new MouseEvent("contextmenu", {
      bubbles: true, clientX: 400, clientY: 200
    }), [{ label: "Menu item", inlineActions: [itemAction] }]);
  }, action);
  const menuRow = page.locator(".jscm-context-menu:not(.jscm-tooltip) .jscm-item");
  await expect(menuRow).toHaveClass(/jscm-row/);
  const menuAction = menuRow.getByRole("menuitem", { name: "Edit" });
  const menuBox = await menuAction.boundingBox();
  const menuRowBox = await menuRow.boundingBox();
  expect(menuBox.height).toBeCloseTo(menuRowBox.height, 0);
  await page.evaluate(() => window.menu.destroy());

  await page.evaluate((itemAction) => {
    window.tooltip = JSContextMenu.createTooltip(
      document.querySelector("#tooltip-target"),
      { label: "Direct", inlineActions: [itemAction] },
      { delay: 0, size: "small" }
    );
  }, action);
  await page.locator("#tooltip-target").hover();
  let tooltip = page.getByRole("dialog", { name: "Direct" });
  let row = tooltip.locator(".jscm-tooltip-content.jscm-content-row");
  let button = row.getByRole("button", { name: "Edit" });
  await expect(button).toHaveClass(/jscm-inline-action/);
  let buttonBox = await button.boundingBox();
  let rowBox = await row.boundingBox();
  expect(buttonBox.width).toBeCloseTo(menuBox.width, 0);
  expect(buttonBox.height).toBeCloseTo(menuBox.height, 0);
  expect(buttonBox.x + buttonBox.width).toBeCloseTo(rowBox.x + rowBox.width, 0);
  await page.evaluate(() => window.tooltip.destroy());

  await page.evaluate((itemAction) => {
    const target = document.querySelector("#tooltip-target");
    target.dataset.jscmTooltip = "Discovered";
    window.discovery = JSContextMenu.createTooltipDiscovery(document.body, {
      delay: 0, size: "small", getActions: () => [itemAction]
    });
  }, action);
  await page.locator("#tooltip-target").focus();
  tooltip = page.getByRole("dialog", { name: "Discovered" });
  row = tooltip.locator(".jscm-tooltip-content.jscm-content-row");
  button = row.getByRole("button", { name: "Edit" });
  await expect(button).toHaveClass(/jscm-inline-action/);
  buttonBox = await button.boundingBox();
  rowBox = await row.boundingBox();
  expect(buttonBox.width).toBeCloseTo(menuBox.width, 0);
  expect(buttonBox.height).toBeCloseTo(menuBox.height, 0);
  expect(buttonBox.x + buttonBox.width).toBeCloseTo(rowBox.x + rowBox.width, 0);
  await page.evaluate(() => window.discovery.destroy());
});

test("tooltip icons share geometry and labels have no implicit spacing", async ({ page }) => {
  for (const theme of ["none", "default", "glass"]) {
    for (const size of ["small", "normal", "large"]) {
      for (const mode of ["direct", "discovery"]) {
        for (const position of ["left", "right"]) {
          const measurements = [];
          for (const variant of position === "left"
            ? ["decorative", "action", "legacy"] : ["decorative", "action"]) {
            await page.evaluate(({ theme, size, mode, position, variant }) => {
              const target = document.querySelector("#tooltip-target");
              target.dataset.jscmTooltip = "Compare";
              const content = {
                label: "Compare",
                ...(variant === "legacy" ? { icon: "★" } : { icons: [{
                  icon: "★", position,
                  ...(variant === "action" ? { name: "inspect", label: "Inspect" } : {})
                }] })
              };
              window.geometryTooltip = mode === "direct"
                ? JSContextMenu.createTooltip(target, content, { theme, size, delay: 0 })
                : JSContextMenu.createTooltipDiscovery(document.body, {
                  theme, size, delay: 0, getContent: () => content
                });
            }, { theme, size, mode, position, variant });
            await page.locator("#tooltip-target").focus();
            const tooltip = page.locator(".jscm-tooltip:visible");
            await expect(tooltip).toBeVisible();
            measurements.push(await tooltip.evaluate((element) => {
              const row = element.querySelector(".jscm-tooltip-content");
              const cell = row.querySelector(":scope > .jscm-inline-action, :scope > .jscm-inline-icon");
              const glyph = cell.querySelector(".jscm-icon") ?? cell;
              const labelStyle = getComputedStyle(row.querySelector(".jscm-label"));
              const rect = cell.getBoundingClientRect();
              const bounds = row.getBoundingClientRect();
              return {
                width: rect.width, height: rect.height,
                fontSize: getComputedStyle(glyph).fontSize,
                textSpacing: { margin: labelStyle.margin, padding: labelStyle.padding },
                left: rect.left - bounds.left,
                right: bounds.right - rect.right
              };
            }));
            await page.evaluate(() => {
              window.geometryTooltip.destroy();
              document.querySelector("#tooltip-target").blur();
            });
          }
          expect(measurements[0]).toEqual(measurements[1]);
          expect(measurements[0].textSpacing).toEqual({ margin: "0px", padding: "0px" });
          if (position === "left") expect(measurements[2]).toEqual(measurements[0]);
          expect(measurements[0][position]).toBeCloseTo(0, 0);
        }
      }
    }
  }
});

test("adjacent row actions touch in menus and both tooltip modes", async ({ page }) => {
  for (const kind of ["menu", "direct", "discovery"]) {
    for (const direction of ["ltr", "rtl"]) {
      await page.mouse.move(0, 0);
      await page.evaluate(({ kind, direction }) => {
        const target = document.querySelector("#tooltip-target");
        const actions = [
          { name: "left-one", label: "Left one", icon: "‹", position: "left" },
          { name: "left-two", label: "Left two", icon: "‹", position: "left" },
          { name: "right-one", label: "Right one", icon: "›" },
          { name: "right-two", label: "Right two", icon: "›", showLabel: true }
        ];
        if (kind === "menu") {
          window.actionOverlay = JSContextMenu.createContextMenu();
          window.actionOverlay.element.dir = direction;
          window.actionOverlay.open(new MouseEvent("contextmenu", {
            clientX: 400, clientY: 200
          }), [{ label: "Actions", inlineActions: actions }]);
        } else if (kind === "direct") {
          window.actionOverlay = JSContextMenu.createTooltip(target, {
            label: "Actions", inlineActions: actions
          }, { delay: 0 });
          window.actionOverlay.element.dir = direction;
        } else {
          target.dataset.jscmTooltip = "Actions";
          document.documentElement.dir = direction;
          window.actionOverlay = JSContextMenu.createTooltipDiscovery(document.body, {
            delay: 0, getActions: () => actions
          });
        }
      }, { kind, direction });
      if (kind !== "menu") await page.locator("#tooltip-target").hover();
      const overlay = kind === "menu"
        ? page.locator(".jscm-context-menu:not(.jscm-tooltip):visible").first()
        : page.locator(".jscm-tooltip:visible");
      await expect(overlay).toBeVisible();
      const row = overlay.locator(".jscm-row").first();
      for (const side of ["Left", "Right"]) {
        const first = await overlay.getByLabel(`${side} one`).boundingBox();
        const second = await overlay.getByLabel(`${side} two`).boundingBox();
        const gap = Math.min(
          Math.abs(first.x + first.width - second.x),
          Math.abs(second.x + second.width - first.x)
        );
        expect(gap).toBeLessThan(1);
        expect(first.width).toBeGreaterThanOrEqual(32);
        expect(second.width).toBeGreaterThanOrEqual(32);
      }
      const label = await row.locator(".jscm-label").boundingBox();
      const right = await overlay.getByLabel("Right one").boundingBox();
      const labelGap = Math.min(
        Math.abs(label.x + label.width - right.x),
        Math.abs(right.x + right.width - label.x)
      );
      expect(labelGap).toBeLessThan(1);
      await page.evaluate(() => {
        window.actionOverlay.destroy();
        document.documentElement.dir = "";
      });
    }
  }
});

test("structured tooltips share row content and keep actions usable by pointer and keyboard", async ({ page }) => {
  await page.evaluate(() => {
    const target = document.querySelector("#tooltip-target");
    target.addEventListener("jscm:tooltip-action", (event) => {
      document.body.dataset.rowAction = event.detail.name;
    });
    window.richTooltip = window.JSContextMenu.createTooltip(target, {
      label: "Shared <b>title</b>",
      detail: "A subtitle",
      icon: "★",
      badge: { text: 0 },
      inlineActions: [
        {
          name: "previous", label: "Previous", icon: "‹", position: "left",
          closeOnActivate: true
        },
        { name: "edit", label: "Edit", icon: "✎" },
        { name: "archive", label: "Archive", icon: "×", disabled: true }
      ]
    }, { delay: 0 });
  });
  await page.locator("#tooltip-target").hover();
  const tooltip = page.getByRole("dialog", { name: "Shared <b>title</b>" });
  await expect(tooltip.locator(".jscm-content-row")).toHaveCount(1);
  await expect(tooltip.locator(".jscm-detail")).toHaveText("A subtitle");
  await expect(tooltip.getByRole("button", { name: "Archive" })).toBeDisabled();
  await expect(tooltip.locator("b")).toHaveCount(0);
  await expect(tooltip.getByRole("img", { name: "Notification: 0" }))
    .toBeVisible();
  await tooltip.getByRole("button", { name: "Edit" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-row-action", "edit");
  await tooltip.getByRole("button", { name: "Previous" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("body")).toHaveAttribute("data-row-action", "previous");
  await expect(tooltip).toBeHidden();
  await page.locator("#tooltip-target").focus();
  await expect(tooltip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tooltip).toBeHidden();
  await page.evaluate(() => window.richTooltip.destroy());
  await expect(page.locator("#tooltip-target"))
    .toHaveAttribute("aria-describedby", "existing-description");
});

test("Escape dismisses only the topmost active menu or tooltip", async ({ page }) => {
  await page.evaluate(() => {
    const root = document.createElement("div");
    root.id = "overlay-stack-root";
    root.innerHTML = `
      <button id="stack-tooltip" data-jscm-tooltip="Persistent hint"
        data-jscm-tooltip-mode="instance">Hint</button>
      <button id="stack-menu" data-jscm-menu="actions">Actions</button>
    `;
    document.body.appendChild(root);
    window.tooltipDiscovery = window.JSContextMenu.createTooltipDiscovery(root, {
      delay: 0
    });
    window.menuDiscovery = window.JSContextMenu.createContextMenuDiscovery(root, {
      menus: { actions: [{ label: "Action" }] }
    });
  });

  await page.locator("#stack-tooltip").hover();
  const tooltip = page.getByRole("dialog", { name: "Persistent hint" });
  await expect(tooltip).toBeVisible();
  await page.locator("#stack-menu").click({ button: "right" });
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(tooltip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tooltip).toBeHidden();
  await page.evaluate(() => {
    window.tooltipDiscovery.destroy();
    window.menuDiscovery.destroy();
  });
});
