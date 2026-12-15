import { Asset, Clip } from "./model";
const els = new Map<string, HTMLMediaElement>();
const imgs = new Map<string, HTMLImageElement>();
export function mediaFor(c: Clip, assets: Asset[]): HTMLMediaElement | null {
  if (!c.assetId) return null; let e = els.get(c.id);
  if (!e) {
    const a = assets.find((x) => x.id === c.assetId); if (!a || a.kind === "image") return null;
    e = c.kind === "video" ? document.createElement("video") : new Audio(); e.src = a.url; e.preload = "auto";
    if (e instanceof HTMLVideoElement) e.playsInline = true; els.set(c.id, e);
  }
  return e;
}
export function imageFor(a: Asset, onLoad?: () => void): HTMLImageElement {
  let im = imgs.get(a.id); if (!im) { im = new Image(); im.onload = () => onLoad?.(); im.src = a.url; imgs.set(a.id, im); } return im;
}
export function pruneMedia(live: Set<string>) { els.forEach((e, id) => { if (!live.has(id)) { e.pause(); e.removeAttribute("src"); els.delete(id); } }); }
export function pauseAll() { els.forEach((e) => e.pause()); }
