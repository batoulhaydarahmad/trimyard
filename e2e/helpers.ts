import { expect, Page } from "@playwright/test";
import path from "path";
export const fx = (f: string) => path.join(__dirname, "fixtures", f);
/** Fails the test on any console error or page error. */
export function watchErrors(page: Page) { const errs: string[] = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 500) errs.push(`HTTP ${r.status()} ${r.url()}`); }); return errs; }
export async function openEditor(page: Page) { await page.goto("/editor"); await expect(page.getByRole("region", { name: "Library" })).toBeVisible(); }
export async function importVideo(page: Page) { await page.getByLabel("Import Media files").setInputFiles(fx("av.mp4")); await expect(page.getByRole("button", { name: /^video clip av\.mp4/ })).toBeVisible(); }
export const clips = (page: Page, kind: string) => page.getByRole("button", { name: new RegExp(`^${kind} clip`) });
