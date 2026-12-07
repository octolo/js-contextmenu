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
      name: "react",
      testMatch: "**/react.spec.js",
      use: { baseURL: "http://127.0.0.1:4187" }
    },
    {
      name: "vue",
      testMatch: "**/vue.spec.js",
      use: { baseURL: "http://127.0.0.1:4188" }
    },
    {
      name: "builder",
      testMatch: ["**/builder.spec.js", "**/tooltip.spec.js"]
    }
  ],
  webServer: [
    {
      command: "npm exec -- vite preview examples/react --host 127.0.0.1 --port 4187 --strictPort",
      url: "http://127.0.0.1:4187",
      reuseExistingServer: false,
      timeout: 120_000
    },
    {
      command: "npm exec -- vite preview examples/vue --host 127.0.0.1 --port 4188 --strictPort",
      url: "http://127.0.0.1:4188",
      reuseExistingServer: false,
      timeout: 120_000
    }
  ]
});
