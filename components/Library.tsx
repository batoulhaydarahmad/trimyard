"use client";
import { useEffect, useRef, useState } from "react";
import { Upload, Plus, Type } from "lucide-react";
import { useEditor } from "@/lib/store";
import { putFile } from "@/lib/db";
import { EFFECTS, FILTERS, INTROS, AssetKind } from "@/lib/model";
import { Packs, TextPreset, loadPacks, loadTextPresets, parsePack, parseSrt, savePacks } from "@/lib/packs";
import { Button } from "./ui";

const TABS = ["Media", "Audio", "Text", "Captions", "Stickers", "Effects", "Transitions", "Filters", "Adjust"] as const;
type Tab = (typeof TABS)[number];
const ACCEPT: Record<Tab, string> = { Media: "video/*", Audio: "audio/*", Text: ".json,.ttf,.otf,.woff2", Captions: ".srt", Stickers: ".png,.webp,.svg,.gif", Effects: ".json", Transitions: ".json", Filters: ".json", Adjust: ".cube" };

function probe(file: File, kind: AssetKind): Promise<{ url: string; duration: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file); const fail = () => { URL.revokeObjectURL(url); reject(new Error(`${file.name} can't be read as ${kind}.`)); };
    if (kind === "image") { const im = new Image(); im.onload = () => resolve({ url, duration: 3, width: im.naturalWidth, height: im.naturalHeight }); im.onerror = fail; im.src = url; return; }
    const m = document.createElement(kind); m.preload = "metadata"; m.src = url;
    m.onloadedmetadata = () => resolve({ url, duration: m.duration, width: (m as HTMLVideoElement).videoWidth ?? 0, height: (m as HTMLVideoElement).videoHeight ?? 0 }); m.onerror = fail;
  });
}
const tile = "rounded-md bg-surface-raised p-2 text-left text-sm hover:bg-surface-hover disabled:opacity-50";

