"use client";
import { Copy, Link2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { call, messageOf, type Role, type WorkspaceDetail } from "@/lib/api";
import { auth } from "@/lib/auth";
import { day } from "@/lib/format";
import { Busy, Notice, Page } from "./bits";
import { useSignInGate } from "./plan/load";
import { useShared } from "./providers";

const ROLE: Record<Role, string> = { owner: "Owner: can manage people", editor: "Editor: can change projects", viewer: "Viewer: can read and comment" };

export function WorkspacePage({ id }: { id: string }) {
  const [w, setW] = useState<WorkspaceDetail | null>(null), [error, setError] = useState(""), [name, setName] = useState(""), [role, setRole] = useState<"editor" | "viewer">("editor"), [link, setLink] = useState("");
  const { say } = useShared(), { data } = auth.useSession(), router = useRouter(), gate = useSignInGate();
  const load = useCallback(() => call<WorkspaceDetail>("GET", `/workspaces/${id}`).then((x) => { setW(x); setName(x.name); }).catch((e) => { if (!gate(e)) setError(messageOf(e)); }), [id]); // eslint-disable-line
  useEffect(() => { void load(); }, [load]);
  const act = async (f: () => Promise<unknown>, done?: string) => { try { await f(); if (done) say(done); await load(); } catch (e) { say(messageOf(e), true); } };
  if (error) return <Page title="This workspace cannot be opened"><Notice tone="bad">{error}</Notice></Page>;
  if (!w) return <Busy />;
  const owner = w.role === "owner";
  return (
    <Page title={w.name} intro="Everyone here can see every project in this workspace." actions={<Link href="/dashboard" className="btn">Back to projects</Link>}>
      <div className="max-w-4xl space-y-12">
        <section><h2 className="text-2xl mb-4">People</h2>
          <ul className="panel divide-y divide-line">{w.members.map((m) => (
            <li key={m.userId} className="p-4 flex flex-wrap items-center gap-x-5 gap-y-3"><div className="flex-1 min-w-[12rem]"><p className="font-semibold">{m.name}{m.userId === data?.user.id && " (you)"}</p><p className="text-soft break-all">{m.email}</p></div>
              {owner ? <select aria-label={`Role of ${m.name}`} className="field !w-auto" value={m.role} onChange={(e) => void act(() => call("PATCH", `/workspaces/${id}/members/${m.userId}`, { role: e.target.value }), "Role changed.")}>{Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select> : <span>{ROLE[m.role].split(":")[0]}</span>}
              {(owner || m.userId === data?.user.id) && w.members.length > 1 && <button className="btn btn-small" onClick={() => void (async () => { try { await call("DELETE", `/workspaces/${id}/members/${m.userId}`); if (m.userId === data?.user.id) router.push("/dashboard"); else { say(`${m.name} was removed.`); await load(); } } catch (e) { say(messageOf(e), true); } })()}>{m.userId === data?.user.id ? "Leave" : "Remove"}</button>}</li>
          ))}</ul></section>
        {owner && <section><h2 className="text-2xl mb-2">Invite someone</h2><p className="mb-4 max-w-[60ch]">Make a link and send it to them yourself. It works once and expires after seven days.</p>
          <div className="flex flex-wrap items-end gap-3"><div><label htmlFor="ir" className="label">They will be a</label><select id="ir" className="field" value={role} onChange={(e) => setRole(e.target.value as "editor")}><option value="editor">{ROLE.editor}</option><option value="viewer">{ROLE.viewer}</option></select></div><button className="btn btn-main" onClick={() => void act(async () => setLink((await call<{ url: string }>("POST", `/workspaces/${id}/invites`, { role })).url))}><Link2 size={17} aria-hidden />Make a link</button></div>
          {link && <div className="mt-4 flex flex-wrap gap-3 items-end"><div className="flex-1 min-w-[16rem]"><label htmlFor="il" className="label">Copy it now, because it is not shown again</label><input id="il" className="field" readOnly value={link} onFocus={(e) => e.target.select()} /></div><button className="btn" onClick={() => navigator.clipboard.writeText(link).then(() => say("Link copied."), () => say("Copying was blocked. Select the link and copy it.", true))}><Copy size={16} aria-hidden />Copy</button></div>}
          {w.invites.length > 0 && <ul className="mt-6 divide-y divide-line border-y">{w.invites.map((i) => <li key={i.id} className="py-3 flex items-center gap-4"><span className="flex-1">Unused link for {i.role === "editor" ? "an editor" : "a viewer"}, expires {day(i.expiresAt)}</span><button className="btn btn-small" onClick={() => void act(() => call("DELETE", `/workspaces/${id}/invites/${i.id}`), "Link cancelled.")}>Cancel it</button></li>)}</ul>}</section>}
        {owner && <section className="flex flex-wrap items-end justify-between gap-6 border-t pt-8"><form className="flex items-end gap-3" onSubmit={(e) => { e.preventDefault(); void act(() => call("PATCH", `/workspaces/${id}`, { name }), "Name changed."); }}><div><label htmlFor="wn" className="label">Workspace name</label><input id="wn" className="field" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></div><button className="btn" disabled={!name.trim() || name === w.name}>Rename</button></form>
          <button className="btn btn-bad" onClick={() => void (async () => { try { await call("DELETE", `/workspaces/${id}`); say("Workspace deleted."); router.push("/dashboard"); } catch (e) { say(messageOf(e), true); } })()}><Trash2 size={16} aria-hidden />Delete this empty workspace</button></section>}
      </div>
    </Page>
  );
}

export function Invite({ token }: { token: string }) {
  const [i, setI] = useState<{ workspace: string; role: Role; by: string | null } | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const { data, isPending } = auth.useSession(), router = useRouter(), next = encodeURIComponent(`/invite/${token}`);
  useEffect(() => { call<{ workspace: string; role: Role; by: string | null }>("GET", `/invites/${encodeURIComponent(token)}`).then(setI).catch((e) => setError(messageOf(e))); }, [token]);
  if (error) return <Page title="This invitation cannot be used"><Notice tone="bad">{error}</Notice></Page>;
  if (!i || isPending) return <Busy />;
  return (
    <Page title={`Join ${i.workspace}`} intro={`${i.by ?? "Someone"} invited you as ${i.role === "editor" ? "an editor, so you can change projects" : "a viewer, so you can read projects and comment"}.`}>
      {data ? <button className="btn btn-main" disabled={busy} onClick={async () => { setBusy(true); try { await call("POST", `/invites/${encodeURIComponent(token)}`, {}); router.push("/dashboard"); } catch (e) { setError(messageOf(e)); } }}>Join as {data.user.name}</button>
        : <div className="flex flex-wrap gap-3"><Link className="btn btn-main" href={`/signup?next=${next}`}>Create an account to join</Link><Link className="btn" href={`/login?next=${next}`}>I have an account</Link></div>}
    </Page>
  );
}
