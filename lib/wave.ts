const cache = new Map<string, Promise<Float32Array | null>>();
export const BUCKETS_PER_SEC = 50;
/** Peak levels (0..1) of an audio file, 50 per second. Null when the file has no audio. */
export function peaks(key: string, url: string): Promise<Float32Array | null> {
  let p = cache.get(key);
  if (!p) p = (async () => {
    try {
      const buf = await (await fetch(url)).arrayBuffer();
      const a = await new OfflineAudioContext(1, 1, 22050).decodeAudioData(buf); const d = a.getChannelData(0);
      const per = Math.floor(a.sampleRate / BUCKETS_PER_SEC); const out = new Float32Array(Math.ceil(d.length / per));
      for (let i = 0; i < out.length; i++) { let m = 0; const end = Math.min(d.length, (i + 1) * per); for (let k = i * per; k < end; k++) { const v = Math.abs(d[k]); if (v > m) m = v; } out[i] = m; }
      return out;
    } catch { return null; }
  })();
  cache.set(key, p); return p;
}
