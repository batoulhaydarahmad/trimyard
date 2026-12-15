export type Aspect = "16:9" | "9:16" | "1:1";
export type TrackKind = "video" | "audio" | "text";
export type AssetKind = "video" | "audio" | "image";
export type Asset = { id: string; name: string; url: string; duration: number; width: number; height: number; kind: AssetKind; src?: string; missing?: boolean };
export type TextStyle = { value: string; size: number; color: string; bold: boolean };
export type KfProp = "scale" | "x" | "y" | "rotate" | "opacity";
export type Keyframe = { t: number; v: number }; // t = seconds from the clip's start on the timeline
export type Effect = { type: "blur" | "vignette" | "shake" | "flicker"; amount: number };
export type Intro = { type: "fade" | "slide" | "zoom" | "wipe"; dur: number };
export type Adjust = { brightness: number; contrast: number; saturation: number };
export type Clip = {
  id: string; kind: TrackKind; assetId?: string;
  start: number; inPoint: number; outPoint: number; // timeline seconds; source seconds
  speed: number; fadeIn: number; fadeOut: number;
  volume: number; opacity: number; scale: number; x: number; y: number; rotate: number; // x,y as fraction of canvas
  kf?: Partial<Record<KfProp, Keyframe[]>>;
  filter?: string; adjust?: Adjust; effect?: Effect; intro?: Intro;
  text?: TextStyle;
};
export type Track = { id: string; kind: TrackKind; name: string; clips: Clip[]; locked?: boolean; hidden?: boolean; muted?: boolean };

export const clipLen = (c: Clip) => (c.outPoint - c.inPoint) / (c.speed || 1);
export const clipEnd = (c: Clip) => c.start + clipLen(c);
export const projectLen = (ts: Track[]) => ts.reduce((m, t) => t.clips.reduce((mm, c) => Math.max(mm, clipEnd(c)), m), 0);
export const isActive = (c: Clip, t: number) => t >= c.start && t < clipEnd(c);
export const sourceTime = (c: Clip, t: number) => c.inPoint + (t - c.start) * (c.speed || 1);

/** Value of an animatable property at timeline time t (linear between keyframes). */
export function propAt(c: Clip, key: KfProp, t: number): number {
  const k = c.kf?.[key]; if (!k?.length) return c[key];
  const lt = t - c.start; if (lt <= k[0].t) return k[0].v; const last = k[k.length - 1]; if (lt >= last.t) return last.v;
  for (let i = 1; i < k.length; i++) if (lt <= k[i].t) { const a = k[i - 1], b = k[i]; return a.v + ((b.v - a.v) * (lt - a.t)) / (b.t - a.t || 1); }
  return c[key];
}
/** 0..1 gain from fade in / fade out at time t. */
export function fadeGain(c: Clip, t: number) {
  const lt = t - c.start, len = clipLen(c); let g = 1;
  if (c.fadeIn > 0 && lt < c.fadeIn) g = Math.min(g, Math.max(0, lt / c.fadeIn));
  if (c.fadeOut > 0 && lt > len - c.fadeOut) g = Math.min(g, Math.max(0, (len - lt) / c.fadeOut));
  return g;
}
export function canvasSize(aspect: Aspect, shortSide: number): [number, number] {
  const e = (n: number) => Math.round(n / 2) * 2;
  if (aspect === "1:1") return [shortSide, shortSide];
  const long = e((shortSide * 16) / 9);
  return aspect === "16:9" ? [long, shortSide] : [shortSide, long];
}

// Built-in looks. All written for this app; each is a plain canvas filter string.
export const FILTERS: { name: string; css: string }[] = [
  { name: "Mono", css: "grayscale(1)" }, { name: "Warm", css: "sepia(0.35) saturate(1.2) hue-rotate(-10deg)" },
  { name: "Cool", css: "hue-rotate(15deg) saturate(1.1) brightness(1.05)" }, { name: "Faded", css: "contrast(0.85) brightness(1.1) saturate(0.8)" },
  { name: "Punch", css: "contrast(1.25) saturate(1.3)" }, { name: "Soft", css: "blur(0.6px) brightness(1.05)" },
  { name: "Night", css: "brightness(0.8) contrast(1.15) hue-rotate(200deg) saturate(0.8)" }, { name: "Vivid", css: "saturate(1.6) contrast(1.1)" },
];
export const EFFECTS: { name: string; type: Effect["type"]; amount: number }[] = [
  { name: "Blur", type: "blur", amount: 6 }, { name: "Vignette", type: "vignette", amount: 0.6 },
  { name: "Shake", type: "shake", amount: 0.012 }, { name: "Flicker", type: "flicker", amount: 0.4 },
];
export const INTROS: { name: string; type: Intro["type"]; dur: number }[] = [
  { name: "Fade in", type: "fade", dur: 0.6 }, { name: "Slide in", type: "slide", dur: 0.5 },
  { name: "Zoom in", type: "zoom", dur: 0.5 }, { name: "Wipe in", type: "wipe", dur: 0.6 },
];
const SAFE_FILTER = /^(?:\s*(?:blur|brightness|contrast|grayscale|hue-rotate|invert|opacity|saturate|sepia)\(\s*-?\d+(?:\.\d+)?(?:px|deg|%)?\s*\))+\s*$/;
export const isSafeFilter = (s: string) => s.length < 200 && SAFE_FILTER.test(s);
