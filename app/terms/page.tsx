import Link from "next/link";
export const metadata = { title: "Terms: Trimyard" };
export default function Terms() {
  return (<main className="mx-auto max-w-2xl space-y-4 px-6 py-12 text-base">
    <Link href="/welcome" className="text-sm text-accent underline">Back</Link>
    <h1 className="text-display">Terms of use</h1>
    <p className="text-text-muted">Draft for review by a lawyer before launch. Last updated 2026-12-15.</p>
    <h2 className="text-xl">Your content</h2>
    <p>You own what you make. You are responsible for having the right to use the files you import. We never receive them.</p>
    <h2 className="text-xl">The service</h2>
    <p>Trimyard is provided as is, with no warranty. Because projects are stored in your browser, clearing browser data removes them. Export copies you want to keep.</p>
    <h2 className="text-xl">Third-party content</h2>
    <p>Stickers are from <a className="text-accent underline" href="https://openmoji.org">OpenMoji</a>, licensed CC BY-SA 4.0 (<a className="text-accent underline" href="https://creativecommons.org/licenses/by-sa/4.0/">licence</a>). The Inter font and Lucide icons are used under their open licences. Content you import through packs is under its own licence.</p>
    <h2 className="text-xl">Paid plans</h2>
    <p>None exist yet. Terms for any paid plan will be published before it can be bought.</p>
  </main>);
}
