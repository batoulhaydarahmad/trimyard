"use client";
import { useEffect, useRef, useState } from "react";
import { useEditor } from "@/lib/store";
import { projectLen } from "@/lib/model";
import { exportMp4 } from "@/lib/exporter";
import { Button } from "./ui";

const RES: Record<string, number> = { "720p": 720, "1080p": 1080 };
const BIT: Record<string, number> = { Recommended: 6_000_000, Higher: 12_000_000 };

export function ExportDialog({ onClose }: { onClose: () => void }) {
  const { tracks, assets, aspect, name: projectName, rangeIn, rangeOut } = useEditor(); const hasRange = rangeIn !== null && rangeOut !== null; const [useRange, setUseRange] = useState(hasRange);
  const [name, setName] = useState(projectName || "my-video");
  const [res, setRes] = useState("1080p"); const [fps, setFps] = useState(30); const [bit, setBit] = useState("Recommended");
  const [state, setState] = useState<"idle" | "rendering" | "done" | "error">("idle");
  const [progress, setProgress] = useState(0); const [msg, setMsg] = useState(""); const [href, setHref] = useState("");
  const abort = useRef<AbortController | null>(null); const first = useRef<HTMLInputElement>(null);
  const dur = useRange && hasRange ? rangeOut! - rangeIn! : projectLen(tracks); const estMb = ((BIT[bit] * dur) / 8 / 1e6).toFixed(1);

  useEffect(() => { first.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === "Escape" && state !== "rendering") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose, state]);

  async function run() {
    setState("rendering"); setProgress(0); setMsg(""); abort.current = new AbortController();
    try {
      const blob = await exportMp4(tracks, assets, { aspect, shortSide: RES[res], fps, bitrate: BIT[bit], range: useRange && hasRange ? [rangeIn!, rangeOut!] : undefined, onProgress: setProgress, signal: abort.current.signal });
      const url = URL.createObjectURL(blob); setHref(url); setState("done");
    } catch (e) {
      if ((e as Error).name === "AbortError") { setState("idle"); return; }
      setMsg((e as Error).message); setState("error");
    }
  }
  const sel = "h-8 rounded-md bg-surface-raised px-2 text-base";
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="exp-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-[480px] max-w-[92vw] rounded-lg bg-surface p-5 shadow-modal">
        <h2 id="exp-title" className="mb-4 text-lg">Export</h2>
        <div className="grid grid-cols-[110px_1fr] items-center gap-3 text-base">
          <label htmlFor="exp-name">Name</label><input id="exp-name" ref={first} className={sel} value={name} onChange={(e) => setName(e.target.value)} disabled={state === "rendering"} />
          <label htmlFor="exp-res">Resolution</label><select id="exp-res" className={sel} value={res} onChange={(e) => setRes(e.target.value)} disabled={state === "rendering"}>{Object.keys(RES).map((r) => <option key={r}>{r}</option>)}</select>
          <label htmlFor="exp-bit">Quality</label><select id="exp-bit" className={sel} value={bit} onChange={(e) => setBit(e.target.value)} disabled={state === "rendering"}>{Object.keys(BIT).map((r) => <option key={r}>{r}</option>)}</select>
          <label htmlFor="exp-fps">Frame rate</label><select id="exp-fps" className={sel} value={fps} onChange={(e) => setFps(+e.target.value)} disabled={state === "rendering"}>{[24, 30, 60].map((r) => <option key={r} value={r}>{r} fps</option>)}</select>
          {hasRange && <><span>Range</span><label className="flex items-center gap-2"><input type="checkbox" checked={useRange} onChange={(e) => setUseRange(e.target.checked)} disabled={state === "rendering"} /> Only {rangeIn!.toFixed(1)}s to {rangeOut!.toFixed(1)}s</label></>}
          <span>Format</span><span className="text-text-muted">mp4 (video + sound)</span>
        </div>
        {state === "rendering" && (<div className="mt-4"><div role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-pill bg-surface-raised"><div className="h-full bg-accent" style={{ width: `${progress * 100}%` }} /></div><p className="mt-1 text-sm text-text-muted">Rendering {Math.round(progress * 100)}%</p></div>)}
        {state === "error" && <p role="alert" className="mt-4 text-sm text-danger">{msg}</p>}
        {state === "done" && <p role="status" className="mt-4 text-sm text-success">Done. <a className="text-accent underline" href={href} download={`${name || "video"}.mp4`} data-testid="download">Download {name}.mp4</a></p>}
        <div className="mt-5 flex items-center justify-between">
          <span className="text-sm text-text-muted">Duration {dur.toFixed(1)}s · about {estMb} MB</span>
          <span className="flex gap-2">
            {state === "rendering" ? <Button onClick={() => abort.current?.abort()}>Cancel render</Button> : <Button onClick={onClose}>{state === "done" ? "Close" : "Cancel"}</Button>}
            {state !== "done" && <Button variant="primary" onClick={run} loading={state === "rendering"} disabled={!dur}>Export</Button>}
          </span>
        </div>
      </div>
    </div>
  );
}
