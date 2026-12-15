import { NextResponse } from "next/server";
import { backendReady, env } from "@/lib/server/env";
import { adminAuth, adminBucket, adminDb, userFrom } from "@/lib/server/admin";
import { stripe } from "@/lib/server/stripe";

export const runtime = "nodejs";
export async function POST(req: Request) {
  if (!backendReady()) return NextResponse.json({ error: "accounts not configured" }, { status: 503 });
  const user = await userFrom(req); if (!user) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  try {
    const db = adminDb(); const ref = db.collection("users").doc(user.uid);
    const customer = (await ref.get()).data()?.stripeCustomerId as string | undefined;
    if (customer && env.stripeKey) { // stop billing before the data goes
      const s = stripe(); const subs = await s.subscriptions.list({ customer, status: "all" });
      for (const sub of subs.data) if (!["canceled", "incomplete_expired"].includes(sub.status)) await s.subscriptions.cancel(sub.id);
    }
    await adminBucket().deleteFiles({ prefix: `${user.uid}/`, force: true }); // every media file
    await db.recursiveDelete(ref); // profile, projects, subscriptions
    await adminAuth().deleteUser(user.uid);
    return NextResponse.json({ ok: true });
  } catch (e) { console.error("account delete failed:", e); return NextResponse.json({ error: "could not delete" }, { status: 500 }); }
}
