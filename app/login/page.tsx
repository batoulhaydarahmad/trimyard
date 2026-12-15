"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { cloudEnabled, signInWithEmail, completeEmailLink, currentUser, signOut } from "@/lib/cloud";
import { Button } from "@/components/ui";

export default function Login() {
  const [email, setEmail] = useState(""); const [msg, setMsg] = useState(""); const [who, setWho] = useState<string | null>(null);
  const on = cloudEnabled();
  useEffect(() => { (async () => {
    const r = await completeEmailLink(() => prompt("Confirm your email to finish signing in"));
    if (r && r !== "ok") setMsg(r); const u = await currentUser(); setWho(u?.email ?? null); if (r === "ok") setMsg("Signed in. Your projects now sync.");
  })(); }, []);
  return (
    <main className="mx-auto max-w-md space-y-4 px-6 py-16">
      <Link href="/" className="text-sm text-accent underline">Back to projects</Link>
      <h1 className="text-display">Sign in</h1>
      {!on ? <p className="text-text-muted" role="status">Accounts are not switched on in this build. Trimyard works fully without one; your projects stay on this device.</p>
        : who ? (<div className="space-y-3"><p>Signed in as {who}.</p><Button onClick={async () => { await signOut(); setWho(null); setMsg("Signed out."); }}>Sign out</Button></div>)
        : (<form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); const { error } = await signInWithEmail(email); setMsg(error ?? "Check your email for the sign-in link."); }}>
          <label className="block text-sm" htmlFor="email">Email</label>
          <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-10 w-full rounded-md bg-surface-raised px-3" />
          <Button variant="primary" type="submit">Send sign-in link</Button>
        </form>)}
      {msg && <p role="status" className="text-sm text-text-muted">{msg}</p>}
    </main>
  );
}
