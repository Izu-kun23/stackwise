"use client";
import { SLOTS, TIER_NAMES, TIERS, type Slot } from "@stackwise/core";
import { useCallback, useEffect, useState } from "react";
import { call, messageOf, type Comment, type Project, type Version } from "@/lib/api";
import { auth } from "@/lib/auth";
import { moment } from "@/lib/format";
import { Busy } from "../bits";
import { useShared } from "../providers";
import { stageOf, usePlan } from "./context";

export function History() {
  const { project, readOnly, dirty, replace, blueprint } = usePlan(), { fmt, say } = useShared();
  const [list, setList] = useState<Version[] | null>(null), [label, setLabel] = useState(""), [busy, setBusy] = useState(false);
  const base = `/projects/${project!.id}`, stage = stageOf(blueprint);
  const load = useCallback(() => call<Version[]>("GET", `${base}/versions`).then(setList).catch((e) => say(messageOf(e), true)), [base, say]);
  useEffect(() => { void load(); }, [load, project!.revision]);
  const run = async (f: () => Promise<unknown>) => { setBusy(true); try { await f(); } catch (e) { say(messageOf(e), true); } finally { setBusy(false); } };
  if (!list) return <Busy />;
  return (
    <div className="space-y-6">
      <p className="max-w-[65ch]">Every saved change to the requirements or a stack is kept here. Restoring one adds a new version, so nothing is lost.</p>
      {!readOnly && <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (label.trim()) void run(async () => { await call("POST", `${base}/versions`, { label: label.trim() }); setLabel(""); await load(); say("Version named."); }); }}><div className="flex-1 max-w-md"><label htmlFor="vl" className="label">Name the saved plan as it is now</label><input id="vl" className="field" maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Agreed with the client" /></div><button className="btn" disabled={busy || !label.trim()}>Keep this version</button></form>}
      <ol className="panel divide-y divide-line">{list.map((v, i) => (
        <li key={v.id} className="p-4 sm:px-5 flex flex-wrap items-center gap-x-6 gap-y-2"><span className="num text-xl w-10">{v.number}</span><div className="flex-1 min-w-[14rem]"><p className="font-semibold">{v.label}</p><p className="text-soft">{moment(v.createdAt)}{v.by && ` by ${v.by}`}</p></div>
          <p className="text-soft">{TIERS.filter((t) => v.costs[t].length).map((t, i) => <span key={t}>{i > 0 && ", "}{i ? TIER_NAMES[t].toLowerCase() : TIER_NAMES[t]} <span className="num text-ink">{fmt(v.costs[t][stage] ?? 0)}</span></span>)}</p>
          {i === 0 ? <span className="font-semibold">Latest</span> : !readOnly && <button className="btn btn-small" disabled={busy || dirty} title={dirty ? "Save or discard your changes first" : undefined} aria-label={`Restore version ${v.number}`} onClick={() => void run(async () => { replace(await call<Project>("POST", `${base}/versions/${v.id}/restore`, { revision: project!.revision })); say(`Version ${v.number} restored.`); })}>Restore</button>}</li>
      ))}</ol>
    </div>
  );
}

export function Discussion() {
  const { project, blueprint } = usePlan(), { say } = useShared(), { data } = auth.useSession();
  const [list, setList] = useState<Comment[] | null>(null), [body, setBody] = useState(""), [slot, setSlot] = useState<Slot | "">(""), [busy, setBusy] = useState(false);
  const base = `/projects/${project!.id}/comments`;
  useEffect(() => { call<Comment[]>("GET", base).then(setList).catch((e) => say(messageOf(e), true)); }, [base, say]);
  const slots = [...new Set(TIERS.flatMap((t) => blueprint.stacks[t].picks).map((p) => p.slot))];
  if (!list) return <Busy />;
  return (
    <div className="max-w-3xl space-y-6">
      {list.length ? <ul className="space-y-4">{list.map((c) => (
        <li key={c.id} className="panel p-4 sm:p-5"><div className="flex flex-wrap items-baseline gap-x-3"><span className="font-semibold">{c.by ?? "Former member"}</span><span className="text-soft">{moment(c.createdAt)}</span>{c.slot && <span className="bg-mark-wash text-mark px-2 rounded-sm">{SLOTS[c.slot as Slot]}</span>}
          {(c.userId === data?.user.id || project!.role === "owner") && <button className="link ml-auto min-h-9" onClick={async () => { try { await call("DELETE", `${base}/${c.id}`); setList(list.filter((x) => x.id !== c.id)); } catch (e) { say(messageOf(e), true); } }} aria-label={`Delete the comment by ${c.by ?? "former member"}`}>Delete</button>}</div>
          <p className="mt-1.5 whitespace-pre-wrap break-words">{c.body}</p></li>
      ))}</ul> : <p>Nobody has said anything yet. Invite people from the workspace page, then talk through the choices here.</p>}
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (!body.trim()) return; setBusy(true); try { const c = await call<Comment>("POST", base, { body: body.trim(), slot: slot || null }); setList([...list, c]); setBody(""); } catch (x) { say(messageOf(x), true); } finally { setBusy(false); } }}>
        <div><label htmlFor="cb" className="label">Add a comment</label><textarea id="cb" className="field" rows={3} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} /></div>
        <div className="flex flex-wrap items-end gap-3"><div><label htmlFor="cs" className="label">About</label><select id="cs" className="field" value={slot} onChange={(e) => setSlot(e.target.value as Slot)}><option value="">The whole project</option>{slots.map((s) => <option key={s} value={s}>{SLOTS[s]}</option>)}</select></div><button className="btn btn-main" disabled={busy || !body.trim()}>Post comment</button></div>
      </form>
    </div>
  );
}
