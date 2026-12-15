import { NextResponse } from "next/server";
import { env, backendReady } from "@/lib/server/env";
import { adminDb, userFrom } from "@/lib/server/admin";
import { stripe } from "@/lib/server/stripe";

export const runtime = "nodejs";
export async function POST(req: Request) {
  if (!backendReady() || !env.stripeKey || !env.proPrice) return NextResponse.json({ error: "payments not configured" }, { status: 503 });
  const user = await userFrom(req); if (!user) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const ref = adminDb().collection("users").doc(user.uid); const s = stripe();
  let customer = (await ref.get()).data()?.stripeCustomerId as string | undefined;
  if (!customer) { customer = (await s.customers.create({ email: user.email, metadata: { uid: user.uid } })).id; await ref.set({ stripeCustomerId: customer }, { merge: true }); }
  const session = await s.checkout.sessions.create({ mode: "subscription", customer, line_items: [{ price: env.proPrice, quantity: 1 }], success_url: `${env.siteUrl}/?upgraded=1`, cancel_url: `${env.siteUrl}/welcome` });
  return NextResponse.json({ url: session.url });
}
