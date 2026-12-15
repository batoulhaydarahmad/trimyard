import Link from "next/link";

const cta = "inline-flex h-11 items-center rounded-md bg-accent px-5 text-md font-medium text-on-accent hover:brightness-110";
const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mx-auto max-w-5xl px-6 py-12"><h2 className="mb-5 text-xl">{title}</h2>{children}</section>
);

export const metadata = { title: "Trimyard: edit video in your browser, export free" };

export default function Welcome() {
  const today = [
    ["Export is free", "No watermark and no ads. You see the limits before you start, not after you finish."],
    ["Your work is safe", "Autosave, and a 30-day trash for deleted projects."],
    ["Private by design", "Editing and export run in your browser. Nothing is uploaded."],
    ["Everything for a first edit", "Multi-track timeline, text, 60 stickers, 8 filters, 4 effects, 4 intros, speed, fades, keyframes, waveforms, captions from an .srt file, undo and redo."],
    ["Bring your own", "Every library tab has an Import button for your own files and packs."],
    ["Range export", "Mark In and Out and export just that part."],
  ];
  return (
    <main>
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4"><span className="text-lg font-semibold">Trimyard</span><Link href="/editor" className="text-sm text-accent underline">Open the editor</Link></header>
      <section className="mx-auto max-w-5xl px-6 pb-8 pt-10">
        <h1 className="max-w-3xl text-display">Edit video in your browser. Export it free.</h1>
        <p className="mt-4 max-w-2xl text-lg text-text-muted">Trimyard is a timeline editor that keeps your files on your device and never locks the export button after you have finished.</p>
        <div className="mt-6"><Link href="/editor" className={cta}>Open the editor</Link></div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/shots/editor.png" alt="The Trimyard editor with a video, a text clip and an audio clip on the timeline" className="mt-10 w-full rounded-lg border border-border" />
      </section>
      <Section title="The problem">
        <ul className="list-disc space-y-2 pl-5 text-base text-text-muted">
          <li>You spend an hour on an edit and find out at the end that exporting costs money.</li>
          <li>Features that were free one month are behind a plan the next, with pop-ups pushing you to pay.</li>
        </ul>
      </Section>
      <Section title="How it works">
        <ol className="grid gap-4 sm:grid-cols-3">
          {[["Add your clips", "Drop in videos, audio and images. They stay on your device."], ["Cut and arrange", "Split, trim, drag clips between tracks, add text, stickers, filters and sound."], ["Export", "Pick a size and frame rate. You get an mp4 with picture and sound."]].map(([t, d], i) => (
            <li key={t} className="rounded-lg bg-surface p-4"><p className="mb-1 text-sm text-accent">Step {i + 1}</p><h3 className="mb-1 text-md font-medium">{t}</h3><p className="text-base text-text-muted">{d}</p></li>))}
        </ol>
      </Section>
      <Section title="What you get today">
        <ul className="grid gap-4 sm:grid-cols-2">{today.map(([t, d]) => <li key={t} className="rounded-lg bg-surface p-4"><h3 className="mb-1 text-md font-medium">{t}</h3><p className="text-base text-text-muted">{d}</p></li>)}</ul>
      </Section>
      <Section title="Pricing">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg bg-surface p-5"><h3 className="text-md font-medium">Free</h3><p className="my-2 text-display">$0</p><p className="text-base text-text-muted">Everything above, export up to 1080p, no watermark, no ads.</p></div>
          <div className="rounded-lg bg-surface p-5"><h3 className="text-md font-medium">Pro <span className="text-sm text-text-muted">(planned, not for sale yet)</span></h3><p className="my-2 text-base text-text-muted">4K export, cloud sync and automatic captions. Price to be announced before it exists. Nothing you use today will move behind it.</p></div>
        </div>
      </Section>
      <Section title="Questions">
        <dl className="space-y-4 text-base">
          {[["Is it really free?", "Yes. Editing and export are free. Planned paid features are listed here before you ever reach them."], ["Where do my files go?", "Nowhere. They stay in your browser's storage on your device."], ["Which browsers?", "A recent Chrome or Edge on a computer. Export needs a browser that supports WebCodecs."], ["Does it work on a phone?", "Not yet. The editor needs a wide screen."], ["Can it write captions for me?", "Not yet. You can import an .srt file. Automatic captions are planned."]].map(([q, a]) => <div key={q}><dt className="font-medium">{q}</dt><dd className="text-text-muted">{a}</dd></div>)}
        </dl>
      </Section>
      <section className="mx-auto max-w-5xl px-6 py-12 text-center"><h2 className="mb-4 text-xl">Open the editor. No account needed.</h2><Link href="/editor" className={cta}>Open the editor</Link></section>
      <footer className="mx-auto max-w-5xl px-6 py-8 text-sm text-text-muted">Stickers: OpenMoji (openmoji.org), licence CC BY-SA 4.0. · <Link href="/privacy" className="underline">Privacy</Link> · <Link href="/terms" className="underline">Terms</Link></footer>
    </main>
  );
}
