"use client";
import { Diamond, ChevronLeft, ChevronRight } from "lucide-react";
import { useEditor } from "@/lib/store";
import { Aspect, KfProp, clipLen, propAt } from "@/lib/model";
import { loadTextPresets, saveTextPresets } from "@/lib/packs";
import { useState } from "react";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="grid grid-cols-[96px_1fr] items-center gap-2 py-1 text-base"><span className="text-text-muted">{label}</span>{children}</label>;
}
const input = "h-8 w-full rounded-md bg-surface-raised px-2 text-base";

export function Inspector() {
  const { tracks, selected, name, aspect, fps, playhead, patchClip, patchText, commit, setAspect, setName, setKeyframe, removeKeyframe, seek } = useEditor();
  const clip = tracks.flatMap((t) => t.clips).find((c) => c.id === selected);
  const nowT = clip ? playhead - clip.start : 0; const [saved, setSaved] = useState(false);
  const setAdjust = (k: "brightness" | "contrast" | "saturation", v: number) => { if (clip) patchClip(clip.id, { adjust: { ...{ brightness: 1, contrast: 1, saturation: 1 }, ...clip.adjust, [k]: v } }); };

  const anim = (label: string, key: KfProp, min: number, max: number, step: number) => {
    if (!clip) return null; const kfs = clip.kf?.[key] ?? []; const at = kfs.some((k) => Math.abs(k.t - nowT) < 1 / 30);
    const val = propAt(clip, key, playhead);
    const set = (v: number) => { if (kfs.length) setKeyframe(clip.id, key, v); else patchClip(clip.id, { [key]: v }); };
    const jump = (dir: -1 | 1) => { const t = dir < 0 ? [...kfs].reverse().find((k) => k.t < nowT - 1 / 30) : kfs.find((k) => k.t > nowT + 1 / 30); if (t) seek(clip.start + t.t); };
    return (
      <div className="grid grid-cols-[96px_1fr_auto] items-center gap-2 py-1 text-base">
        <span className="text-text-muted">{label}</span>
        <span className="flex items-center gap-2">
          <input type="range" min={min} max={max} step={step} value={val} aria-label={label} className="w-full accent-accent" onPointerDown={commit} onKeyDown={commit} onChange={(e) => set(+e.target.value)} />
          <input type="number" step={step} value={Number(val.toFixed(2))} aria-label={`${label} value`} className="h-8 w-16 rounded-md bg-surface-raised px-1 text-base" onFocus={commit} onChange={(e) => set(+e.target.value)} />
        </span>
        <span className="flex items-center">
          <button className="rounded-sm p-1 text-text-muted hover:bg-surface-hover disabled:opacity-30" disabled={!kfs.length} aria-label={`Previous ${label} keyframe`} onClick={() => jump(-1)}><ChevronLeft size={14} /></button>
          <button className={`rounded-sm p-1 hover:bg-surface-hover ${at ? "text-accent" : "text-text-muted"}`} aria-pressed={at} aria-label={at ? `Remove ${label} keyframe` : `Add ${label} keyframe`} onClick={() => (at ? removeKeyframe(clip.id, key) : (commit(), setKeyframe(clip.id, key, val)))}><Diamond size={14} fill={at ? "currentColor" : "none"} /></button>
          <button className="rounded-sm p-1 text-text-muted hover:bg-surface-hover disabled:opacity-30" disabled={!kfs.length} aria-label={`Next ${label} keyframe`} onClick={() => jump(1)}><ChevronRight size={14} /></button>
        </span>
      </div>);
  };
  const plain = (label: string, get: number, min: number, max: number, step: number, set: (v: number) => void) => (
    <Field label={label}><span className="flex items-center gap-2">
      <input type="range" min={min} max={max} step={step} value={get} aria-label={label} className="w-full accent-accent" onPointerDown={commit} onKeyDown={commit} onChange={(e) => set(+e.target.value)} />
      <input type="number" step={step} value={Number(get.toFixed(2))} aria-label={`${label} value`} className="h-8 w-16 rounded-md bg-surface-raised px-1 text-base" onFocus={commit} onChange={(e) => set(+e.target.value)} />
    </span></Field>);

  return (
    <section aria-label="Inspector" className="min-h-0 overflow-auto rounded-lg bg-surface p-4">
      {!clip ? (<>
        <h2 className="mb-2 text-md font-medium">Project</h2>
        <Field label="Name"><input aria-label="Project name" className={input} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Aspect ratio"><select aria-label="Aspect ratio" className={input} value={aspect} onChange={(e) => setAspect(e.target.value as Aspect)}>{["16:9", "9:16", "1:1"].map((a) => <option key={a}>{a}</option>)}</select></Field>
        <Field label="Frame rate"><span className="text-text-muted">{fps} fps</span></Field>
        <p className="mt-3 text-sm text-text-muted">Select a clip to edit it.</p>
      </>) : (<>
        <h2 className="mb-1 text-md font-medium capitalize">{clip.kind} clip</h2>
        <p className="mb-2 text-sm text-text-muted">Starts {clip.start.toFixed(2)}s · lasts {clipLen(clip).toFixed(2)}s</p>
        {clip.kind === "text" && clip.text && (<>
          <Field label="Text"><textarea aria-label="Text content" className={`${input} h-20 py-1`} value={clip.text.value} onFocus={commit} onChange={(e) => patchText(clip.id, { value: e.target.value })} /></Field>
          <Field label="Size"><input type="number" aria-label="Text size" min={8} max={300} className={input} value={clip.text.size} onFocus={commit} onChange={(e) => patchText(clip.id, { size: +e.target.value })} /></Field>
          <Field label="Colour"><input type="color" aria-label="Text colour" className="h-8 w-16 rounded-md bg-surface-raised" value={clip.text.color} onFocus={commit} onChange={(e) => patchText(clip.id, { color: e.target.value })} /></Field>
          <Field label="Bold"><input type="checkbox" checked={clip.text.bold} onChange={(e) => { commit(); patchText(clip.id, { bold: e.target.checked }); }} /></Field>
          <Field label="Preset"><button className="h-8 rounded-md bg-surface-raised px-3 text-base hover:bg-surface-hover" onClick={() => { const t = clip.text!; saveTextPresets([...loadTextPresets(), { name: `Style ${loadTextPresets().length + 1}`, size: t.size, color: t.color, bold: t.bold }]); setSaved(true); setTimeout(() => setSaved(false), 1500); window.dispatchEvent(new Event("trimyard-presets")); }}>{saved ? "Saved to Text tab" : "Save as preset"}</button></Field>
        </>)}
        {clip.kind !== "audio" && (<>
          <h3 className="mb-1 mt-3 text-sm font-medium text-text-muted">Animation (diamond adds a keyframe at the playhead)</h3>
          {anim("Scale", "scale", 0.1, 3, 0.01)}{anim("Position X", "x", -1, 1, 0.01)}{anim("Position Y", "y", -1, 1, 0.01)}{anim("Rotate", "rotate", -180, 180, 1)}{anim("Opacity", "opacity", 0, 1, 0.01)}
          <h3 className="mb-1 mt-3 text-sm font-medium text-text-muted">Look</h3>
          <Field label="Filter"><span className="flex items-center gap-2"><span className="truncate text-text-muted">{clip.filter ? "On" : "None"}</span>{clip.filter && <button className="text-accent" onClick={() => { commit(); patchClip(clip.id, { filter: undefined }); }}>Clear</button>}</span></Field>
          <Field label="Effect"><span className="flex items-center gap-2"><span className="text-text-muted capitalize">{clip.effect?.type ?? "None"}</span>{clip.effect && <button className="text-accent" onClick={() => { commit(); patchClip(clip.id, { effect: undefined }); }}>Clear</button>}</span></Field>
          <Field label="Intro"><span className="flex items-center gap-2"><span className="text-text-muted capitalize">{clip.intro?.type ?? "None"}</span>{clip.intro && <button className="text-accent" onClick={() => { commit(); patchClip(clip.id, { intro: undefined }); }}>Clear</button>}</span></Field>
          {clip.kind === "video" && (<>
            {plain("Brightness", clip.adjust?.brightness ?? 1, 0.2, 2, 0.01, (v) => setAdjust("brightness", v))}
            {plain("Contrast", clip.adjust?.contrast ?? 1, 0.2, 2, 0.01, (v) => setAdjust("contrast", v))}
            {plain("Saturation", clip.adjust?.saturation ?? 1, 0, 3, 0.01, (v) => setAdjust("saturation", v))}
          </>)}
        </>)}
        {clip.kind !== "text" && (<>
          <h3 className="mb-1 mt-3 text-sm font-medium text-text-muted">Sound and speed</h3>
          {plain("Volume", clip.volume, 0, 1.5, 0.01, (v) => patchClip(clip.id, { volume: v }))}
          {plain("Speed", clip.speed, 0.25, 4, 0.05, (v) => patchClip(clip.id, { speed: v }))}
        </>)}
        {clip.kind !== "text" && <>{plain("Fade in", clip.fadeIn, 0, 5, 0.1, (v) => patchClip(clip.id, { fadeIn: v }))}{plain("Fade out", clip.fadeOut, 0, 5, 0.1, (v) => patchClip(clip.id, { fadeOut: v }))}</>}
      </>)}
    </section>
  );
}
