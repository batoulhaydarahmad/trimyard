import { test, expect } from "@playwright/test";
import { openEditor, importVideo, clips, watchErrors, fx } from "./helpers";

test("F01-H1 import, split, delete, undo", async ({ page }) => {
  const errs = watchErrors(page); await openEditor(page); await importVideo(page);
  await expect(clips(page, "video")).toHaveCount(1);
  await page.getByRole("button", { name: "Split at playhead (S)" }).click(); // playhead at 0: too close to the edge, no split
  await expect(clips(page, "video")).toHaveCount(1);
  await page.keyboard.press("ArrowRight"); for (let i = 0; i < 59; i++) await page.keyboard.press("ArrowRight"); // ~2s
  await page.keyboard.press("s"); await expect(clips(page, "video")).toHaveCount(2);
  await page.getByRole("button", { name: "Delete selected clip" }).click(); await expect(clips(page, "video")).toHaveCount(1);
  await page.getByRole("button", { name: "Undo" }).click(); await expect(clips(page, "video")).toHaveCount(2);
  expect(errs).toEqual([]);
});
test("F01-E1 a file that is not a video is refused with a clear message", async ({ page }) => {
  await openEditor(page); await page.getByLabel("Import Media files").setInputFiles(fx("bad.mp4"));
  await expect(page.locator("p[role=alert]")).toContainText("can't be read as video"); await expect(clips(page, "video")).toHaveCount(0);
});
test("F02-H1 text clip edit and style", async ({ page }) => {
  await openEditor(page); await page.getByRole("tab", { name: "Text" }).click(); await page.getByRole("button", { name: "Add text", exact: true }).click();
  await expect(clips(page, "text")).toHaveCount(1); await page.getByLabel("Text content").fill("Hello 👋 émoji");
  await expect(page.getByRole("button", { name: /text clip Hello 👋 émoji/ })).toBeVisible();
});
test("F02-E1 very long text does not break the layout", async ({ page }) => {
  await openEditor(page); await page.getByRole("tab", { name: "Text" }).click(); await page.getByRole("button", { name: "Add text", exact: true }).click();
  await page.getByLabel("Text content").fill("x".repeat(300)); const box = await page.getByRole("region", { name: "Timeline" }).boundingBox();
  expect(box!.width).toBeLessThanOrEqual(1440);
});
test("F03-H1 import captions from .srt", async ({ page }) => {
  await openEditor(page); await page.getByRole("tab", { name: "Captions" }).click(); await page.getByLabel("Import Captions files").setInputFiles(fx("c.srt"));
  await expect(page.getByRole("status").filter({ hasText: "Added 1" })).toBeVisible(); await expect(clips(page, "text")).toHaveCount(1);
});
test("F05-H1 keyframe add and remove", async ({ page }) => {
  await openEditor(page); await importVideo(page);
  await page.getByRole("button", { name: "Add Scale keyframe" }).click(); await expect(page.getByRole("button", { name: "Remove Scale keyframe" })).toBeVisible();
  await page.getByRole("button", { name: "Remove Scale keyframe" }).click(); await expect(page.getByRole("button", { name: "Add Scale keyframe" })).toBeVisible();
});
test("F09-H1 locked track keeps its clips still", async ({ page }) => {
  await openEditor(page); await importVideo(page); await page.getByRole("button", { name: "Lock Video 1" }).click();
  const c = clips(page, "video"); const a = await c.boundingBox(); await page.mouse.move(a!.x + 30, a!.y + 20); await page.mouse.down(); await page.mouse.move(a!.x + 200, a!.y + 20, { steps: 4 }); await page.mouse.up();
  expect((await c.boundingBox())!.x).toBe(a!.x);
});
test("F10-H1 undo and redo keyboard shortcuts", async ({ page }) => {
  await openEditor(page); await page.getByRole("tab", { name: "Text" }).click(); await page.getByRole("button", { name: "Add text", exact: true }).click();
  await page.locator("main").click({ position: { x: 5, y: 5 } }); await page.keyboard.press("Control+z"); await expect(clips(page, "text")).toHaveCount(0);
  await page.keyboard.press("Control+Shift+z"); await expect(clips(page, "text")).toHaveCount(1);
});
test("F02-E2 adding text works when the loaded project has no text track", async ({ page }) => {
  await openEditor(page);
  await page.evaluate(async () => { const r = indexedDB.open("trimyard", 1); r.onupgradeneeded = () => { r.result.createObjectStore("projects", { keyPath: "id" }); r.result.createObjectStore("files"); }; await new Promise((ok) => (r.onsuccess = ok)); const db = r.result; db.transaction("projects", "readwrite").objectStore("projects").put({ id: "nt", name: "No text track", aspect: "16:9", fps: 30, tracks: [{ id: "v", name: "Video 1", kind: "video", clips: [] }], assets: [], updated: Date.now() }); await new Promise((ok) => setTimeout(ok, 200)); });
  await page.goto("/editor?id=nt");
  const errs: string[] = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.getByRole("tab", { name: "Text" }).click(); await page.getByRole("button", { name: "Add text", exact: true }).click();
  await expect(page.getByText("Your text").first()).toBeVisible(); expect(errs).toEqual([]);
});
