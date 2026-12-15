import { test, expect, Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openEditor, importVideo } from "./helpers";
for (const [name, go] of [["welcome", async (p: Page) => { await p.goto("/welcome"); }], ["privacy", async (p: Page) => { await p.goto("/privacy"); }], ["terms", async (p: Page) => { await p.goto("/terms"); }], ["projects", async (p: Page) => { await p.goto("/"); }], ["editor", async (p: Page) => { await openEditor(p); await importVideo(p); }]] as const)
  test(`a11y ${name}: no serious or critical violations`, async ({ page }) => {
    await go(page); const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const bad = r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")); expect(bad.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
