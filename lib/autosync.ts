"use client";
import { cloudEnabled, mediaSyncEnabled, currentUser, pushProject, pullProjects, deleteRemoteProject, uploadAsset, downloadAsset } from "./cloud";
import { getProject, listProjects, putProject, getFile, putFile, type StoredProject } from "./db";
import { plan } from "./sync";

// Remember which files are already in the cloud so they are uploaded once. Keyed by project/asset.
const DONE = "trimyard.uploaded"; const doneSet = () => new Set<string>(JSON.parse(localStorage.getItem(DONE) ?? "[]"));
const markDone = (k: string) => { const d = doneSet(); d.add(k); localStorage.setItem(DONE, JSON.stringify([...d])); };

/** Upload the media files of one project that are on this device and not yet in the cloud. Returns how many were too large. */
async function uploadMedia(p: StoredProject) {
  if (!mediaSyncEnabled()) return 0;
  let big = 0; const done = doneSet();
  for (const a of p.assets) {
    const key = `${p.id}/${a.id}`; if (a.src || done.has(key)) continue; // stickers and linked media have no local file
    const f = await getFile(p.id, a.id); if (!f) continue;
    const r = await uploadAsset(p.id, a.id, f);
    if (r.ok) markDone(key); else if ("tooLarge" in r && r.tooLarge) big++; else throw new Error(r.reason);
  }
  return big;
}
/** On opening a project: fetch media that is in the cloud but not on this device. Returns the assets that are now present. */
export async function fetchMissingMedia(p: StoredProject) {
  const got: string[] = []; if (!mediaSyncEnabled() || !(await signedIn())) return got;
  for (const a of p.assets) {
    if (a.src || (await getFile(p.id, a.id))) continue;
    const f = await downloadAsset(p.id, a.id); if (f) { await putFile(p.id, a.id, f); markDone(`${p.id}/${a.id}`); got.push(a.id); }
  }
  return got;
}

let timer: ReturnType<typeof setTimeout> | undefined; let last = "";
export type SyncState = { status: "off" | "signed-out" | "syncing" | "ok" | "error"; at?: number; msg?: string };
const listeners = new Set<(s: SyncState) => void>(); let state: SyncState = { status: "off" };
const set = (s: SyncState) => { state = s; listeners.forEach((f) => f(s)); };
export const onSync = (f: (s: SyncState) => void) => { listeners.add(f); f(state); return () => { listeners.delete(f); }; };

async function signedIn() { return cloudEnabled() && !!(await currentUser()); }

/** Push one project a few seconds after the last change. Does nothing when accounts are off or signed out. */
export function syncSoon(id: string) {
  if (!cloudEnabled()) return; clearTimeout(timer);
  timer = setTimeout(async () => {
    if (!(await signedIn())) return set({ status: "signed-out" });
    const p = await getProject(id); if (!p) return; const key = `${p.id}:${p.updated}`; if (key === last) return;
    set({ status: "syncing" }); const r = await pushProject(p);
    if (!r.ok) return set({ status: "error", msg: r.reason });
    try { const big = await uploadMedia(p); last = key; set(big ? { status: "error", msg: `${big} file${big > 1 ? "s are" : " is"} over 50 MB and not synced` } : { status: "ok", at: Date.now() }); }
    catch (e) { set({ status: "error", msg: e instanceof Error ? e.message : "upload failed" }); }
  }, 3000);
}

/** Compare this device with the cloud, push what is newer here, pull what is newer there. Media files never move. */
export async function syncAll() {
  if (!cloudEnabled()) return set({ status: "off" });
  if (!(await signedIn())) return set({ status: "signed-out" });
  set({ status: "syncing" });
  try {
    const local = await listProjects(); const remote = await pullProjects();
    const { push, pull } = plan(local.map((p) => ({ id: p.id, updated: p.updated })), remote.map((r) => ({ id: r.id, updated: r.updated })));
    for (const id of push) { const p = local.find((x) => x.id === id)!; const r = await pushProject(p); if (!r.ok) throw new Error(r.reason); }
    for (const p of local) if (!p.deletedAt) await uploadMedia(p); // also catches files added while offline
    for (const id of pull) {
      const r = remote.find((x) => x.id === id)!;
      await putProject({ id, name: r.name, aspect: r.aspect, fps: r.fps, tracks: r.tracks, assets: r.assets, updated: r.updated, deletedAt: r.deletedAt });
    }
    set({ status: "ok", at: Date.now() }); return { pushed: push.length, pulled: pull.length };
  } catch (e) { set({ status: "error", msg: e instanceof Error ? e.message : "sync failed" }); }
}

/** Call after a project is deleted for good on this device, so the next sync does not bring it back. */
export async function forgetRemote(id: string) { if (await signedIn()) await deleteRemoteProject(id); }
