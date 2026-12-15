import { Muxer, ArrayBufferTarget } from "mp4-muxer";
import { Asset, Clip, Track, Aspect, canvasSize, clipEnd, clipLen, isActive, projectLen, sourceTime } from "./model";
import { drawFrame } from "./render";

export type ExportOptions = { aspect: Aspect; shortSide: number; fps: number; bitrate: number; range?: [number, number]; onProgress: (p: number) => void; signal: AbortSignal };

function seekTo(v: HTMLVideoElement, t: number) {
  return new Promise<void>((resolve) => {
    if (Math.abs(v.currentTime - t) < 1e-3 && v.readyState >= 2) return resolve();
    const done = () => { v.removeEventListener("seeked", done); resolve(); };
    v.addEventListener("seeked", done); v.currentTime = t;
  });
}

async function pickVideoCodec(w: number, h: number, bitrate: number, fps: number) {
  for (const c of [{ codec: "avc1.640028", mux: "avc" as const }, { codec: "vp09.00.40.08", mux: "vp9" as const }]) {
    if ((await VideoEncoder.isConfigSupported({ codec: c.codec, width: w, height: h, bitrate, framerate: fps })).supported) return c;
  }
  throw new Error("No supported video encoder in this browser.");
}

const RATE = 48000;
/** Mixes every video and audio clip into one stereo buffer, or null when nothing has sound. */
async function mixAudio(tracks: Track[], assets: Asset[], total: number, r0 = 0, r1 = total): Promise<AudioBuffer | null> {
  const clips = tracks.filter((t) => !t.muted).flatMap((t) => t.clips).filter((c) => (c.kind === "video" || c.kind === "audio") && c.assetId && c.volume > 0 && assets.find((a) => a.id === c.assetId)?.kind !== "image");
  if (!clips.length) return null;
  const off = new OfflineAudioContext(2, Math.ceil(total * RATE), RATE);
  const decoded = new Map<string, AudioBuffer | null>(); let any = false;
  for (const c of clips) {
    if (!decoded.has(c.assetId!)) {
      const a = assets.find((x) => x.id === c.assetId)!;
      try { const buf = await (await fetch(a.url)).arrayBuffer(); decoded.set(a.id, await new OfflineAudioContext(2, 1, RATE).decodeAudioData(buf)); }
      catch { decoded.set(a.id, null); } // no audio stream in this file
    }
    const b = decoded.get(c.assetId!); if (!b) continue;
    const src = off.createBufferSource(); src.buffer = b; src.playbackRate.value = c.speed || 1; const g = off.createGain(); const len = clipLen(c), end = clipEnd(c);
    g.gain.setValueAtTime(c.fadeIn > 0 ? 0 : c.volume, c.start);
    if (c.fadeIn > 0) g.gain.linearRampToValueAtTime(c.volume, c.start + c.fadeIn);
    if (c.fadeOut > 0) { g.gain.setValueAtTime(c.volume, Math.max(c.start + c.fadeIn, end - c.fadeOut)); g.gain.linearRampToValueAtTime(0, end); }
    src.connect(g).connect(off.destination); src.start(c.start, c.inPoint, len * (c.speed || 1)); any = true;
  }
  if (!any) return null;
  const all = await off.startRendering(); if (r0 === 0 && r1 >= total) return all;
  const a = Math.floor(r0 * RATE), b = Math.min(all.length, Math.ceil(r1 * RATE)); const out = new AudioBuffer({ length: Math.max(1, b - a), numberOfChannels: all.numberOfChannels, sampleRate: RATE });
  for (let k = 0; k < all.numberOfChannels; k++) out.copyToChannel(all.getChannelData(k).subarray(a, b), k); return out;
}

async function pickAudioCodec(ch: number) {
  for (const c of [{ codec: "mp4a.40.2", mux: "aac" as const }, { codec: "opus", mux: "opus" as const }]) {
    if ((await AudioEncoder.isConfigSupported({ codec: c.codec, numberOfChannels: ch, sampleRate: RATE, bitrate: 128000 })).supported) return c;
  }
  return null;
}

