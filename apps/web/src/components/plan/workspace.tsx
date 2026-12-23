"use client";
import { diffStacks, type Analysis, type Blueprint, type BlueprintInput, type DiagramEdits, type Slot, type Tier } from "@stackwise/core";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, CircleDollarSign, Columns2, FileText, Gauge, History as Clock, Layers, ListChecks, MessageSquare, Save, Waypoints } from "lucide-react";
import { api, ApiFailure, call, messageOf, type Project, type Workspace } from "@/lib/api";
import { auth } from "@/lib/auth";
import { writeDraft } from "@/lib/draft";
import { Busy, Notice, TIER_TEXT } from "../bits";
import { CurrencyPicker, useShared } from "../providers";
import { PlanCtx, stageOf, type Change, type Plan } from "./context";
import { Overview } from "./overview";
import { Stacks } from "./stacks";
import { ComparePanel } from "./compare";
import { Roadmap } from "./roadmap";
import { Documents } from "./documents";
import { Discussion, History } from "./together";
import { PartDrawer } from "./part-drawer";

const Architecture = dynamic(() => import("./architecture").then((m) => m.Architecture), { ssr: false, loading: () => <Busy text="Drawing the diagram" /> });
const Costs = dynamic(() => import("./costs").then((m) => m.Costs), { ssr: false, loading: () => <Busy text="Adding up costs" /> });

const TABS = { overview: "Overview", stacks: "Stacks", compare: "Free or paid", architecture: "Architecture", costs: "Costs", roadmap: "Roadmap", documents: "Documents", history: "History", discussion: "Discussion" } as const;
type Tab = keyof typeof TABS;
const GROUPS: [string, Tab[]][] = [["Recommendation", ["overview", "stacks", "compare"]], ["Build", ["architecture", "costs", "roadmap", "documents"]], ["Team", ["history", "discussion"]]];
const ICON = { overview: Gauge, stacks: Layers, compare: Columns2, architecture: Waypoints, costs: CircleDollarSign, roadmap: ListChecks, documents: FileText, history: Clock, discussion: MessageSquare };

