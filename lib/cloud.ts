"use client";
import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { getAuth, connectAuthEmulator, sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink, signOut as fbSignOut, type Auth, type User } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDocs, collection, deleteDoc, type Firestore } from "firebase/firestore";
import { getStorage, connectStorageEmulator, ref, uploadBytes, getBlob, listAll, deleteObject, type FirebaseStorage } from "firebase/storage";
import type { StoredProject } from "./db";

const cfg = { apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY, authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET, appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID };
// Set NEXT_PUBLIC_FIREBASE_MEDIA_SYNC=off when Cloud Storage is not set up: project documents still sync, media files stay on the device.
export const mediaSyncEnabled = () => process.env.NEXT_PUBLIC_FIREBASE_MEDIA_SYNC !== "off";
export const cloudEnabled = () => !!(cfg.apiKey && cfg.projectId);
// NEXT_PUBLIC_FIREBASE_EMULATOR=host (for example 127.0.0.1) points the app at local emulators. Used by tests only.
const EMU = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR;

let app: FirebaseApp, auth: Auth, db: Firestore, store: FirebaseStorage;
function init() {
  if (app) return;
  app = getApps()[0] ?? initializeApp(cfg); auth = getAuth(app); db = getFirestore(app); store = getStorage(app);
  if (EMU) { connectAuthEmulator(auth, `http://${EMU}:59099`, { disableWarnings: true }); connectFirestoreEmulator(db, EMU, 58080); connectStorageEmulator(store, EMU, 59199); }
}
/** The signed-in user, or null. Waits for Firebase to restore a saved session first. */
export async function currentUser(): Promise<User | null> { if (!cloudEnabled()) return null; init(); await auth.authStateReady(); return auth.currentUser; }

export async function signInWithEmail(email: string) {
  init(); localStorage.setItem("trimyard.signin-email", email);
  try { await sendSignInLinkToEmail(auth, email, { url: `${location.origin}/login`, handleCodeInApp: true }); return { error: null as string | null }; }
  catch (e) { return { error: e instanceof Error ? e.message : "could not send the link" }; }
}
/** If the page was opened from a sign-in email link, finish signing in. Returns an error message, "ok", or null if this is not a sign-in link. */
export async function completeEmailLink(askEmail: () => string | null): Promise<string | null> {
  if (!cloudEnabled()) return null; init(); if (!isSignInWithEmailLink(auth, location.href)) return null;
  const email = localStorage.getItem("trimyard.signin-email") ?? askEmail(); if (!email) return "Enter your email to finish signing in.";
  try { await signInWithEmailLink(auth, email, location.href); localStorage.removeItem("trimyard.signin-email"); history.replaceState(null, "", "/login"); return "ok"; }
  catch (e) { return e instanceof Error ? e.message : "sign-in failed"; }
}
export const signOut = async () => { if (cloudEnabled()) { init(); await fbSignOut(auth); } };
export async function accessToken() { const u = await currentUser(); return u ? u.getIdToken() : null; }

// ---- project documents: users/<uid>/projects/<id> ----
export type RemoteProject = { id: string; name: string; aspect: StoredProject["aspect"]; fps: number; tracks: StoredProject["tracks"]; assets: StoredProject["assets"]; updated: number; deletedAt?: number };
/** Push one project's timeline document. Media files are uploaded separately. */
export async function pushProject(p: StoredProject) {
  const u = await currentUser(); if (!u) return { ok: false as const, reason: "not signed in" };
  try {
    await setDoc(doc(db, "users", u.uid, "projects", p.id), { name: p.name, aspect: p.aspect, fps: p.fps, docJson: JSON.stringify({ tracks: p.tracks, assets: p.assets }), updated: p.updated, deletedAt: p.deletedAt ?? null });
    return { ok: true as const };
  } catch (e) { return { ok: false as const, reason: e instanceof Error ? e.message : "push failed" }; }
}
export async function pullProjects(): Promise<RemoteProject[]> {
  const u = await currentUser(); if (!u) return [];
  const snap = await getDocs(collection(db, "users", u.uid, "projects")); const out: RemoteProject[] = [];
  for (const d of snap.docs) {
    const x = d.data(); let body: { tracks?: unknown; assets?: unknown } = {}; try { body = JSON.parse(x.docJson); } catch { continue; } // skip a document we cannot read
    if (!Array.isArray(body.tracks)) continue;
    out.push({ id: d.id, name: String(x.name), aspect: x.aspect, fps: Number(x.fps), tracks: body.tracks as RemoteProject["tracks"], assets: Array.isArray(body.assets) ? (body.assets as RemoteProject["assets"]) : [], updated: Number(x.updated), deletedAt: typeof x.deletedAt === "number" ? x.deletedAt : undefined });
  }
  return out;
}
export async function deleteAccount() {
  const t = await accessToken(); if (!t) return false;
  const r = await fetch("/api/account/delete", { method: "POST", headers: { authorization: `Bearer ${t}` } }); if (r.ok) await signOut(); return r.ok;
}
export async function startCheckout() {
  const t = await accessToken(); if (!t) return null;
  const r = await fetch("/api/stripe/checkout", { method: "POST", headers: { authorization: `Bearer ${t}` } }); return r.ok ? ((await r.json()).url as string) : null;
}

// ---- media files: Cloud Storage path <uid>/<project id>/<asset id> ----
export const MAX_FILE = 50 * 1024 * 1024; // same limit as firebase/storage.rules
export async function uploadAsset(pid: string, aid: string, f: Blob) {
  const u = await currentUser(); if (!u) return { ok: false as const, reason: "not signed in" };
  if (f.size > MAX_FILE) return { ok: false as const, reason: "too large", tooLarge: true as const };
  try { await uploadBytes(ref(store, `${u.uid}/${pid}/${aid}`), f, { contentType: f.type || undefined }); return { ok: true as const }; }
  catch (e) { return { ok: false as const, reason: e instanceof Error ? e.message : "upload failed" }; }
}
export async function downloadAsset(pid: string, aid: string): Promise<Blob | null> {
  const u = await currentUser(); if (!u) return null; try { return await getBlob(ref(store, `${u.uid}/${pid}/${aid}`)); } catch { return null; }
}
export async function deleteRemoteFiles(pid: string) {
  const u = await currentUser(); if (!u) return;
  try { const l = await listAll(ref(store, `${u.uid}/${pid}`)); await Promise.all(l.items.map((i) => deleteObject(i))); } catch { /* nothing to remove */ }
}
export async function deleteRemoteProject(id: string) {
  const u = await currentUser(); if (!u) return; await deleteRemoteFiles(id); await deleteDoc(doc(db, "users", u.uid, "projects", id));
}
