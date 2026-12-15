import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { env } from "./env";

function app() {
  if (getApps()[0]) return getApps()[0];
  const opts: Parameters<typeof initializeApp>[0] = { projectId: env.projectId }; // with no credential, only emulators work
  if (env.storageBucket) opts.storageBucket = env.storageBucket; if (env.serviceAccount) opts.credential = cert(JSON.parse(env.serviceAccount));
  return initializeApp(opts);
}
export const adminDb = () => getFirestore(app());
export const adminAuth = () => getAuth(app());
export const adminBucket = () => getStorage(app()).bucket();
/** Resolve the caller from an `Authorization: Bearer <Firebase ID token>` header. */
export async function userFrom(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, ""); if (!token) return null;
  try { return await adminAuth().verifyIdToken(token); } catch { return null; }
}
