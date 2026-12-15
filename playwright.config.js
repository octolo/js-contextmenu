import { defineConfig } from "@playwright/test";

const ci = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./test/browser",
  fullyParallel: false,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: "list",
  workers: 1,
  use: {
    browserName: "chromium",
    trace: "retain-on-failure"
  },
  projects: [
    {
      name: "builder",
      use: { baseURL: "http://127.0.0.1:4189" },
      testMatch: [
        "**/builder.spec.js",
        "**/context-menu-discovery.spec.js",
        "**/alert-dialog.spec.js",
        "**/dialog.spec.js",
        "**/drawer.spec.js",
        "**/hover-card.spec.js",
        "**/lightbox.spec.js",
        "**/toast.spec.js",
        "**/snackbar.spec.js",
        "**/dropdown-menu.spec.js",
        "**/layout.spec.js",
        "**/move.spec.js",
        "**/popover.spec.js",
        "**/tooltip.spec.js"
      ]
    }
  ],
  webServer: [
    {
      command: "npm exec -- vite --host 127.0.0.1 --port 4189 --strictPort",
      url: "http://127.0.0.1:4189/packages/builder/presets/index.html",
      reuseExistingServer: false,
      timeout: 120_000
    }
  ]
});
