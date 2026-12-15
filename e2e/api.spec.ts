import { test, expect } from "@playwright/test";
import Stripe from "stripe";
// Runs against a server started WITHOUT backend env vars (the default), so every endpoint must refuse politely.
test("payments and accounts are off without configuration", async ({ request }) => {
  for (const path of ["/api/stripe/checkout", "/api/stripe/webhook", "/api/account/delete"]) {
    const r = await request.post(path, { data: "{}" }); expect(r.status(), path).toBe(503);
  }
});
test("GET on the webhook is not allowed", async ({ request }) => { expect((await request.get("/api/stripe/webhook")).status()).toBe(405); });
