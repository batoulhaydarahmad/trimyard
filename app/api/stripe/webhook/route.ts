import { NextResponse } from "next/server";
import { env, backendReady } from "@/lib/server/env";
import { adminDb } from "@/lib/server/admin";
import { stripe, subscriptionRow } from "@/lib/server/stripe";

export const runtime = "nodejs";
export async function POST(req: Request) {
  if (!backendReady() || !env.stripeKey || !env.stripeWebhook) return NextResponse.json({ error: "payments not configured" }, { status: 503 });
  const body = await req.text(); const sig = req.headers.get("stripe-signature") ?? "";
  let event; try { event = stripe().webhooks.constructEvent(body, sig, env.stripeWebhook); } catch { return NextResponse.json({ error: "bad signature" }, { status: 400 }); }
  try {
    const db = adminDb();
    try { await db.collection("stripeEvents").doc(event.id).create({ at: Date.now() }); } // idempotency: a repeat delivery finds the document
    catch (e) { if ((e as { code?: number }).code === 6) return NextResponse.json({ ok: true, duplicate: true }); throw e; } // 6 = ALREADY_EXISTS
    if (event.type.startsWith("customer.subscription.")) {
      const sub = event.data.object as any;
      const found = await db.collection("users").where("stripeCustomerId", "==", String(sub.customer)).limit(1).get();
      if (!found.empty) {
        const uid = found.docs[0].id; const { row, plan } = subscriptionRow(sub, uid);
        await db.collection("users").doc(uid).collection("subscriptions").doc(sub.id).set(row);
        await db.collection("users").doc(uid).set({ plan, planUpdatedAt: Date.now() }, { merge: true });
      }
    }
    return NextResponse.json({ ok: true });
  } catch (e) { console.error("webhook failed:", e); return NextResponse.json({ error: "storage error" }, { status: 500 }); } // 500 makes Stripe retry
}
