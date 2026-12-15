import { create } from "zustand";
import { Aspect, Asset, Clip, Track, TrackKind, KfProp, clipEnd, clipLen, isActive, projectLen, propAt } from "./model";

export const uid = () => Math.random().toString(36).slice(2, 10);
type Snap = { tracks: Track[]; selected: string | null };
const mkTrack = (kind: TrackKind, n: number): Track => ({ id: uid(), kind, name: `${kind[0].toUpperCase()}${kind.slice(1)} ${n}`, clips: [] });
const baseClip = (kind: TrackKind): Omit<Clip, "id" | "start" | "inPoint" | "outPoint"> => ({ kind, speed: 1, fadeIn: 0, fadeOut: 0, volume: 1, opacity: 1, scale: 1, x: 0, y: 0, rotate: 0 });

type State = {
  projectId: string | null; name: string; aspect: Aspect; fps: number;
  assets: Asset[]; tracks: Track[]; selected: string | null;
  playhead: number; playing: boolean; rangeIn: number | null; rangeOut: number | null; setRange: (edge: "in" | "out" | "clear") => void; past: Snap[]; future: Snap[]; rev: number;
  load: (p: { id: string; name: string; aspect: Aspect; fps: number; tracks: Track[] }, assets: Asset[]) => void;
  setName: (n: string) => void; setAspect: (a: Aspect) => void;
  addAsset: (a: Omit<Asset, "id">) => Asset;
  setAssetUrl: (id: string, url: string) => void;
  addAssetToTimeline: (assetId: string) => void;
  addText: (style?: import("./model").TextStyle) => void; addTrack: (k: TrackKind) => void; addCues: (cues: { start: number; end: number; text: string }[]) => void;
  toggleTrack: (id: string, flag: "locked" | "hidden" | "muted") => void;
  setKeyframe: (id: string, prop: KfProp, v: number) => void; removeKeyframe: (id: string, prop: KfProp) => void;
  select: (id: string | null) => void; seek: (t: number) => void; setPlaying: (p: boolean) => void;
  split: () => void; remove: () => void;
  patchClip: (id: string, patch: Partial<Clip>) => void;
  patchText: (id: string, patch: Partial<NonNullable<Clip["text"]>>) => void;
  moveClip: (id: string, start: number, trackId: string) => void;
  trim: (id: string, edge: "in" | "out", t: number) => void;
  commit: () => void; undo: () => void; redo: () => void;
};

