"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Trash2, RotateCcw } from "lucide-react";
import { listProjects, deleteProject, trashProject, purgeOldTrash, StoredProject } from "@/lib/db";
import { projectLen } from "@/lib/model";
import { Button } from "@/components/ui";
import { syncAll, onSync, forgetRemote, type SyncState } from "@/lib/autosync";

export default function Home() {
  const [projects, setProjects] = useState<StoredProject[] | null>(null); const [showTrash, setShowTrash] = useState(false);
  const [sync, setSync] = useState<SyncState>({ status: "off" });
  const refresh = () => listProjects().then(setProjects);
  useEffect(() => onSync(setSync), []);
  useEffect(() => {
    const run = async () => { for (const p of await listProjects()) if (p.deletedAt && Date.now() - p.deletedAt > 30 * 864e5) await forgetRemote(p.id); await purgeOldTrash(); await refresh(); await syncAll(); await refresh(); };
    run(); window.addEventListener("focus", run); return () => window.removeEventListener("focus", run);
  }, []);
  const live = (projects ?? []).filter((p) => !p.deletedAt); const trash = (projects ?? []).filter((p) => p.deletedAt);
  const list = showTrash ? trash : live;
  return (
    <main className="mx-auto max-w-4xl p-8">
      <header className="mb-6 flex items-center justify-between"><h1 className="text-xl">Trimyard</h1>
        <Link href="/editor" className="inline-flex h-10 items-center gap-2 rounded-md bg-accent px-4 text-md font-medium text-on-accent"><Plus size={16} /> New project</Link></header>
      <div className="mb-3 flex items-center gap-3">
        <h2 className="text-md font-medium">{showTrash ? "Trash" : "Your projects"}</h2>
        {sync.status !== "off" && <span role="status" className="ml-auto text-xs text-text-muted">{sync.status === "syncing" ? "Syncing…" : sync.status === "ok" ? "Synced" : sync.status === "error" ? `Sync problem: ${sync.msg}` : <Link href="/login" className="underline">Sign in to sync</Link>}</span>}
        <Button variant="ghost" size="sm" onClick={() => setShowTrash(!showTrash)} aria-pressed={showTrash}><Trash2 size={14} /> {showTrash ? "Back to projects" : `Trash (${trash.length})`}</Button>
        {showTrash && <span className="text-xs text-text-muted">Items are removed for good after 30 days.</span>}
      </div>
      {projects === null ? <p className="text-sm text-text-muted">Loading…</p> : !list.length ? <p className="text-sm text-text-muted">{showTrash ? "The trash is empty." : "No projects yet. Start one and it will be saved here, in this browser."}</p> : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
          {list.map((p) => (
            <li key={p.id} className="rounded-lg bg-surface p-3">
              {showTrash ? <div><div className="mb-2 flex aspect-video items-center justify-center rounded-sm bg-surface-raised text-xs text-text-muted">{p.aspect}</div><p className="truncate text-base">{p.name}</p></div> : (
              <Link href={`/editor?id=${p.id}`} className="block"><div className="mb-2 flex aspect-video items-center justify-center rounded-sm bg-surface-raised text-xs text-text-muted">{p.aspect}</div><p className="truncate text-base">{p.name}</p>
                <p className="text-xs text-text-muted">{projectLen(p.tracks).toFixed(1)}s · {new Date(p.updated).toLocaleString()}</p></Link>)}
              <div className="mt-2 flex gap-1">
                {showTrash ? (<>
                  <Button variant="ghost" size="sm" aria-label={`Restore ${p.name}`} onClick={async () => { await trashProject(p.id, false); refresh(); }}><RotateCcw size={14} /> Restore</Button>
                  <Button variant="ghost" size="sm" aria-label={`Delete ${p.name} forever`} onClick={async () => { if (confirm(`Delete "${p.name}" forever? This can't be undone.`)) { await deleteProject(p.id); await forgetRemote(p.id); refresh(); } }}><Trash2 size={14} /> Delete forever</Button>
                </>) : <Button variant="ghost" size="sm" aria-label={`Move ${p.name} to trash`} onClick={async () => { await trashProject(p.id, true); refresh(); }}><Trash2 size={14} /> Trash</Button>}
              </div>
            </li>))}
        </ul>)}
    <footer className="mt-10 text-sm text-text-muted"><a href="/welcome" className="underline">About</a> · <a href="/login" className="underline">Sign in</a> · <a href="/privacy" className="underline">Privacy</a> · <a href="/terms" className="underline">Terms</a> · Stickers: OpenMoji, CC BY-SA 4.0</footer>
    </main>
  );
}
