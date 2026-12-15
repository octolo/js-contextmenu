import { chromium } from "@playwright/test";
import { resolve } from "node:path";

const targetCounts = [320, 1000, 5000];
const setupIterations = 1000;
const activationIterations = 30;

const browser = await chromium.launch();

try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 }
  });
  await page.setContent("<!doctype html><html><body></body></html>");
  await page.addStyleTag({
    path: resolve("packages/core/src/base.css")
  });
  await page.addScriptTag({
    path: resolve("packages/core/browser/js-contextmenu.js")
  });

  const results = await page.evaluate(
    async ({ counts, setupCount, activationCount }) => {
      const measurements = [];
      const median = (values) => {
        const sorted = [...values].sort((first, second) => first - second);
        return sorted[Math.floor(sorted.length / 2)] ?? 0;
      };

      for (const count of counts) {
        const root = document.createElement("div");
        root.style.cssText = [
          "position:fixed",
          "left:8px",
          "top:8px",
          "display:grid",
          "grid-template-columns:repeat(8,minmax(0,1fr))",
          "gap:4px",
          "width:800px",
          "height:600px",
          "overflow:auto"
        ].join(";");

        const cells = document.createDocumentFragment();
        for (let index = 0; index < count; index += 1) {
          const cell = document.createElement("button");
          cell.textContent = `Cell ${index + 1}`;
          cell.dataset.jscmTooltip = `Details for cell ${index + 1}`;
          cells.appendChild(cell);
        }
        root.appendChild(cells);
        document.body.appendChild(root);

        const setupStart = performance.now();
        for (let sample = 0; sample < setupCount; sample += 1) {
          const discovery = window.JSContextMenu.createTooltipDiscovery(root);
          discovery.destroy();
        }
        const setupAverageMs =
          (performance.now() - setupStart) / setupCount;

        const activationSamples = [];
        const target = root.lastElementChild;
        let activeTooltipCount = 0;
        for (let sample = 0; sample < activationCount; sample += 1) {
          const discovery = window.JSContextMenu.createTooltipDiscovery(root, {
            delay: 0
          });
          const start = performance.now();
          target.dispatchEvent(new PointerEvent("pointerover", {
            bubbles: true,
            pointerType: "mouse"
          }));
          await new Promise((resolve) => setTimeout(resolve, 0));
          activationSamples.push(performance.now() - start);

          const visibleTooltips = [...document.querySelectorAll(
            ".jscm-context-menu.jscm-tooltip"
          )].filter((tooltip) => !tooltip.hidden);
          activeTooltipCount = visibleTooltips.length;
          if (visibleTooltips.length !== 1) {
            throw new Error(
              `Expected one active shared tooltip, got ${visibleTooltips.length}`
            );
          }
          discovery.destroy();
        }

        measurements.push({
          targets: count,
          setupAverageMs: Number(setupAverageMs.toFixed(4)),
          setupIterations: setupCount,
          activationMedianMs: Number(median(activationSamples).toFixed(2)),
          activeTooltipCount
        });
        root.remove();
      }

      return measurements;
    },
    {
      counts: targetCounts,
      setupCount: setupIterations,
      activationCount: activationIterations
    }
  );

  console.log(JSON.stringify({
    browser: browser.version(),
    node: process.version,
    viewport: "1280x800",
    setupIterations,
    activationIterations,
    results
  }, null, 2));
} finally {
  await browser.close();
}