export function PlanWorkspace({ initial, project: first }: { initial: { input: BlueprintInput; blueprint: Blueprint }; project: Project | null }) {
  const router = useRouter(), params = useSearchParams();
  const { say, fmt } = useShared();
  const session = auth.useSession();
  const [project, setProject] = useState(first);
  const [input, setInput] = useState(initial.input);
  const [blueprint, setBlueprint] = useState(initial.blueprint);
  const [saved, setSaved] = useState(JSON.stringify(initial.input));
  const [busy, setBusy] = useState(false), [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [change, setChange] = useState<Change | null>(null);
  const [part, setPart] = useState<Slot | null>(null);
  const [spaces, setSpaces] = useState<Workspace[] | null>(null), [space, setSpace] = useState("");
  const turn = useRef(0);

  const readOnly = project?.role === "viewer";
  const dirty = !!project && JSON.stringify(input) !== saved;
  const asked = params.get("tab") as Tab | null;
  const tab: Tab = asked && asked in TABS && (project || !["history", "discussion"].includes(asked)) ? asked : "overview";
  const tier: Tier = params.get("stack") === "paid" ? "paid" : params.get("stack") === "free" ? "free" : blueprint.comparison.verdict.tier;
  const go = useCallback((next: { tab?: Tab; stack?: Tier }) => {
    const q = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(next)) q.set(k, v);
    window.history.replaceState(null, "", `?${q}`);
  }, []);

  useEffect(() => { if (!project) writeDraft(input); }, [project, input]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const signedIn = !!session.data;
  useEffect(() => {
    if (project || !signedIn) return;
    call<Workspace[]>("GET", "/workspaces").then((w) => { const mine = w.filter((x) => x.role !== "viewer"); setSpaces(mine); setSpace(mine[0]?.id ?? ""); }).catch((e) => say(messageOf(e), true));
  }, [project, signedIn, say]);

  /** Works the plan out again. If a newer change has started since, this result is dropped. */
  const update = useCallback(async (next: BlueprintInput, show?: Tier) => {
    const mine = ++turn.current, before = { input, blueprint };
    setInput(next); setBusy(true);
    try {
      const b = await api.blueprint(next);
      if (mine !== turn.current) return;
      setBlueprint(b);
      if (show) setChange({ tier: show, diff: diffStacks(before.blueprint.stacks[show], b.stacks[show]), undo: () => { turn.current++; setInput(before.input); setBlueprint(before.blueprint); setChange(null); } });
      else setChange(null);
    } catch (e) {
      if (mine !== turn.current) return;
      setInput(before.input); say(messageOf(e), true);
    } finally { if (mine === turn.current) setBusy(false); }
  }, [input, blueprint, say]);

  const replace = useCallback((p: Project) => {
    turn.current++;
    setProject((old) => ({ ...p, role: p.role ?? old?.role }));
    setInput(p.input); setBlueprint(p.blueprint); setSaved(JSON.stringify(p.input)); setChange(null); setConflict(false); setBusy(false);
  }, []);

  async function save() {
    setSaving(true);
    try {
      if (project) { replace(await call<Project>("PUT", `/projects/${project.id}`, { input, revision: project.revision })); say("Saved."); }
      else {
        const { id } = await call<{ id: string }>("POST", "/projects", { workspaceId: space, input });
        writeDraft(null);
        router.push(`/projects/${id}`);
      }
    } catch (e) { if (e instanceof ApiFailure && e.code === "changed_elsewhere") setConflict(true); else say(messageOf(e), true); }
    finally { setSaving(false); }
  }
  async function reload() { try { replace(await call<Project>("GET", `/projects/${project!.id}`)); } catch (e) { say(messageOf(e), true); } }
  async function refresh() {
    try { replace(await call<Project>("POST", `/projects/${project!.id}/refresh`, { revision: project!.revision })); say("Updated to current prices."); }
    catch (e) { say(messageOf(e), true); }
  }

  const plan = useMemo<Plan>(() => ({
    input, blueprint, tier, readOnly, busy, project, change, dirty, replace,
    setTier: (t) => go({ stack: t }),
    clearChange: () => setChange(null),
    open: setPart,
    choose: (slot, id) => {
      const mine = { ...input.overrides[tier] };
      if (id === undefined) delete mine[slot]; else mine[slot] = id;
      void update({ ...input, overrides: { ...input.overrides, [tier]: mine } }, tier);
    },
    setAnalysis: (a: Analysis) => void update({ ...input, analysis: a }),
    setEdits: (e: DiagramEdits) => setInput((i) => ({ ...i, edits: { ...i.edits, [tier]: e } })),
  }), [input, blueprint, tier, readOnly, busy, project, change, dirty, replace, go, update]);

  const stage = stageOf(blueprint);
  const r = blueprint.requirements;

  return (
    <PlanCtx value={plan}>
      <div className="lg:sticky lg:top-0 z-20 border-b bg-side px-4 sm:px-8 py-2.5 lg:min-h-14 flex flex-wrap items-center gap-x-6 gap-y-3 justify-between">
          <div className="min-w-0 flex items-center gap-2.5">
            {project ? <Link href="/dashboard" className="no-print text-soft hover:text-ink font-medium">Projects</Link> : <Link href="/new" className="no-print text-soft hover:text-ink font-medium">New plan</Link>}
            <ChevronRight size={15} aria-hidden className="no-print text-soft shrink-0" />
            <h1 className="text-lg min-w-0 break-words">{r.name}</h1>
            {project && dirty && <span className="pill no-print"><span aria-hidden className="dot bg-warn" />Unsaved</span>}
          </div>
          <div className="no-print flex flex-wrap items-center gap-3">
            <CurrencyPicker />
            {project && !readOnly && dirty && <button className="btn" onClick={() => { turn.current++; setInput(project.input); setBlueprint(project.blueprint); setChange(null); setBusy(false); }}>Discard changes</button>}
            {project && !readOnly && <button className="btn btn-main" disabled={!dirty || saving || busy} onClick={() => void save()}><Save size={18} aria-hidden />{saving ? "Saving…" : dirty ? "Save changes" : "Saved"}</button>}
            {!project && signedIn && spaces && spaces.length > 1 && <select aria-label="Workspace to save in" className="field !w-auto" value={space} onChange={(e) => setSpace(e.target.value)}>{spaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>}
            {!project && signedIn && <button className="btn btn-main" disabled={!space || saving || busy} onClick={() => void save()}><Save size={18} aria-hidden />{saving ? "Saving…" : "Save project"}</button>}
            {!project && !session.isPending && !signedIn && <Link href="/signup?next=/plan" className="btn btn-main"><Save size={18} aria-hidden />Create an account to save</Link>}
          </div>
      </div>

      <div className="flex-1 grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[14rem_minmax(0,1fr)] print:block">
        <nav aria-label="Parts of the plan" className="no-print border-b lg:border-b-0 lg:border-r bg-side scroll-x lg:overflow-visible">
          <div className="flex lg:flex-col gap-1 lg:gap-5 min-w-max lg:min-w-0 px-3 py-2 lg:py-5 lg:sticky lg:top-14">
            {GROUPS.filter(([name]) => project || name !== "Team").map(([name, tabs]) => (
              <div key={name} className="flex lg:flex-col gap-1 lg:gap-0"><p className="nav-head hidden lg:block">{name}</p>
                {tabs.map((t) => { const I = ICON[t]; return <button key={t} ref={t === tab ? (el) => { const box = el?.closest("nav"); if (el && box) box.scrollLeft = el.offsetLeft - box.offsetLeft - 24; } : undefined} aria-current={t === tab ? "page" : undefined} onClick={() => go({ tab: t })} className="nav-item lg:w-full"><I size={17} aria-hidden />{TABS[t]}</button>; })}</div>
            ))}
          </div>
        </nav>
        <div className="min-w-0 px-4 sm:px-8 pt-7"><div className="mx-auto max-w-6xl">
        <div className="space-y-3 mb-6 empty:hidden no-print">
          {readOnly && <Notice tone="plain">You can view and discuss this project. Ask an owner of the workspace if you need to change it.</Notice>}
          {conflict && <Notice tone="bad" action={<button className="btn btn-small" onClick={() => void reload()}>Load their version</button>}>Someone else saved this project while you were working. Loading their version replaces your unsaved changes.</Notice>}
          {!!project?.outdated.length && <Notice action={!readOnly && <button className="btn btn-small" disabled={dirty} title={dirty ? "Save or discard your changes first" : undefined} onClick={() => void refresh()}>Update the plan</button>}>Prices or limits have changed since this was saved: {project.outdated.join(", ")}.</Notice>}
        </div>

        <div aria-busy={busy}>
          {tab === "overview" && <Overview go={(t, s) => go({ tab: t, ...(s ? { stack: s } : {}) })} />}
          {tab === "stacks" && <Stacks />}
          {tab === "compare" && <ComparePanel />}
          {tab === "architecture" && <Architecture />}
          {tab === "costs" && <Costs />}
          {tab === "roadmap" && <Roadmap />}
          {tab === "documents" && <Documents />}
          {tab === "history" && project && <History />}
          {tab === "discussion" && project && <Discussion />}
        </div>
        <p className="sr-only" role="status">{busy ? "Working out the plan" : `${TIER_TEXT[tier]}: ${fmt(blueprint.stacks[tier].costs[stage]!.total)} a month at your expected size`}</p>
        </div></div>
      </div>
      {part && <PartDrawer slot={part} onClose={() => setPart(null)} />}
    </PlanCtx>
  );
}
