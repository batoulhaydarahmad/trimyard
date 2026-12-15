import { Track, Clip, Asset, isActive, propAt, fadeGain } from "./model";

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Source = { video: (c: Clip) => HTMLVideoElement | null; image: (a: Asset) => HTMLImageElement | null; assets: Asset[] };

function filterString(c: Clip) {
  const a = c.adjust; const parts: string[] = [];
  if (a && (a.brightness !== 1 || a.contrast !== 1 || a.saturation !== 1)) parts.push(`brightness(${a.brightness}) contrast(${a.contrast}) saturate(${a.saturation})`);
  if (c.filter) parts.push(c.filter);
  return parts.join(" ") || "none";
}

/** Draws the composite frame at time t. The first track in the list is in front. */
export function drawFrame(ctx: Ctx, W: number, H: number, tracks: Track[], t: number, src: Source) {
  ctx.globalAlpha = 1; ctx.filter = "none"; ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  for (let i = tracks.length - 1; i >= 0; i--) {
    if (tracks[i].hidden) continue;
    for (const c of tracks[i].clips) {
      if (!isActive(c, t)) continue;
      const lt = t - c.start; const fade = c.kind === "audio" ? 1 : fadeGain(c, t);
      let alpha = propAt(c, "opacity", t) * fade; let scale = propAt(c, "scale", t); let dx = propAt(c, "x", t) * W; let dy = propAt(c, "y", t) * H;
      const rot = propAt(c, "rotate", t);
      ctx.save();
      const it = c.intro;
      if (it && lt < it.dur) {
        const p = Math.max(0, lt / it.dur), e = 1 - Math.pow(1 - p, 3);
        if (it.type === "fade") alpha *= e; else if (it.type === "slide") dx -= (1 - e) * W * 0.5;
        else if (it.type === "zoom") { scale *= 0.5 + 0.5 * e; alpha *= e; } else if (it.type === "wipe") { ctx.beginPath(); ctx.rect(0, 0, W * e, H); ctx.clip(); }
      }
      const fx = c.effect;
      if (fx?.type === "shake") { dx += Math.sin(t * 60) * fx.amount * W; dy += Math.cos(t * 47) * fx.amount * H; }
      if (fx?.type === "flicker") alpha *= 1 - fx.amount * (0.5 + 0.5 * Math.sin(t * 40));
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha)); ctx.translate(W / 2 + dx, H / 2 + dy); ctx.rotate((rot * Math.PI) / 180);
      let f = filterString(c); if (fx?.type === "blur") f = `${f === "none" ? "" : f + " "}blur(${(fx.amount * H) / 720}px)`; ctx.filter = f;
      let box: [number, number] | null = null;
      if (c.kind === "video") {
        const v = src.video(c);
        if (v && v.readyState >= 2 && v.videoWidth) { const s = Math.min(W / v.videoWidth, H / v.videoHeight) * scale; box = [v.videoWidth * s, v.videoHeight * s]; ctx.drawImage(v, -box[0] / 2, -box[1] / 2, box[0], box[1]); }
        else if (c.assetId) {
          const a = src.assets.find((x) => x.id === c.assetId);
          if (a?.kind === "image") { const im = src.image(a); if (im && im.naturalWidth) { const s = Math.min(W / im.naturalWidth, H / im.naturalHeight) * scale * 0.5; box = [im.naturalWidth * s, im.naturalHeight * s]; ctx.drawImage(im, -box[0] / 2, -box[1] / 2, box[0], box[1]); } }
        }
      } else if (c.kind === "text" && c.text) {
        const px = ((c.text.size * H) / 720) * scale; ctx.font = `${c.text.bold ? 700 : 500} ${px}px Inter, system-ui, sans-serif`;
        ctx.fillStyle = c.text.color; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const lines = c.text.value.split("\n"); lines.forEach((ln, k) => ctx.fillText(ln, 0, (k - (lines.length - 1) / 2) * px * 1.2));
      }
      if (fx?.type === "vignette" && box) {
        const r = Math.hypot(box[0], box[1]) / 2; const g = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r);
        g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${fx.amount})`); ctx.filter = "none"; ctx.fillStyle = g; ctx.fillRect(-box[0] / 2, -box[1] / 2, box[0], box[1]);
      }
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1; ctx.filter = "none";
}
