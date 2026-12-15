"use client";
import { useEffect, useRef, useState } from "react";
import { Scissors, Trash2, Undo2, Redo2, ZoomIn, ZoomOut, Plus, Lock, Unlock, Eye, EyeOff, Volume2, VolumeX } from "lucide-react";
import { useEditor } from "@/lib/store";
import { clipEnd, clipLen, projectLen, Clip } from "@/lib/model";
import { Button } from "./ui";
import { peaks, BUCKETS_PER_SEC } from "@/lib/wave";

const HEAD = 112; const ROW = 48;
const color = { video: "bg-track-video", audio: "bg-track-audio", text: "bg-track-text" } as const;

export function Timeline() {
  const { tracks, assets, selected, playhead, past, future, select, seek, split, remove, undo, redo, trim, commit, moveClip, addTrack, toggleTrack, rangeIn, rangeOut, setRange } = useEditor();
  const [pps, setPps] = useState(80);
  const body = useRef<HTMLDivElement>(null); const rows = useRef<Record<string, HTMLDivElement | null>>({});
  const total = projectLen(tracks); const width = Math.max(total * pps + 240, 900);

  const timeFromX = (x: number) => { const r = body.current!.getBoundingClientRect(); return (x - r.left + body.current!.scrollLeft - HEAD) / pps; };
  const drag = (move: (e: PointerEvent) => void) => { const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); };
  const scrub = (e: React.PointerEvent) => { seek(timeFromX(e.clientX)); drag((ev) => seek(timeFromX(ev.clientX))); };

  const snapTo = (t: number, skipId: string, len: number) => {
    const pts = [0, useEditor.getState().playhead]; tracks.forEach((tr) => tr.clips.forEach((c) => { if (c.id !== skipId) pts.push(c.start, clipEnd(c)); }));
    const th = 8 / pps; let best = t, d = th;
    for (const p of pts) { for (const edge of [t, t + len]) { const diff = Math.abs(edge - p); if (diff < d) { d = diff; best = t + (p - edge); } } }
    return Math.max(0, best);
  };
  const startMove = (e: React.PointerEvent, c: Clip, trackId: string) => {
    if (e.button !== 0) return; e.stopPropagation(); select(c.id); if (tracks.find((t) => t.id === trackId)?.locked) return; commit();
    const x0 = e.clientX; const s0 = c.start; let tid = trackId;
    drag((ev) => {
      for (const t of tracks) { const el = rows.current[t.id]; if (el && t.kind === c.kind) { const r = el.getBoundingClientRect(); if (ev.clientY >= r.top && ev.clientY < r.bottom) tid = t.id; } }
      moveClip(c.id, snapTo(s0 + (ev.clientX - x0) / pps, c.id, clipLen(c)), tid);
    });
  };
  const startTrim = (e: React.PointerEvent, c: Clip, edge: "in" | "out") => {
    e.stopPropagation(); e.preventDefault(); select(c.id); if (tracks.find((t) => t.clips.some((k) => k.id === c.id))?.locked) return; commit(); const x0 = e.clientX; const t0 = edge === "in" ? c.start : clipEnd(c);
    drag((ev) => trim(c.id, edge, snapTo(t0 + (ev.clientX - x0) / pps, c.id, 0)));
  };
  const ticks = Math.ceil(width / pps);

  return (
    <section aria-label="Timeline" className="flex h-full min-h-0 flex-col rounded-lg bg-surface">
      <div className="flex items-center gap-1 overflow-x-auto border-b border-border px-3 py-1.5" role="toolbar" aria-label="Timeline tools">
        <Button variant="ghost" size="sm" onClick={undo} disabled={!past.length} aria-label="Undo"><Undo2 size={16} /></Button>
        <Button variant="ghost" size="sm" onClick={redo} disabled={!future.length} aria-label="Redo"><Redo2 size={16} /></Button>
        <span className="mx-1 h-5 w-px bg-border" />
        <Button variant="ghost" size="sm" onClick={split} disabled={!total} aria-label="Split at playhead (S)"><Scissors size={16} /> Split</Button>
        <Button variant="ghost" size="sm" onClick={remove} disabled={!selected} aria-label="Delete selected clip"><Trash2 size={16} /> Delete</Button>
        <span className="mx-1 h-5 w-px bg-border" />
        {(["video", "audio", "text"] as const).map((k) => <Button key={k} variant="ghost" size="sm" onClick={() => addTrack(k)} aria-label={`Add ${k} track`}><Plus size={14} /> {k}</Button>)}
        <span className="mx-1 h-5 w-px bg-border" />
        <Button variant="ghost" size="sm" onClick={() => setRange("in")} aria-label="Set In marker (I)">In</Button>
        <Button variant="ghost" size="sm" onClick={() => setRange("out")} aria-label="Set Out marker (O)">Out</Button>
        {(rangeIn !== null || rangeOut !== null) && <Button variant="ghost" size="sm" onClick={() => setRange("clear")} aria-label="Clear range">Clear range</Button>}
        <span className="ml-auto flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="sm" aria-label="Zoom out" onClick={() => setPps((p) => Math.max(20, p / 1.4))}><ZoomOut size={16} /></Button>
          <Button variant="ghost" size="sm" aria-label="Zoom in" onClick={() => setPps((p) => Math.min(400, p * 1.4))}><ZoomIn size={16} /></Button>
        </span>
      </div>
      <div ref={body} className="relative min-h-0 flex-1 overflow-auto">
        <div style={{ width: width + HEAD }} className="relative">
          <div className="sticky top-0 z-10 flex h-6 border-b border-border bg-surface text-xs text-text-muted" onPointerDown={scrub}>
            <div style={{ width: HEAD }} className="shrink-0" />
            <div className="relative flex-1">{Array.from({ length: ticks }).map((_, i) => <span key={i} className="absolute top-0 h-full border-l border-border pl-1 leading-6" style={{ left: i * pps }}>{i % Math.max(1, Math.round(80 / pps)) === 0 ? `${i}s` : ""}</span>)}</div>
          </div>
          {tracks.map((t) => (
            <div key={t.id} className={`flex border-b border-border/50 ${t.hidden ? "opacity-50" : ""}`} style={{ height: ROW }}>
              <div style={{ width: HEAD }} className="sticky left-0 z-10 flex shrink-0 flex-col justify-center gap-0.5 bg-surface px-2 text-xs text-text-muted">
                <span className="truncate">{t.name}</span>
                <span className="flex gap-0.5">
                  <button className="rounded-sm p-0.5 hover:bg-surface-hover" aria-pressed={!!t.locked} aria-label={`${t.locked ? "Unlock" : "Lock"} ${t.name}`} onClick={() => toggleTrack(t.id, "locked")}>{t.locked ? <Lock size={13} /> : <Unlock size={13} />}</button>
                  {t.kind !== "audio" && <button className="rounded-sm p-0.5 hover:bg-surface-hover" aria-pressed={!!t.hidden} aria-label={`${t.hidden ? "Show" : "Hide"} ${t.name}`} onClick={() => toggleTrack(t.id, "hidden")}>{t.hidden ? <EyeOff size={13} /> : <Eye size={13} />}</button>}
                  {t.kind !== "text" && <button className="rounded-sm p-0.5 hover:bg-surface-hover" aria-pressed={!!t.muted} aria-label={`${t.muted ? "Unmute" : "Mute"} ${t.name}`} onClick={() => toggleTrack(t.id, "muted")}>{t.muted ? <VolumeX size={13} /> : <Volume2 size={13} />}</button>}
                </span></div>
              <div ref={(el) => { rows.current[t.id] = el; }} className="relative flex-1" onPointerDown={(e) => { if (e.target === e.currentTarget) { select(null); scrub(e); } }}>
                {t.clips.map((c) => {
                  const a = assets.find((x) => x.id === c.assetId); const label = c.kind === "text" ? c.text?.value : a?.name;
                  return (
                    <div key={c.id} role="button" tabIndex={0} aria-pressed={selected === c.id} aria-label={`${c.kind} clip ${label ?? ""}`}
                      onPointerDown={(e) => startMove(e, c, t.id)} onKeyDown={(e) => { if (e.key === "Enter") select(c.id); }}
                      className={`absolute top-1 h-10 cursor-grab touch-none overflow-hidden rounded-sm text-xs active:cursor-grabbing ${color[c.kind]} ${selected === c.id ? "outline outline-2 outline-selection" : ""}`}
                      style={{ left: c.start * pps, width: Math.max(clipLen(c) * pps, 8) }}>
                      {a && a.kind !== "image" && <Wave assetId={a.id} url={a.url} clip={c} pps={pps} />}
                      <span className="pointer-events-none relative block truncate px-3 pt-2 text-text">{label}</span>
                      <span className="absolute inset-y-0 left-0 w-2 cursor-ew-resize bg-black/30 hover:bg-black/50" aria-label="Trim start" onPointerDown={(e) => startTrim(e, c, "in")} />
                      <span className="absolute inset-y-0 right-0 w-2 cursor-ew-resize bg-black/30 hover:bg-black/50" aria-label="Trim end" onPointerDown={(e) => startTrim(e, c, "out")} />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {rangeIn !== null && rangeOut !== null && <div data-testid="range" className="pointer-events-none absolute bottom-0 top-6 z-10 bg-accent/15 border-x border-accent" style={{ left: HEAD + rangeIn * pps, width: (rangeOut - rangeIn) * pps }} />}
          <div className="pointer-events-none absolute bottom-0 top-0 z-20 w-px bg-playhead" style={{ left: HEAD + playhead * pps }}><span className="absolute -left-1.5 top-0 h-3 w-3 rounded-sm bg-playhead" /></div>
        </div>
      </div>
    </section>
  );
}

function Wave({ assetId, url, clip, pps }: { assetId: string; url: string; clip: Clip; pps: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    peaks(assetId, url).then((p) => {
      const cv = ref.current; if (!cv || !live || !p) return; const w = Math.max(8, Math.round(clipLen(clip) * pps)); cv.width = w; cv.height = 40;
      const g = cv.getContext("2d")!; g.clearRect(0, 0, w, 40); g.fillStyle = "rgba(255,255,255,0.35)";
      for (let x = 0; x < w; x++) {
        const s0 = clip.inPoint + (x / pps) * clip.speed, s1 = clip.inPoint + ((x + 1) / pps) * clip.speed; let m = 0;
        for (let i = Math.floor(s0 * BUCKETS_PER_SEC); i <= Math.floor(s1 * BUCKETS_PER_SEC); i++) if (p[i] > m) m = p[i];
        const h = Math.max(1, m * 38); g.fillRect(x, 20 - h / 2, 1, h);
      }
    });
    return () => { live = false; };
  }, [assetId, url, pps, clip.inPoint, clip.outPoint, clip.speed]);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}