export const useEditor = create<State>((set, get) => {
  const snap = (): Snap => ({ tracks: get().tracks, selected: get().selected });
  const push = () => set((s) => ({ past: [...s.past.slice(-99), snap()], future: [] }));
  const mapClips = (fn: (c: Clip, t: Track) => Clip) => set((s) => ({ tracks: s.tracks.map((t) => ({ ...t, clips: t.clips.map((c) => fn(c, t)) })), rev: s.rev + 1 }));
  const find = (id: string | null) => { for (const t of get().tracks) for (const c of t.clips) if (c.id === id) return { track: t, clip: c }; return null; };
  const place = (kind: TrackKind, make: (start: number) => Clip) => {
    const { tracks, playhead } = get();
    let track = tracks.find((t) => t.kind === kind);
    if (!track) { track = mkTrack(kind, 1); set((s) => ({ tracks: [...s.tracks, track!] })); } // a loaded project may lack this kind of track
    const probe = make(playhead);
    const clash = track.clips.some((o) => probe.start < clipEnd(o) && clipEnd(probe) > o.start);
    const start = clash ? track.clips.reduce((m, o) => Math.max(m, clipEnd(o)), 0) : playhead;
    const clip = make(start);
    push();
    set((s) => ({ tracks: s.tracks.map((t) => (t.id === track!.id ? { ...t, clips: [...t.clips, clip] } : t)), selected: clip.id, rev: s.rev + 1 }));
  };
  return {
    projectId: null, name: "Untitled", aspect: "16:9", fps: 30, assets: [], selected: null, playhead: 0, playing: false, rangeIn: null, rangeOut: null, past: [], future: [], rev: 0,
    tracks: [mkTrack("text", 1), mkTrack("video", 1), mkTrack("audio", 1)],
    load: (p, assets) => set({ projectId: p.id, name: p.name, aspect: p.aspect, fps: p.fps, tracks: p.tracks, assets, selected: null, playhead: 0, playing: false, rangeIn: null, rangeOut: null, past: [], future: [], rev: 0 }),
    setRange: (edge) => set((s) => edge === "clear" ? { rangeIn: null, rangeOut: null } : edge === "in" ? { rangeIn: s.playhead, rangeOut: s.rangeOut !== null && s.rangeOut <= s.playhead ? null : s.rangeOut } : { rangeOut: s.playhead, rangeIn: s.rangeIn !== null && s.rangeIn >= s.playhead ? null : s.rangeIn }),
    setName: (name) => set((s) => ({ name, rev: s.rev + 1 })),
    setAspect: (aspect) => { push(); set((s) => ({ aspect, rev: s.rev + 1 })); },
    setAssetUrl: (id, url) => set((s) => ({ assets: s.assets.map((a) => (a.id === id ? { ...a, url, missing: false } : a)) })),
    addAsset: (a) => { const asset = { ...a, id: uid() }; set((s) => ({ assets: [...s.assets, asset], rev: s.rev + 1 })); return asset; },
    addAssetToTimeline: (assetId) => {
      const a = get().assets.find((x) => x.id === assetId); if (!a) return;
      const kind: TrackKind = a.kind === "audio" ? "audio" : "video";
      place(kind, (start) => ({ ...baseClip(kind), id: uid(), assetId, start, inPoint: 0, outPoint: a.duration }));
    },
    addText: (style) => place("text", (start) => ({ ...baseClip("text"), id: uid(), start, inPoint: 0, outPoint: 3, text: style ?? { value: "Your text", size: 48, color: "#ffffff", bold: true } })),
    addCues: (cues) => {
      if (!cues.length) return; const track = get().tracks.find((t) => t.kind === "text")!; push();
      const made = cues.map((q) => ({ ...baseClip("text"), id: uid(), start: q.start, inPoint: 0, outPoint: Math.max(0.2, q.end - q.start), y: 0.36, text: { value: q.text, size: 36, color: "#ffffff", bold: true } }));
      set((s) => ({ tracks: s.tracks.map((t) => (t.id === track.id ? { ...t, clips: [...t.clips, ...made] } : t)), rev: s.rev + 1 }));
    },
    toggleTrack: (id, flag) => { push(); set((s) => ({ tracks: s.tracks.map((t) => (t.id === id ? { ...t, [flag]: !t[flag] } : t)), rev: s.rev + 1 })); },
    setKeyframe: (id, prop, v) => {
      const { playhead } = get();
      mapClips((c) => { if (c.id !== id) return c; const lt = Math.max(0, playhead - c.start); const list = [...(c.kf?.[prop] ?? [])].filter((k) => Math.abs(k.t - lt) > 1 / 60);
        list.push({ t: lt, v }); list.sort((a, b) => a.t - b.t); return { ...c, kf: { ...c.kf, [prop]: list } }; });
    },
    removeKeyframe: (id, prop) => {
      const { playhead } = get(); push();
      mapClips((c) => { if (c.id !== id) return c; const lt = playhead - c.start; const list = (c.kf?.[prop] ?? []).filter((k) => Math.abs(k.t - lt) > 1 / 30); const kf = { ...c.kf, [prop]: list }; if (!list.length) delete kf[prop]; return { ...c, kf }; });
    },
    addTrack: (kind) => { push(); set((s) => { const n = s.tracks.filter((t) => t.kind === kind).length + 1; const nt = mkTrack(kind, n);
      const idx = kind === "text" ? 0 : kind === "video" ? s.tracks.findIndex((t) => t.kind === "video") : s.tracks.length; const next = [...s.tracks]; next.splice(idx < 0 ? 0 : idx, 0, nt); return { tracks: next, rev: s.rev + 1 }; }); },
    select: (id) => set({ selected: id }),
    seek: (t) => set((s) => ({ playhead: Math.max(0, Math.min(t, Math.max(projectLen(s.tracks), 0))) })),
    setPlaying: (playing) => set({ playing }),
    split: () => {
      const { tracks, playhead, selected } = get();
      let hit = find(selected); if (!hit || !isActive(hit.clip, playhead) || hit.track.locked) { hit = null; for (const t of tracks) if (!t.locked) for (const c of t.clips) if (!hit && isActive(c, playhead)) hit = { track: t, clip: c }; }
      if (!hit) return; const { clip, track } = hit; const local = playhead - clip.start;
      if (local < 0.05 || local > clipLen(clip) - 0.05) return;
      push();
      const cut = clip.inPoint + local * (clip.speed || 1);
      const a: Clip = { ...clip, outPoint: cut, fadeOut: 0 };
      const b: Clip = { ...clip, id: uid(), start: playhead, inPoint: cut, fadeIn: 0, intro: undefined };
      set((s) => ({ tracks: s.tracks.map((t) => t.id !== track.id ? t : { ...t, clips: t.clips.flatMap((c) => (c.id === clip.id ? [a, b] : [c])) }), selected: b.id, rev: s.rev + 1 }));
    },
    remove: () => { const id = get().selected; if (!id || find(id)?.track.locked) return; push(); set((s) => ({ tracks: s.tracks.map((t) => ({ ...t, clips: t.clips.filter((c) => c.id !== id) })), selected: null, rev: s.rev + 1 })); },
    patchClip: (id, patch) => mapClips((c) => (c.id === id ? { ...c, ...patch } : c)),
    patchText: (id, patch) => mapClips((c) => (c.id === id && c.text ? { ...c, text: { ...c.text, ...patch } } : c)),
    moveClip: (id, start, trackId) => set((s) => {
      const hit = find(id); if (!hit) return {};
      const dest = s.tracks.find((t) => t.id === trackId && t.kind === hit.clip.kind) ?? hit.track;
      const moved = { ...hit.clip, start: Math.max(0, start) };
      return { tracks: s.tracks.map((t) => { const rest = t.clips.filter((c) => c.id !== id); return t.id === dest.id ? { ...t, clips: [...rest, moved] } : { ...t, clips: rest }; }), rev: s.rev + 1 };
    }),
    trim: (id, edge, t) => mapClips((c) => {
      if (c.id !== id) return c;
      const a = c.assetId ? get().assets.find((x) => x.id === c.assetId) : null; const sp = c.speed || 1;
      const media = !!a && a.kind !== "image"; const maxOut = media ? a!.duration : Infinity;
      if (edge === "in") {
        const lo = media ? c.start - c.inPoint / sp : 0; const nt = Math.min(Math.max(t, lo), clipEnd(c) - 0.1);
        return media ? { ...c, start: nt, inPoint: c.inPoint + (nt - c.start) * sp } : { ...c, start: nt, inPoint: 0, outPoint: (clipEnd(c) - nt) * sp };
      }
      return { ...c, outPoint: Math.min(maxOut, Math.max(c.inPoint + 0.1 * sp, c.inPoint + (t - c.start) * sp)) };
    }),
    commit: push,
    undo: () => { const p = get().past.at(-1); if (!p) return; set((s) => ({ ...p, past: s.past.slice(0, -1), future: [snap(), ...s.future], rev: s.rev + 1 })); },
    redo: () => { const f = get().future[0]; if (!f) return; set((s) => ({ ...f, future: s.future.slice(1), past: [...s.past, snap()], rev: s.rev + 1 })); },
  };
});
