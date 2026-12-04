import { defineConfig, devices } from "@playwright/test";

// Varsayılan: geliştirme sunucusunu kendisi başlatır.
// Hazır bir adrese karşı koşmak için (ör. GitHub Pages çıktısı): BASE_URL=http://localhost:3200/react-shop npm run e2e
const external = process.env.BASE_URL;
const port = Number(process.env.PORT ?? 3100);
// baseURL alt yol içeriyorsa (Pages), testlerdeki göreli yollar ona eklensin diye sonda "/" olmalı.
const baseURL = (external ?? `http://localhost:${port}`).replace(/\/?$/, "/");

export default defineConfig({
  testDir: "tests",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "off",
    locale: "tr-TR",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: external
    ? undefined
    : {
        command: `npm run dev -- -p ${port}`,
        url: `http://localhost:${port}`,
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
