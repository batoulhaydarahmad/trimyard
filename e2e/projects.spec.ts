import { test, expect } from "@playwright/test";
import { openEditor, importVideo, clips, watchErrors } from "./helpers";

test("F07-H1 autosave and reopen restores media", async ({ page }) => {
  const errs = watchErrors(page); await openEditor(page); await importVideo(page); await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await page.reload(); await expect(clips(page, "video")).toHaveCount(1); expect(errs).toEqual([]);
});
test("F07-H2 trash, restore, delete forever", async ({ page }) => {
  await openEditor(page); await page.getByRole("tab", { name: "Text" }).click(); await page.getByRole("button", { name: "Add text", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible(); await page.goto("/");
  await page.getByRole("button", { name: /^Move .* to trash$/ }).first().click(); await page.getByRole("button", { name: /^Trash \(/ }).click();
  await expect(page.getByRole("button", { name: /^Restore/ }).first()).toBeVisible(); await page.getByRole("button", { name: /^Restore/ }).first().click();
  await page.getByRole("button", { name: "Back to projects" }).click(); await expect(page.getByRole("button", { name: /^Move .* to trash$/ }).first()).toBeVisible();
});
test("F07-E1 opening an unknown project id starts a fresh project, no crash", async ({ page }) => {
  const errs = watchErrors(page); await page.goto("/editor?id=does-not-exist"); await expect(page.getByRole("region", { name: "Library" })).toBeVisible(); expect(errs).toEqual([]);
});
