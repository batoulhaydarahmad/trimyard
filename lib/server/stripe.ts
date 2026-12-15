import Stripe from "stripe";
import { env } from "./env";
export const stripe = () => new Stripe(env.stripeKey);

/** Pure mapping from a Stripe subscription object to the row we store. Easy to test. */
export function subscriptionRow(sub: { id: string; status: string; items: { data: { current_period_end?: number }[] }; current_period_end?: number }, userId: string) {
  const end = sub.items?.data?.[0]?.current_period_end ?? sub.current_period_end ?? 0;
  const active = ["active", "trialing", "past_due"].includes(sub.status);
  return { row: { userId, subscriptionId: sub.id, plan: "pro" as const, status: sub.status, currentPeriodEnd: end * 1000, updatedAt: Date.now() }, plan: active ? ("pro" as const) : ("free" as const) };
}
