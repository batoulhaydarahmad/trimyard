import { Aspect, Track } from "./model";
export type StoredProject = { id: string; name: string; aspect: Aspect; fps: number; tracks: Track[]; assets: { id: string; name: string; duration: number; width: number; height: number; kind: "video" | "audio" | "image"; src?: string }[]; updated: number; deletedAt?: number };

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open("trimyard", 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("projects", { keyPath: "id" }); r.result.createObjectStore("files"); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
const req = <T,>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export async function listProjects(): Promise<StoredProject[]> {
  const db = await open(); const all = await req(db.transaction("projects").objectStore("projects").getAll() as IDBRequest<StoredProject[]>);
  return all.sort((a, b) => b.updated - a.updated);
}
export async function getProject(id: string) { const db = await open(); return (await req(db.transaction("projects").objectStore("projects").get(id))) as StoredProject | undefined; }
export async function putProject(p: StoredProject) { const db = await open(); await req(db.transaction("projects", "readwrite").objectStore("projects").put(p)); }
export async function putFile(projectId: string, assetId: string, f: Blob) { const db = await open(); await req(db.transaction("files", "readwrite").objectStore("files").put(f, `${projectId}/${assetId}`)); }
export async function getFile(projectId: string, assetId: string) { const db = await open(); return (await req(db.transaction("files").objectStore("files").get(`${projectId}/${assetId}`))) as Blob | undefined; }
export async function deleteProject(id: string) {
  const db = await open(); const p = await getProject(id);
  const tx = db.transaction(["projects", "files"], "readwrite"); tx.objectStore("projects").delete(id);
  p?.assets.forEach((a) => tx.objectStore("files").delete(`${id}/${a.id}`));
  await new Promise<void>((res) => { tx.oncomplete = () => res(); });
}

export async function trashProject(id: string, on: boolean) { const p = await getProject(id); if (p) await putProject({ ...p, deletedAt: on ? Date.now() : undefined }); }
export async function purgeOldTrash(days = 30) { for (const p of await listProjects()) if (p.deletedAt && Date.now() - p.deletedAt > days * 864e5) await deleteProject(p.id); }