export function Library() {
  const [tab, setTab] = useState<Tab>("Media"); const [error, setError] = useState<string | null>(null); const [note, setNote] = useState<string | null>(null);
  const [drag, setDrag] = useState(false); const [packs, setPacks] = useState<Packs>({ filters: [], effects: [], intros: [] });
  const [stickers, setStickers] = useState<{ id: string; name: string; src: string }[]>([]);
  const input = useRef<HTMLInputElement>(null); const [tp, setTp] = useState<TextPreset[]>([]);
  const { assets, tracks, selected, addAsset, addAssetToTimeline, addText, addCues, patchClip, commit } = useEditor();
  useEffect(() => { const r = () => setTp(loadTextPresets()); r(); window.addEventListener("trimyard-presets", r); return () => window.removeEventListener("trimyard-presets", r); }, []);
  useEffect(() => { setPacks(loadPacks()); fetch("/stickers/manifest.json").then((r) => r.json()).then(setStickers).catch(() => {}); }, []);
  const used = (id: string) => tracks.some((t) => t.clips.some((c) => c.assetId === id));
  const sel = tracks.flatMap((t) => t.clips).find((c) => c.id === selected);
  const canStyle = !!sel && sel.kind !== "audio";
  const apply = (patch: Parameters<typeof patchClip>[1]) => { if (!sel) return; commit(); patchClip(sel.id, patch); };

  async function handle(files: FileList | null) {
    if (!files?.length) return; setError(null); setNote(null);
    try {
      for (const f of Array.from(files)) {
        if (tab === "Media" || tab === "Audio" || tab === "Stickers") {
          const kind: AssetKind = tab === "Audio" ? "audio" : tab === "Stickers" ? "image" : "video";
          const m = await probe(f, kind); const a = addAsset({ name: f.name, kind, ...m });
          const pid = useEditor.getState().projectId; if (pid) await putFile(pid, a.id, f);
          if (tab === "Media" && !tracks.some((t) => t.clips.length)) addAssetToTimeline(a.id);
        } else if (tab === "Captions") {
          const cues = parseSrt(await f.text()); if (!cues.length) throw new Error(`No captions found in ${f.name}.`);
          addCues(cues); setNote(`Added ${cues.length} captions to the text track.`);
        } else if (tab === "Filters" || tab === "Effects" || tab === "Transitions") {
          const key = tab === "Filters" ? "filters" : tab === "Effects" ? "effects" : "intros"; const add = parsePack(key, await f.text());
          const next = { ...loadPacks(), [key]: [...loadPacks()[key], ...(add[key] as any[])] } as Packs; savePacks(next); setPacks(next); setNote(`Imported ${(add[key] as any[]).length} into Yours.`);
        } else setError(`Importing into ${tab} is wired up in a later milestone. Your file was not added.`);
      }
    } catch (e) { setError((e as Error).message); }
  }
  const addSticker = (s: { id: string; name: string; src: string }) => {
    const ex = useEditor.getState().assets.find((a) => a.src === s.src); const a = ex ?? addAsset({ name: s.name, kind: "image", url: s.src, src: s.src, duration: 3, width: 618, height: 618 });
    addAssetToTimeline(a.id);
  };
  const imported = assets.filter((a) => a.kind === "image" && !a.src);
  const mediaList = assets.filter((a) => a.kind === (tab === "Audio" ? "audio" : "video"));
  const hint = !canStyle ? "Select a video, image or text clip on the timeline first." : "";

  return (
    <section aria-label="Library" className="flex min-h-0 flex-col rounded-lg bg-surface"
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files); }}>
      <div role="tablist" aria-label="Library tabs" className="flex gap-1 overflow-x-auto border-b border-border px-2 pt-2">
        {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setError(null); setNote(null); }} className={`shrink-0 rounded-t-md px-3 py-2 text-sm ${tab === t ? "text-accent" : "text-text-muted hover:text-text"}`}>{t}</button>)}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={() => input.current?.click()}><Upload size={16} /> Import</Button>
          <input ref={input} type="file" multiple accept={ACCEPT[tab]} className="sr-only" aria-label={`Import ${tab} files`} onChange={(e) => { handle(e.target.files); e.target.value = ""; }} />
          {(tab === "Text" || tab === "Captions") && <Button onClick={() => addText()}><Type size={16} /> Add text</Button>}
          <span className="text-xs text-text-muted">{ACCEPT[tab]}</span>
        </div>
        {error && <p role="alert" className="rounded-sm bg-surface-raised px-3 py-2 text-sm text-danger">{error}</p>}
        {note && <p role="status" className="rounded-sm bg-surface-raised px-3 py-2 text-sm text-success">{note}</p>}
        <div className={`min-h-0 flex-1 overflow-auto rounded-md border border-dashed p-3 ${drag ? "border-accent" : "border-border"}`}>
          {(tab === "Media" || tab === "Audio") && (!mediaList.length ? <p className="text-sm text-text-muted">{tab === "Audio" ? "Drop audio files here or press Import." : "Drop videos here or press Import."}</p> : (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3">
              {mediaList.map((a) => (
                <li key={a.id} className="group relative rounded-md bg-surface-raised p-2">
                  {a.kind === "video" ? <video src={a.url} muted preload="metadata" className="aspect-video w-full rounded-sm bg-black object-cover" /> : <div className="flex aspect-video w-full items-center justify-center rounded-sm bg-track-audio text-xs">audio</div>}
                  <p className="mt-1 truncate text-xs" title={a.name}>{a.name}</p><p className="text-xs text-text-muted">{a.duration.toFixed(1)}s{used(a.id) ? " · added" : ""}</p>
                  <Button size="sm" variant="primary" className="absolute right-3 top-3 opacity-0 focus-visible:opacity-100 group-hover:opacity-100" aria-label={`Add ${a.name} to timeline`} onClick={() => addAssetToTimeline(a.id)}><Plus size={14} /></Button>
                </li>))}
            </ul>))}
          {tab === "Text" && (<>
            <p className="mb-3 text-sm text-text-muted">Press Add text to put a title at the playhead, then style it in the panel on the right. Font imports arrive later.</p>
            {tp.length > 0 && <><h3 className="mb-2 text-sm font-medium">Your presets</h3><ul className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-2">{tp.map((p, i) => <li key={i}><button className={tile} onClick={() => addText({ value: "Your text", size: p.size, color: p.color, bold: p.bold })}><span style={{ color: p.color, fontWeight: p.bold ? 700 : 500 }}>Aa</span> {p.name}</button></li>)}</ul></>}</>)}
          {tab === "Captions" && <p className="text-sm text-text-muted">Import an .srt file to place every caption on the text track, or add one by hand. Automatic captions need a speech-to-text service and arrive in a later milestone.</p>}
          {tab === "Stickers" && (<>
            {imported.length > 0 && (<><h3 className="mb-2 text-sm font-medium">Yours</h3><ul className="mb-4 grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-2">{imported.map((a) => <li key={a.id}><button className={tile} onClick={() => addAssetToTimeline(a.id)} aria-label={`Add ${a.name}`}><img src={a.url} alt="" className="aspect-square w-full object-contain" /></button></li>)}</ul></>)}
            <h3 className="mb-2 text-sm font-medium">Built-in</h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-2">{stickers.map((s) => <li key={s.id}><button className={tile} onClick={() => addSticker(s)} aria-label={`Add sticker ${s.name}`} title={s.name}><img src={s.src} alt="" className="aspect-square w-full object-contain" /></button></li>)}</ul>
            <p className="mt-3 text-xs text-text-muted">Built-in stickers: OpenMoji (openmoji.org), licence CC BY-SA 4.0.</p></>)}
          {(tab === "Filters" || tab === "Effects" || tab === "Transitions") && (<>
            {hint && <p className="mb-2 text-sm text-text-muted">{hint}</p>}
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-2">
              {tab === "Filters" && [{ name: "None", css: "" }, ...FILTERS, ...packs.filters].map((f, i) => <li key={i}><button className={tile} disabled={!canStyle} onClick={() => apply({ filter: f.css || undefined })}><span className="mb-1 block h-10 rounded-sm" style={{ background: "linear-gradient(90deg,#e55,#ec4,#4c6,#48e,#a5d)", filter: f.css || "none" }} />{f.name}</button></li>)}
              {tab === "Effects" && [{ name: "None", type: "" as never, amount: 0 }, ...EFFECTS, ...packs.effects].map((f, i) => <li key={i}><button className={tile} disabled={!canStyle} onClick={() => apply({ effect: f.type ? { type: f.type, amount: f.amount } : undefined })}>{f.name}</button></li>)}
              {tab === "Transitions" && [{ name: "None", type: "" as never, dur: 0 }, ...INTROS, ...packs.intros].map((f, i) => <li key={i}><button className={tile} disabled={!canStyle} onClick={() => apply({ intro: f.type ? { type: f.type, dur: f.dur } : undefined })}>{f.name}</button></li>)}
            </ul>
            {tab === "Transitions" && <p className="mt-3 text-xs text-text-muted">These play as an intro at the start of the selected clip.</p>}
            <p className="mt-3 text-xs text-text-muted">Import a .json pack to add your own to this list.{tab === "Filters" ? ' Example: [{"name":"Dusk","css":"contrast(1.1) sepia(0.2)"}]' : ""}</p></>)}
          {tab === "Adjust" && <p className="text-sm text-text-muted">Brightness, contrast and saturation sliders are in the panel on the right when a clip is selected. LUT (.cube) import arrives in a later milestone.</p>}
        </div>
      </div>
    </section>
  );
}
