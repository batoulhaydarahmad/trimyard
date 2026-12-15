"use client";
import { useEffect, useRef } from "react";
import { Play, Pause } from "lucide-react";
import { useEditor } from "@/lib/store";
import { canvasSize, isActive, projectLen, sourceTime, fadeGain, Clip } from "@/lib/model";
import { drawFrame } from "@/lib/render";
import { mediaFor, imageFor, pauseAll, pruneMedia } from "@/lib/media";
import { Button } from "./ui";

export const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}:${String(Math.floor((s % 1) * 30)).padStart(2, "0")}`;

export function Preview() {
  const { tracks, assets, aspect, playhead, playing, rev, setPlaying, seek } = useEditor();
  const canvas = useRef<HTMLCanvasElement>(null);
  const total = projectLen(tracks); const [W, H] = canvasSize(aspect, 540);
  const source = () => { const st = useEditor.getState(); return { assets: st.assets, video: (c: Clip) => mediaFor(c, st.assets) as HTMLVideoElement | null, image: (a: import("@/lib/model").Asset) => imageFor(a, () => draw()) }; };

  function draw() {
    const c = canvas.current; if (!c) return; const st = useEditor.getState(); const [w, h] = canvasSize(st.aspect, 540);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    drawFrame(c.getContext("2d")!, w, h, st.tracks, st.playhead, source());
  }

  useEffect(() => { pruneMedia(new Set(tracks.flatMap((t) => t.clips.map((c) => c.id)))); }, [tracks]);

  // Paused: seek every active video clip to the playhead, then draw.
  useEffect(() => {
    if (playing) return; let cancelled = false; pauseAll();
    (async () => {
      const waits: Promise<void>[] = [];
      for (const t of tracks) if (!t.hidden) for (const c of t.clips) if (c.kind === "video" && isActive(c, playhead)) {
        const v = mediaFor(c, assets); if (!v) continue; const target = sourceTime(c, playhead);
        const ready = v.readyState >= 1 ? Promise.resolve() : new Promise<void>((r) => v.addEventListener("loadedmetadata", () => r(), { once: true }));
        waits.push(ready.then(() => new Promise<void>((r) => { if (Math.abs(v.currentTime - target) < 0.02 && v.readyState >= 2) return r(); v.addEventListener("seeked", () => r(), { once: true }); v.currentTime = target; })));
      }
      await Promise.all(waits); if (!cancelled) draw();
    })();
    return () => { cancelled = true; };
  }, [playhead, playing, rev, assets, aspect]); // eslint-disable-line react-hooks/exhaustive-deps

  // Playing: playhead follows a clock; media elements are started, synced and stopped per clip.
  useEffect(() => {
    if (!playing) return; let raf = 0; let last = performance.now();
    const tick = (now: number) => {
      const st = useEditor.getState(); const t = st.playhead; const end = projectLen(st.tracks);
      if (t >= end) { pauseAll(); setPlaying(false); return; }
      for (const tr of st.tracks) for (const c of tr.clips) {
        if (c.kind === "text") continue; const el = mediaFor(c, st.assets); if (!el) continue;
        if (isActive(c, t)) {
          const want = sourceTime(c, t); el.playbackRate = c.speed || 1; el.volume = tr.muted ? 0 : Math.min(1, Math.max(0, c.volume * fadeGain(c, t)));
          if (el.paused) { el.currentTime = want; el.play().catch(() => {}); } else if (Math.abs(el.currentTime - want) > 0.3) el.currentTime = want;
        } else if (!el.paused) el.pause();
      }
      seek(t + (now - last) / 1000); last = now; draw(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); pauseAll(); };
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section aria-label="Player" className="flex min-h-0 flex-col rounded-lg bg-surface">
      <header className="px-4 py-3 text-md font-medium">Player</header>
      <div className="flex min-h-0 flex-1 items-center justify-center bg-bg px-4">
        <canvas ref={canvas} width={W} height={H} className="max-h-full max-w-full rounded-sm bg-black" aria-label="Preview of the timeline" />
      </div>
      <div className="flex items-center gap-3 px-4 py-3 text-sm text-text-muted">
        <Button variant="ghost" size="sm" disabled={!total} onClick={() => { if (!playing && playhead >= total - 0.05) seek(0); setPlaying(!playing); }} aria-label={playing ? "Pause" : "Play"}>{playing ? <Pause size={16} /> : <Play size={16} />}</Button>
        <span className="font-mono tabular-nums"><span className="text-accent">{fmt(playhead)}</span> / {fmt(total)}</span>
      </div>
    </section>
  );
}
