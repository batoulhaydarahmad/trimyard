import { Effect, Intro, isSafeFilter } from "./model";
export type Packs = { filters: { name: string; css: string }[]; effects: { name: string; type: Effect["type"]; amount: number }[]; intros: { name: string; type: Intro["type"]; dur: number }[] };
const KEY = "trimyard.packs";
export const loadPacks = (): Packs => { try { return { filters: [], effects: [], intros: [], ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { filters: [], effects: [], intros: [], } }; };
export const savePacks = (p: Packs) => localStorage.setItem(KEY, JSON.stringify(p));

const EFFECT_TYPES = ["blur", "vignette", "shake", "flicker"], INTRO_TYPES = ["fade", "slide", "zoom", "wipe"];
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

/** Validates a user-imported pack file. Returns the packs to add or throws a readable error. */
export function parsePack(kind: "filters" | "effects" | "intros", text: string): Partial<Packs> {
  let j: any; try { j = JSON.parse(text); } catch { throw new Error("That file isn't valid JSON."); }
  const items = Array.isArray(j) ? j : [j]; const out: any[] = [];
  for (const it of items) {
    const name = typeof it?.name === "string" ? it.name.slice(0, 40) : ""; if (!name) throw new Error('Each item needs a "name".');
    if (kind === "filters") { if (typeof it.css !== "string" || !isSafeFilter(it.css)) throw new Error(`"${name}": css must use only blur, brightness, contrast, grayscale, hue-rotate, invert, opacity, saturate or sepia.`); out.push({ name, css: it.css }); }
    else if (kind === "effects") { if (!EFFECT_TYPES.includes(it.type)) throw new Error(`"${name}": type must be one of ${EFFECT_TYPES.join(", ")}.`); out.push({ name, type: it.type, amount: num(it.amount, 0, 30, 1) }); }
    else { if (!INTRO_TYPES.includes(it.type)) throw new Error(`"${name}": type must be one of ${INTRO_TYPES.join(", ")}.`); out.push({ name, type: it.type, dur: num(it.duration, 0.1, 3, 0.5) }); }
  }
  return { [kind]: out };
}

export function parseSrt(text: string) {
  const t = (s: string) => { const m = s.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/); if (!m) return NaN; return +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4].padEnd(3, "0").slice(0, 3) / 1000; };
  const cues: { start: number; end: number; text: string }[] = [];
  for (const block of text.replace(/\r/g, "").split(/\n\s*\n/)) {
    const lines = block.split("\n").filter(Boolean); const i = lines.findIndex((l) => l.includes("-->")); if (i < 0) continue;
    const [a, b] = lines[i].split("-->"); const start = t(a), end = t(b); const body = lines.slice(i + 1).join("\n").replace(/<[^>]+>/g, "");
    if (isFinite(start) && isFinite(end) && end > start && body) cues.push({ start, end, text: body });
  }
  return cues;
}

export type TextPreset = { name: string; size: number; color: string; bold: boolean };
const TKEY = "trimyard.textpresets";
export const loadTextPresets = (): TextPreset[] => { try { return JSON.parse(localStorage.getItem(TKEY) || "[]"); } catch { return []; } };
export const saveTextPresets = (p: TextPreset[]) => localStorage.setItem(TKEY, JSON.stringify(p));
