import { test, expect } from "@playwright/test";
test.use({ viewport: { width: 390, height: 844 } });
test("editor fits a phone screen", async ({ page }) => {
  await page.goto("/editor");
  await expect(page.getByRole("button", { name: /^edit$/i })).toBeVisible();
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(w[0]).toBeLessThanOrEqual(w[1]);
});
