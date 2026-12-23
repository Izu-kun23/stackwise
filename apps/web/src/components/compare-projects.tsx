"use client";
import { PROJECT_TYPES, SCENARIOS, SLOTS, SLOT_ORDER, totalDays, type Blueprint, type Tier } from "@stackwise/core";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { call, messageOf, type Project, type ProjectCard } from "@/lib/api";
import { Busy, Notice, Page, TechIcon, tierStyle, TIER_TEXT } from "./bits";
import { useSignInGate } from "./plan/load";
import { CurrencyPicker, useShared } from "./providers";

const mean = (b: Blueprint, t: Tier, k: "lockIn" | "maintenance" | "performance" | "scalability") => { const l = b.stacks[t].picks.filter((p) => !["vcs", "monitoring", "analytics"].includes(p.slot)).map((p) => b.technologies[p.techId]!.ratings[k]); return l.reduce((a, x) => a + x, 0) / (l.length || 1); };

/** Puts up to four saved architectures side by side. The same project can appear twice, once for each stack. */
export function CompareProjects() {
  const router = useRouter(), params = useSearchParams(), gate = useSignInGate(), { fmt } = useShared();
  const [all, setAll] = useState<ProjectCard[] | null>(null), [cache, setCache] = useState<Record<string, Project>>({}), [error, setError] = useState("");
  const cols = (params.get("ids") ?? "").split(",").filter(Boolean).slice(0, 4).map((x) => { const [id, t] = x.split(":"); return { id: id!, tier: (t === "free" || t === "paid" ? t : null) as Tier | null }; });
  const set = (l: { id: string; tier: Tier | null }[]) => router.replace(`/compare?ids=${l.map((c) => (c.tier ? `${c.id}:${c.tier}` : c.id)).join(",")}`, { scroll: false });
  useEffect(() => { call<ProjectCard[]>("GET", "/projects").then(setAll).catch((e) => { if (!gate(e)) setError(messageOf(e)); }); }, []); // eslint-disable-line
  const key = cols.map((c) => c.id).join();
  useEffect(() => { for (const id of new Set(key.split(",").filter(Boolean))) if (!cache[id]) call<Project>("GET", `/projects/${id}`).then((p) => setCache((c) => ({ ...c, [id]: p }))).catch((e) => { if (!gate(e)) setError(messageOf(e)); }); }, [key]); // eslint-disable-line
  if (error) return <Page title="Compare projects"><Notice tone="bad" action={<Link href="/compare" className="btn btn-small" onClick={() => setError("")}>Start again</Link>}>{error}</Notice></Page>;
  if (!all) return <Busy />;
  const ready = cols.flatMap((c) => { const p = cache[c.id]; return p ? [{ id: c.id, p, b: p.blueprint, tier: c.tier ?? p.blueprint.comparison.verdict.tier }] : []; });
  const slots = SLOT_ORDER.filter((s) => ready.some((c) => c.b.stacks[c.tier].picks.some((p) => p.slot === s)));
  const best = (v: number[], low = true) => (ready.length > 1 && Math.max(...v) - Math.min(...v) > 0.05 ? v.indexOf(low ? Math.min(...v) : Math.max(...v)) : -1);
  const row = (name: string, v: number[], text: (n: number) => string, low = true) => { const i = best(v, low); return <tr key={name} className="border-t"><th scope="row" className="text-left font-semibold p-4">{name}</th>{v.map((n, j) => <td key={j} className={`p-4 ${i === j ? "bg-mark-wash text-mark font-semibold" : ""}`}>{text(n)}{i === j && <span className="sr-only"> (best)</span>}</td>)}</tr>; };
  const word = (low: string, mid: string, high: string) => (n: number) => (n < 2 ? low : n < 3 ? mid : high);
  return (
    <Page title="Compare projects" intro="Put up to four saved plans side by side. Add the same project twice to set its free and paid stacks against each other." actions={<CurrencyPicker />}>
      {cols.length < 4 && <div className="mb-6 max-w-md"><label className="label" htmlFor="add">Add a project</label><select id="add" className="field" value="" onChange={(e) => { const id = e.target.value, had = cols.find((c) => c.id === id); set([...cols, { id, tier: had ? ((had.tier ?? cache[id]?.blueprint.comparison.verdict.tier) === "free" ? "paid" : "free") : null }]); }}><option value="" disabled>{all.length ? "Choose…" : "You have no saved projects yet"}</option>{all.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>}
      {ready.length > 0 && <div className="panel scroll-x" tabIndex={0} role="region" aria-label="Compared projects"><table className="w-full" style={{ minWidth: `${12 + ready.length * 14}rem` }}>
        <thead><tr className="text-left align-top"><th className="p-4 w-48"><span className="sr-only">Point</span></th>{ready.map((c, i) => <th key={i} className="p-4 font-normal"><Link className="font-display font-semibold text-lg hover:underline" href={`/projects/${c.id}`}>{c.b.requirements.name}</Link><p className="text-soft">{PROJECT_TYPES[c.b.requirements.projectType]}, level {c.b.complexity.level}</p>
          <div className="mt-3 flex flex-wrap gap-2"><select aria-label={`Stack for ${c.b.requirements.name}`} className={`field !w-auto !min-h-9 !py-1 font-semibold ${tierStyle(c.tier).wash} ${tierStyle(c.tier).text}`} value={c.tier} onChange={(e) => set(cols.map((x, j) => (j === i ? { ...x, tier: e.target.value as Tier } : x)))}><option value="free">{TIER_TEXT.free}</option><option value="paid">{TIER_TEXT.paid}</option></select><button className="btn btn-small" onClick={() => set(cols.filter((_, j) => j !== i))} aria-label={`Take ${c.b.requirements.name} out`}>Take out</button></div></th>)}</tr></thead>
        <tbody>
          {SCENARIOS.map((s, i) => row(`Monthly at ${s.mau.toLocaleString("en-GB")} users`, ready.map((c) => c.b.stacks[c.tier].costs[i]!.total), (n) => fmt(n)))}
          {row("Days to build, at most", ready.map((c) => totalDays(c.b.stacks[c.tier].roadmap)[1]), (n) => String(n))}
          {row("Services to look after", ready.map((c) => new Set(c.b.stacks[c.tier].picks.map((p) => p.techId)).size), (n) => String(n))}
          {row("Upkeep", ready.map((c) => mean(c.b, c.tier, "maintenance")), word("Little", "Some", "Regular"))}
          {row("Leaving a provider", ready.map((c) => mean(c.b, c.tier, "lockIn")), word("Easy", "Some effort", "Hard"))}
          {row("Pairs that need care", ready.map((c) => c.b.stacks[c.tier].compatibility.filter((x) => x.level === "caution" || x.level === "blocked").length), (n) => String(n))}
          {slots.map((s) => <tr key={s} className="border-t"><th scope="row" className="text-left font-semibold p-4">{SLOTS[s]}</th>{ready.map((c, i) => { const p = c.b.stacks[c.tier].picks.find((x) => x.slot === s), t = p && c.b.technologies[p.techId]; return <td key={i} className="p-4">{t ? <span className="flex items-center gap-2.5"><TechIcon tech={t} size={20} />{t.name}</span> : <span className="text-soft">Not used</span>}</td>; })}</tr>)}
        </tbody></table></div>}
      {ready.length > 1 && <p className="mt-2 text-soft">Yellow marks the best value in a row.</p>}
      {ready.length < cols.length && <Busy />}
    </Page>
  );
}
