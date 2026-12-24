"use client";
import { PROJECT_TYPES, SCALES, SCENARIO_FOR_SCALE, SCENARIOS, TIER_NAMES, TIERS } from "@stackwise/core";
import { Copy, FolderInput, Plus, Settings, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api, call, messageOf, type ProjectCard, type Workspace } from "@/lib/api";
import { day } from "@/lib/format";
import { Busy, Notice, Page, TechIcon, tierStyle } from "./bits";
import { useSignInGate } from "./plan/load";
import { CurrencyPicker, useShared } from "./providers";

type Icons = Map<string, { name: string; icon: string | null; color: string }>;

export function Dashboard() {
  const router = useRouter(), gate = useSignInGate(), { say, fmt } = useShared();
  const [projects, setProjects] = useState<ProjectCard[] | null>(null), [spaces, setSpaces] = useState<Workspace[]>([]), [icons, setIcons] = useState<Icons>(new Map());
  const [error, setError] = useState(""), [q, setQ] = useState(""), [space, setSpace] = useState("all"), [picked, setPicked] = useState<string[]>([]), [sure, setSure] = useState<string | null>(null), [newSpace, setNewSpace] = useState<string | null>(null);
  const load = async () => {
    try { const [p, w, t] = await Promise.all([call<ProjectCard[]>("GET", "/projects"), call<Workspace[]>("GET", "/workspaces"), api.technologies()]); setProjects(p); setSpaces(w); setIcons(new Map(t.map((x) => [x.id, x]))); }
    catch (e) { if (!gate(e)) setError(messageOf(e)); }
  };
  // eslint-disable-next-line
  useEffect(() => { void load(); }, []);
  const shown = useMemo(() => (projects ?? []).filter((p) => (space === "all" || p.workspaceId === space) && `${p.name} ${p.summary}`.toLowerCase().includes(q.trim().toLowerCase())), [projects, space, q]);
  const act = async (f: () => Promise<unknown>, done: string) => { try { await f(); say(done); await load(); } catch (e) { say(messageOf(e), true); } };
  if (error) return <Page title="Projects"><Notice tone="bad" action={<button className="btn btn-small" onClick={() => location.reload()}>Try again</button>}>{error}</Notice></Page>;
  if (!projects) return <Busy text="Loading your projects" />;
  const current = spaces.find((s) => s.id === space);

  return (
    <Page title="Projects" actions={<><CurrencyPicker /><Link href="/new" className="btn btn-main"><Plus size={18} aria-hidden />New plan</Link></>}>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-4 mb-6">
        <div className="flex-1 min-w-[14rem] max-w-md"><label htmlFor="q" className="label">Find a project</label><input id="q" type="search" className="field" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div><label htmlFor="ws" className="label">Workspace</label><select id="ws" className="field" value={space} onChange={(e) => setSpace(e.target.value)}><option value="all">All workspaces</option>{spaces.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.projects})</option>)}</select></div>
        {current && <Link href={`/workspaces/${current.id}`} className="btn"><Settings size={17} aria-hidden />People and settings</Link>}
        {newSpace === null ? <button className="btn" onClick={() => setNewSpace("")}><Plus size={17} aria-hidden />New workspace</button>
          : <form className="flex items-end gap-2" onSubmit={async (e) => { e.preventDefault(); if (!newSpace.trim()) return; try { const w = await call<Workspace>("POST", "/workspaces", { name: newSpace.trim() }); router.push(`/workspaces/${w.id}`); } catch (x) { say(messageOf(x), true); } }}><div><label className="label" htmlFor="nw">Workspace name</label><input id="nw" autoFocus className="field" maxLength={60} value={newSpace} onChange={(e) => setNewSpace(e.target.value)} /></div><button className="btn btn-main">Create</button><button type="button" className="btn btn-quiet" onClick={() => setNewSpace(null)}>Cancel</button></form>}
      </div>
      {picked.length > 0 && <div className="sticky top-18 z-10 mb-5 rounded-md border !border-teal bg-panel shadow-lg shadow-ink/10 px-4 py-3 flex flex-wrap items-center gap-4"><p className="flex-1">{picked.length === 1 ? "Choose one more project to compare." : `${picked.length} projects chosen.`}</p><button className="btn btn-small" onClick={() => setPicked([])}>Clear</button>{picked.length > 1 && <Link className="btn btn-small" href={`/compare?ids=${picked.join(",")}`}>Compare them</Link>}</div>}
      {!shown.length ? <div className="panel p-8 sm:p-12"><h2 className="text-2xl">{projects.length ? "Nothing matches" : "Plan your first project"}</h2><p className="mt-2 mb-5 max-w-[50ch]">{projects.length ? "Try another word or another workspace." : "Describe an idea and save the result. It will appear here with its stacks, costs and history."}</p>{!projects.length && <Link href="/new" className="btn btn-main">Start a plan</Link>}</div> : (
        <ul className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">{shown.map((p) => {
          const stage = SCENARIOS.findIndex((s) => s.key === SCENARIO_FOR_SCALE[p.scale as keyof typeof SCENARIO_FOR_SCALE]), role = spaces.find((s) => s.id === p.workspaceId)?.role, can = role !== "viewer";
          const targets = spaces.filter((s) => s.role !== "viewer" && s.id !== p.workspaceId);
          return (
            <li key={p.id} className="panel p-5 flex flex-col gap-4">
              <div className="flex items-start gap-3"><div className="flex-1 min-w-0"><h2 className="text-xl break-words"><Link href={`/projects/${p.id}`} className="hover:underline underline-offset-4">{p.name}</Link></h2><p className="text-soft">{PROJECT_TYPES[p.projectType as keyof typeof PROJECT_TYPES]}, level {p.level}</p></div>
                <label className="flex items-center gap-2 min-h-9 text-[.95rem]"><input type="checkbox" className="size-5 accent-brand" checked={picked.includes(p.id)} disabled={!picked.includes(p.id) && picked.length >= 4} onChange={() => setPicked((l) => (l.includes(p.id) ? l.filter((x) => x !== p.id) : [...l, p.id]))} />Compare<span className="sr-only"> {p.name}</span></label></div>
              {p.summary && <p className="line-clamp-2">{p.summary}</p>}
              <dl className="grid gap-2.5">{TIERS.filter((t) => p.costs[t].length).map((t) => <div key={t} className="flex items-center gap-3"><dt className="flex items-center gap-2 w-24"><span aria-hidden className={`w-3 h-3 rounded-sm ${tierStyle(t).bg}`} />{TIER_NAMES[t]}</dt><dd className="flex-1 flex flex-wrap gap-1.5">{[...new Set(p.techs[t])].slice(0, 7).map((id) => { const x = icons.get(id); return x ? <span key={id} title={x.name}><TechIcon tech={x} size={19} /><span className="sr-only">{x.name}, </span></span> : null; })}</dd><dd className="num">{fmt(p.costs[t][stage] ?? 0)}</dd></div>)}</dl>
              <p className="text-soft text-[.95rem] mt-auto">Costs are monthly for {SCALES[p.scale as keyof typeof SCALES].toLowerCase()}. Changed {day(p.updatedAt)}, {p.versions} {p.versions === 1 ? "version" : "versions"}.</p>
              {can && (sure === p.id ? <div className="flex flex-wrap items-center gap-2" role="alertdialog" aria-label={`Delete ${p.name}?`}><p className="flex-1">Delete it with all its versions?</p><button autoFocus className="btn btn-small" onClick={() => setSure(null)}>Keep it</button><button className="btn btn-small btn-bad" onClick={() => { setSure(null); setPicked((l) => l.filter((x) => x !== p.id)); void act(() => call("DELETE", `/projects/${p.id}`), `${p.name} was deleted.`); }}>Delete</button></div>
                : <div className="flex flex-wrap gap-2 border-t pt-4"><button className="btn btn-small" onClick={() => void act(() => call("POST", `/projects/${p.id}/duplicate`, {}), "Copied.")} aria-label={`Copy ${p.name}`}><Copy size={15} aria-hidden />Copy</button>
                  {targets.length > 0 && <label className="btn btn-small relative"><FolderInput size={15} aria-hidden />Move<select aria-label={`Move ${p.name} to another workspace`} className="absolute inset-0 opacity-0" value="" onChange={(e) => void act(() => call("POST", `/projects/${p.id}/move`, { workspaceId: e.target.value }), "Moved.")}><option value="" disabled>Move to…</option>{targets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
                  <button className="btn btn-small ml-auto" onClick={() => setSure(p.id)} aria-label={`Delete ${p.name}`}><Trash2 size={15} aria-hidden />Delete</button></div>)}
            </li>
          );
        })}</ul>
      )}
    </Page>
  );
}
