"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { auth, safeNext } from "@/lib/auth";
import { Notice } from "./bits";
import { useShared } from "./providers";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter(), params = useSearchParams(), { meta, say } = useShared();
  const next = safeNext(params.get("next"));
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [password, setPassword] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const other = `${mode === "login" ? "/signup" : "/login"}${params.get("next") ? `?next=${encodeURIComponent(next)}` : ""}`;
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    const r = mode === "login" ? await auth.signIn.email({ email, password }) : await auth.signUp.email({ name: name.trim(), email, password });
    if (r.error) { setError(r.error.status === 0 || (r.error.status ?? 0) >= 500 ? "The server is not answering. Try again shortly." : (r.error.message ?? "That did not work. Check the details and try again.")); setBusy(false); return; }
    router.replace(next); router.refresh();
  }
  return (
    <div className="mx-auto w-full max-w-md px-4 pt-12">
      <h1 className="text-3xl">{mode === "login" ? "Sign in" : "Create an account"}</h1>
      <p className="mt-2 text-soft">{next === "/plan" ? "Your plan is waiting. You can save it as soon as you are in." : mode === "login" ? "Open your saved projects." : "Save plans, keep their history and work on them with other people."}</p>
      <form onSubmit={(e) => void submit(e)} className="mt-7 space-y-5">
        {error && <Notice tone="bad">{error}</Notice>}
        {mode === "signup" && <div><label className="label" htmlFor="name">Name</label><input id="name" className="field" autoComplete="name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></div>}
        <div><label className="label" htmlFor="email">Email</label><input id="email" className="field" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label className="label" htmlFor="password">Password</label><input id="password" className="field" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "signup" ? 10 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby={mode === "signup" ? "ph" : undefined} />{mode === "signup" && <p id="ph" className="text-soft mt-1">At least 10 characters.</p>}</div>
        <button className="btn btn-main w-full" disabled={busy}>{busy ? "One moment…" : mode === "login" ? "Sign in" : "Create account"}</button>
      </form>
      <p className="mt-6">{mode === "login" ? "New here? " : "Already have an account? "}<Link href={other} className="link font-semibold">{mode === "login" ? "Create an account" : "Sign in"}</Link></p>
      {mode === "login" && meta?.email && <p className="mt-2"><button className="link min-h-9" onClick={async () => { if (!email) return setError("Enter your email address first."); await auth.requestPasswordReset({ email, redirectTo: "/reset" }); say("If that address has an account, a reset link is on its way."); }}>Send me a password reset link</button></p>}
    </div>
  );
}

export function ResetForm() {
  const router = useRouter(), token = useSearchParams().get("token"), { say } = useShared();
  const [password, setPassword] = useState(""), [error, setError] = useState("");
  if (!token) return <div className="mx-auto w-full max-w-md px-4 pt-12"><h1 className="text-3xl">This link has expired</h1><p className="mt-3">Ask for a new one from the <Link className="link" href="/login">sign-in page</Link>.</p></div>;
  return (
    <form className="mx-auto w-full max-w-md px-4 pt-12 space-y-5" onSubmit={async (e) => { e.preventDefault(); const r = await auth.resetPassword({ newPassword: password, token }); if (r.error) setError(r.error.message ?? "That did not work."); else { say("Password changed. Sign in with the new one."); router.replace("/login"); } }}>
      <h1 className="text-3xl">Choose a new password</h1>{error && <Notice tone="bad">{error}</Notice>}
      <div><label className="label" htmlFor="np">New password</label><input id="np" className="field" type="password" autoComplete="new-password" minLength={10} required value={password} onChange={(e) => setPassword(e.target.value)} /><p className="text-soft mt-1">At least 10 characters.</p></div>
      <button className="btn btn-main">Change password</button>
    </form>
  );
}
