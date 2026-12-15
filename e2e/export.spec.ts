import { test, expect } from "@playwright/test";
import fs from "fs"; import { execFileSync } from "child_process";
import { openEditor, importVideo, watchErrors } from "./helpers";

async function runExport(page: import("@playwright/test").Page, name: string) {
  await page.locator("header").getByRole("button", { name: "Export", exact: true }).click(); await page.getByLabel("Resolution").selectOption("720p");
  await page.getByRole("dialog").getByRole("button", { name: "Export", exact: true }).click();
  const dl = page.getByTestId("download"); await expect(dl).toBeVisible({ timeout: 150_000 });
  const href = await dl.getAttribute("href"); const bytes = await page.evaluate(async (h) => Array.from(new Uint8Array(await (await fetch(h!)).arrayBuffer())), href);
  const f = `/tmp/${name}.mp4`; fs.writeFileSync(f, Buffer.from(bytes)); return JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type", "-of", "json", f]).toString());
}
test("F01-H2 export full timeline has picture and sound", async ({ page }) => {
  const errs = watchErrors(page); await openEditor(page); await importVideo(page); const r = await runExport(page, "pw-full");
  expect(Math.abs(+r.format.duration - 6)).toBeLessThan(0.3); expect(r.streams.map((s: any) => s.codec_type).sort()).toEqual(["audio", "video"]); expect(errs).toEqual([]);
});
test("F08-H1 export only the In/Out range", async ({ page }) => {
  await openEditor(page); await importVideo(page);
  for (let i = 0; i < 30; i++) await page.keyboard.press("ArrowRight"); await page.keyboard.press("i");
  for (let i = 0; i < 60; i++) await page.keyboard.press("ArrowRight"); await page.keyboard.press("o");
  await expect(page.getByTestId("range")).toBeVisible(); const r = await runExport(page, "pw-range");
  expect(Math.abs(+r.format.duration - 2)).toBeLessThan(0.3);
});
test("F01-N1 export is disabled with an empty timeline", async ({ page }) => {
  await openEditor(page); await expect(page.locator("header").getByRole("button", { name: "Export", exact: true })).toBeDisabled();
});
test("F01-E2 cancel during render leaves the dialog usable", async ({ page }) => {
  await openEditor(page); await importVideo(page); await page.locator("header").getByRole("button", { name: "Export", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Export", exact: true }).click(); await page.getByRole("button", { name: "Cancel render" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Export", exact: true })).toBeEnabled({ timeout: 20_000 });
});
