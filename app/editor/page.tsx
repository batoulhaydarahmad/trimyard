"use client";
import { useEffect, useState } from "react";
import { Download, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Library } from "@/components/Library";
import { Preview } from "@/components/Preview";
import { Timeline } from "@/components/Timeline";
import { Inspector } from "@/components/Inspector";
import { ExportDialog } from "@/components/ExportDialog";
import { Button } from "@/components/ui";
import { useEditor, uid } from "@/lib/store";
import { projectLen } from "@/lib/model";
import { getProject, getFile, putProject } from "@/lib/db";
import { syncSoon, fetchMissingMedia } from "@/lib/autosync";

export default function EditorPage() {
  const [exporting, setExporting] = useState(false); const [ready, setReady] = useState(false); const [saved, setSaved] = useState(""); const [tab, setTab] = useState<"media" | "preview" | "edit">("preview");
  const tracks = useEditor((s) => s.tracks); const name = useEditor((s) => s.name); const rev = useEditor((s) => s.rev);

  useEffect(() => { // open the project in ?id=, or start a new one
    (async () => {
      const id = new URLSearchParams(location.search).get("id");
      const stored = id ? await getProject(id) : undefined; const st = useEditor.getState();
      if (stored) {
        const assets = (await Promise.all(stored.assets.map(async (a) => { if (a.src) return { ...a, url: a.src }; const f = await getFile(stored.id, a.id); return f ? { ...a, url: URL.createObjectURL(f) } : { ...a, url: "", missing: true }; }))); // keep metadata of media that is not on this device (e.g. a synced project), so saving never erases it
        st.load(stored, assets);
      } else { const nid = id ?? uid(); st.load({ id: nid, name: "Untitled", aspect: "16:9", fps: 30, tracks: st.tracks }, []); history.replaceState(null, "", `?id=${nid}`); }
      setReady(true);
      if (stored?.assets.some((a) => !a.src)) { // media that lives in the cloud but not on this device
        const got = await fetchMissingMedia(stored);
        for (const aid of got) { const f = await getFile(stored.id, aid); if (f) useEditor.getState().setAssetUrl(aid, URL.createObjectURL(f)); }
      }
    })();
  }, []);

  useEffect(() => { // autosave, debounced
    if (!ready) return; const h = setTimeout(async () => {
      const s = useEditor.getState(); if (!s.projectId) return;
      const prev = await getProject(s.projectId); await putProject({ deletedAt: prev?.deletedAt, id: s.projectId, name: s.name, aspect: s.aspect, fps: s.fps, tracks: s.tracks, assets: s.assets.map(({ url, missing, ...a }) => a), updated: Date.now() });
      syncSoon(s.projectId);
      setSaved(new Date().toLocaleTimeString());
    }, 500); return () => clearTimeout(h);
  }, [rev, ready]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (["INPUT", "SELECT", "TEXTAREA"].includes(t.tagName)) return; const st = useEditor.getState();
      if (e.key === " ") { e.preventDefault(); st.setPlaying(!st.playing); }
      else if (e.key.toLowerCase() === "s" && !e.ctrlKey && !e.metaKey) st.split();
      else if (e.key.toLowerCase() === "i") st.setRange("in"); else if (e.key.toLowerCase() === "o") st.setRange("out");
      else if (e.key === "Delete" || e.key === "Backspace") st.remove();
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? st.redo() : st.undo(); }
      else if (e.key === "ArrowLeft") st.seek(st.playhead - 1 / 30); else if (e.key === "ArrowRight") st.seek(st.playhead + 1 / 30);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);

  const total = projectLen(tracks); const assets = useEditor((s) => s.assets);
  const missingUsed = assets.filter((a) => a.missing && tracks.some((t) => t.clips.some((c) => c.assetId === a.id))).length;
  return (
    <main className="flex h-screen flex-col gap-2 bg-bg p-2">
      <header className="flex h-11 items-center justify-between px-2">
        <span className="flex items-center gap-3"><Link href="/" className="text-text-muted hover:text-text" aria-label="Back to projects"><ArrowLeft size={18} /></Link><h1 className="text-lg">{name}</h1>{saved && <span className="text-xs text-text-muted" role="status">Saved {saved}</span>}</span>
        <Button variant="primary" onClick={() => setExporting(true)} disabled={!total || missingUsed > 0} title={missingUsed ? "Some media is not on this device" : undefined}><Download size={16} /> Export</Button>
      </header>
      {missingUsed > 0 && <p role="status" className="rounded-md bg-surface px-3 py-2 text-sm text-text-muted">{missingUsed} media file{missingUsed > 1 ? "s are" : " is"} not on this device. Your edit is synced, but the video and audio files stay on the device that imported them, so you cannot export here.</p>}
      <nav className="flex gap-1 md:hidden" aria-label="Panels">{(["media", "preview", "edit"] as const).map((t) => <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={`h-9 flex-1 rounded-md text-sm capitalize ${tab === t ? "bg-accent text-on-accent" : "bg-surface text-text-muted"}`}>{t}</button>)}</nav>
      <div className="grid min-h-0 flex-1 gap-2 md:grid-cols-[minmax(300px,1fr)_minmax(320px,1.2fr)_minmax(280px,.8fr)]">
        <div className={`min-h-0 ${tab === "media" ? "" : "hidden"} md:block`}><Library /></div>
        <div className={`min-h-0 ${tab === "preview" ? "" : "hidden"} md:block`}><Preview /></div>
        <div className={`min-h-0 ${tab === "edit" ? "" : "hidden"} md:block`}><Inspector /></div>
      </div>
      <div className="h-[220px] md:h-[260px]"><Timeline /></div>
      {exporting && <ExportDialog onClose={() => setExporting(false)} />}
    </main>
  );
}
