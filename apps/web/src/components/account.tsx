"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { auth } from "@/lib/auth";
import { Busy, Page } from "./bits";
import { useShared } from "./providers";

export function Account() {
  const { data, isPending, refetch } = auth.useSession(), router = useRouter(), { say } = useShared();
  const [name, setName] = useState(""), [current, setCurrent] = useState(""), [next, setNext] = useState("");
  useEffect(() => { if (data) setName(data.user.name); else if (!isPending) router.replace("/login?next=/account"); }, [data, isPending, router]);
  if (!data) return <Busy />;
  return (
    <Page title="Your account" intro={data.user.email} actions={<button className="btn" onClick={async () => { await auth.signOut(); router.push("/"); router.refresh(); }}>Sign out</button>}>
      <div className="grid md:grid-cols-2 gap-12 max-w-4xl">
        <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); const r = await auth.updateUser({ name: name.trim() }); if (r.error) say(r.error.message ?? "That did not work.", true); else { say("Name changed."); void refetch(); } }}>
          <h2 className="text-xl">Name</h2><div><label className="label" htmlFor="n">Shown to people you work with</label><input id="n" className="field" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></div><button className="btn" disabled={!name.trim() || name === data.user.name}>Change name</button>
        </form>
        <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); const r = await auth.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: true }); if (r.error) say(r.error.message ?? "That did not work.", true); else { say("Password changed. Other devices were signed out."); setCurrent(""); setNext(""); } }}>
          <h2 className="text-xl">Password</h2><input type="text" className="hidden" autoComplete="username" value={data.user.email} readOnly />
          <div><label className="label" htmlFor="cp">Current password</label><input id="cp" className="field" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} /></div>
          <div><label className="label" htmlFor="np">New password, at least 10 characters</label><input id="np" className="field" type="password" autoComplete="new-password" minLength={10} required value={next} onChange={(e) => setNext(e.target.value)} /></div><button className="btn">Change password</button>
        </form>
      </div>
    </Page>
  );
}