export async function exportMp4(tracks: Track[], assets: Asset[], o: ExportOptions): Promise<Blob> {
  const full = projectLen(tracks);
  if (full <= 0) throw new Error("Nothing to export.");
  const r0 = o.range ? Math.max(0, Math.min(o.range[0], full)) : 0; const r1 = o.range ? Math.max(r0, Math.min(o.range[1], full)) : full;
  if (r1 - r0 < 0.1) throw new Error("The marked range is too short to export.");
  const total = r1 - r0;
  const [W, H] = canvasSize(o.aspect, o.shortSide);
  const vcodec = await pickVideoCodec(W, H, o.bitrate, o.fps);
  const mix = await mixAudio(tracks, assets, full, r0, r1);
  const acodec = mix ? await pickAudioCodec(mix.numberOfChannels) : null;
  const muxer = new Muxer({
    target: new ArrayBufferTarget(), fastStart: "in-memory",
    video: { codec: vcodec.mux, width: W, height: H },
    ...(mix && acodec ? { audio: { codec: acodec.mux, numberOfChannels: mix.numberOfChannels, sampleRate: RATE } } : {}),
  });
  let encError: unknown = null;
  const venc = new VideoEncoder({ output: (ch, m) => muxer.addVideoChunk(ch, m), error: (e) => (encError = e) });
  venc.configure({ codec: vcodec.codec, width: W, height: H, bitrate: o.bitrate, framerate: o.fps });
  let aenc: AudioEncoder | null = null;
  if (mix && acodec) {
    aenc = new AudioEncoder({ output: (ch, m) => muxer.addAudioChunk(ch, m), error: (e) => (encError = e) });
    aenc.configure({ codec: acodec.codec, numberOfChannels: mix.numberOfChannels, sampleRate: RATE, bitrate: 128000 });
  }

  const videos = new Map<string, HTMLVideoElement>(); const images = new Map<string, HTMLImageElement>();
  for (const a of assets) if (a.kind === "image" && tracks.some((t) => t.clips.some((c) => c.assetId === a.id))) {
    const im = new Image(); im.src = a.url; await im.decode().catch(() => {}); images.set(a.id, im);
  }
  for (const c of tracks.flatMap((t) => t.clips)) if (c.kind === "video" && c.assetId && assets.find((x) => x.id === c.assetId)?.kind === "video") {
    const a = assets.find((x) => x.id === c.assetId)!; const v = document.createElement("video"); v.src = a.url; v.muted = true; v.preload = "auto"; v.playsInline = true;
    await new Promise<void>((res, rej) => { v.onloadeddata = () => res(); v.onerror = () => rej(new Error("Could not read " + a.name)); });
    videos.set(c.id, v);
  }
  const canvas = new OffscreenCanvas(W, H); const ctx = canvas.getContext("2d")!;
  const frames = Math.max(1, Math.round(total * o.fps));
  try {
    for (let i = 0; i < frames; i++) {
      if (o.signal.aborted) throw new DOMException("Export cancelled", "AbortError");
      if (encError) throw encError;
      const t = r0 + Math.min(i / o.fps, total - 1e-6);
      for (const tr of tracks) if (!tr.hidden) for (const c of tr.clips) if (c.kind === "video" && isActive(c, t) && videos.has(c.id)) await seekTo(videos.get(c.id)!, sourceTime(c, t));
      drawFrame(ctx, W, H, tracks, t, { assets, video: (c: Clip) => videos.get(c.id) ?? null, image: (a) => images.get(a.id) ?? null });
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i / o.fps) * 1e6), duration: Math.round(1e6 / o.fps) });
      while (venc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 4));
      venc.encode(frame, { keyFrame: i % (o.fps * 2) === 0 }); frame.close();
      o.onProgress(((i + 1) / frames) * 0.95);
    }
    if (mix && aenc) {
      const step = RATE / 10; const ch = mix.numberOfChannels;
      for (let off = 0; off < mix.length; off += step) {
        const n = Math.min(step, mix.length - off); const data = new Float32Array(n * ch);
        for (let k = 0; k < ch; k++) data.set(mix.getChannelData(k).subarray(off, off + n), k * n);
        const ad = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: n, numberOfChannels: ch, timestamp: Math.round((off / RATE) * 1e6), data });
        aenc.encode(ad); ad.close();
      }
      await aenc.flush();
    }
    await venc.flush(); muxer.finalize(); o.onProgress(1);
    return new Blob([(muxer.target as ArrayBufferTarget).buffer], { type: "video/mp4" });
  } finally { venc.close(); aenc?.close(); videos.forEach((v) => { v.removeAttribute("src"); v.load(); }); }
}
