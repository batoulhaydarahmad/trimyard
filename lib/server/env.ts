// Server-only configuration. Everything is optional: without it the app stays local-first.
export const env = {
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  serviceAccount: process.env.FIREBASE_SERVICE_ACCOUNT ?? "", // the service-account JSON, as one string
  stripeKey: process.env.STRIPE_SECRET_KEY ?? "",
  stripeWebhook: process.env.STRIPE_WEBHOOK_SECRET ?? "",
  proPrice: process.env.STRIPE_PRO_PRICE_ID ?? "",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
};
// Ready when there is a project and either a service account or a local emulator to talk to.
export const backendReady = () => !!(env.projectId && (env.serviceAccount || process.env.FIRESTORE_EMULATOR_HOST));
