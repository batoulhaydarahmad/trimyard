import Link from "next/link";
export const metadata = { title: "Privacy: Trimyard" };
export default function Privacy() {
  return (<main className="mx-auto max-w-2xl space-y-4 px-6 py-12 text-base">
    <Link href="/welcome" className="text-sm text-accent underline">Back</Link>
    <h1 className="text-display">Privacy</h1>
    <p className="text-text-muted">Draft for review by a lawyer before launch. Last updated 2026-12-15.</p>
    <h2 className="text-xl">What stays on your device</h2>
    <p>Your projects, imported videos, audio and images are stored in your browser (IndexedDB). Editing and export run in your browser. We do not receive your files.</p>
    <h2 className="text-xl">What we collect</h2>
    <p>Today: nothing. There are no accounts, no analytics and no ads. If we add accounts, cloud sync or payments, this page will list each service that handles data (for example the host, the database and the payment processor) before they go live.</p>
    <h2 className="text-xl">Deleting your data</h2>
    <p>Delete a project from the project list, then empty the trash, or clear this site&apos;s data in your browser settings. Deleted projects are removed after 30 days.</p>
    <h2 className="text-xl">Contact</h2>
    <p>Contact address to be added before launch.</p>
  </main>);
}
