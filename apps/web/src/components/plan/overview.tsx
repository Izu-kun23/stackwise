"use client";
import { BUDGETS, EXPERIENCE, FEATURES, PLATFORMS, PROJECT_TYPES, REGIONS, SCALES, SKILLS, TIERS, type Tier } from "@stackwise/core";
import { ArrowRight, Pencil } from "lucide-react";
import { useState } from "react";
import { Drawer, TechIcon, TIER_TEXT, tierStyle } from "../bits";
import { useShared } from "../providers";
import { RequirementsForm, formReady } from "../requirements-form";
import { count } from "@/lib/format";
import { stageOf, usePlan } from "./context";

export function Overview({ go }: { go: (tab: "stacks" | "compare" | "costs", stack?: Tier) => void }) {
  const { blueprint: b, input, setAnalysis, readOnly } = usePlan();
  const { fmt } = useShared();
  const [editing, setEditing] = useState(false), [form, setForm] = useState(input.analysis);
  const r = b.requirements, stage = stageOf(b), c = b.complexity;
  const facts: [string, string][] = [["Kind of project", PROJECT_TYPES[r.projectType]], ["Runs on", r.platforms.map((p) => PLATFORMS[p]).join(", ")], ["Who signs in", r.roles.join(", ") || "Nobody"], ["Main market", REGIONS[r.region]], ["Expected size", SCALES[r.scale]], ["Budget", BUDGETS[r.budget]], ["Experience", EXPERIENCE[r.experience]], ...(r.skills.length ? [["Languages known", r.skills.map((s) => SKILLS[s]).join(", ")] as [string, string]] : [])];

  return (
    <div className="space-y-12">
      <section aria-labelledby="answer">
        <h2 id="answer" className="text-2xl sm:text-3xl max-w-[30ch]">{b.comparison.verdict.tier === "free" ? "Start with the free stack" : "The paid stack makes more sense"}</h2>
        <p className="mt-3 text-lg max-w-[62ch]">{b.comparison.verdict.text.replace(/^(Start with the free stack|The paid stack makes more sense here)[^.]*?[.,]\s*/, "").replace(/\$[\d,.]*\d/g, (m) => fmt(Number(m.replace(/[$,]/g, "")), true)).replace(/^./, (x) => x.toUpperCase())}</p>
        <div className="mt-6 grid md:grid-cols-2 gap-5">
          {TIERS.map((t) => {
            const s = b.stacks[t], st = tierStyle(t);
            const unique = [...new Set(s.picks.map((p) => p.techId))].map((id) => b.technologies[id]!);
            return (
              <div key={t} className="panel overflow-hidden flex flex-col">
                <div className="border-b px-5 py-3 min-h-13 flex items-center justify-between gap-3"><h3 className="text-lg flex items-center gap-2.5"><span aria-hidden className={`dot ${st.bg}`} />{TIER_TEXT[t]}</h3>{b.comparison.verdict.tier === t && <span className="pill">Suggested</span>}</div>
                <div className="p-5 flex-1 flex flex-col gap-5">
                  <p><span className="num text-4xl">{fmt(s.costs[stage]!.total)}</span> <span className="text-soft">a month with {count(s.costs[stage]!.mau)} users</span></p>
                  <ul className="flex flex-wrap gap-x-5 gap-y-2.5">{unique.map((x) => <li key={x.id} className="flex items-center gap-2"><TechIcon tech={x} size={18} />{x.name}</li>)}</ul>
                  <button className="btn mt-auto self-start" onClick={() => go("stacks", t)}>See why each was chosen<ArrowRight size={17} aria-hidden /></button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="level" className="grid lg:grid-cols-[1fr_1.4fr] gap-8 lg:gap-12">
        <div>
          <h2 id="level" className="text-2xl">{c.label}</h2>
          <div className="mt-4 flex gap-1.5" role="img" aria-label={`Level ${c.level} of 4`}>{[1, 2, 3, 4].map((n) => <span key={n} className={`h-3 flex-1 rounded-sm ${n <= c.level ? "bg-violet" : "bg-edge"}`} />)}</div>
          <p className="mt-2 text-soft">Level {c.level} of 4</p>
          <p className="mt-4 max-w-[50ch]">{c.guidance}</p>
        </div>
        <div className="panel scroll-x" tabIndex={0} role="region" aria-label="What makes the project simple or complex">
          <table className="w-full min-w-[26rem]"><caption className="sr-only">What makes the project simple or complex</caption>
            <tbody>{c.factors.map((f) => (
              <tr key={f.key} className="border-b last:border-0"><th scope="row" className="text-left font-semibold px-4 py-2.5 align-top">{f.label}</th><td className="px-2 py-2.5 align-top text-soft">{f.reason}</td>
                <td className="px-4 py-2.5 align-top"><span className="flex gap-1 pt-2" role="img" aria-label={`${f.score} of 3`}>{[1, 2, 3].map((n) => <span key={n} className={`size-2.5 rounded-full ${n <= f.score ? "bg-violet" : "bg-edge"}`} />)}</span></td></tr>
            ))}</tbody></table>
        </div>
      </section>

      <section aria-labelledby="needs">
        <div className="flex flex-wrap items-center gap-4 justify-between"><h2 id="needs" className="text-2xl">What the plan is based on</h2>{!readOnly && <button className="btn btn-small" onClick={() => { setForm(input.analysis); setEditing(true); }}><Pencil size={16} aria-hidden />Edit requirements</button>}</div>
        {r.summary && <p className="mt-3 max-w-[70ch]">{r.summary}</p>}
        <dl className="mt-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-4">{facts.map(([k, v]) => <div key={k}><dt className="text-soft text-[.95rem]">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
        <p className="mt-5 max-w-[80ch]"><span className="font-semibold">Features:</span> {r.features.map((f) => FEATURES[f]).join(", ") || "Content pages only"}.</p>
        {b.assumptions.length > 0 && <p className="mt-3 max-w-[80ch] text-warn"><span className="font-semibold">Assumed, because you did not say:</span> {b.assumptions.map((a) => `${a.label.toLowerCase()} (${a.value})`).join(", ")}.</p>}
      </section>

      {editing && (
        <Drawer title="Edit requirements" onClose={() => setEditing(false)}>
          <RequirementsForm analysis={form} onChange={setForm} />
          <div className="sticky bottom-0 -mx-5 -mb-5 mt-8 px-5 py-4 bg-panel border-t flex gap-3"><button className="btn btn-main" disabled={!formReady(form)} onClick={() => { setAnalysis(form); setEditing(false); }}>Work it out again</button><button className="btn" onClick={() => setEditing(false)}>Cancel</button></div>
        </Drawer>
      )}
    </div>
  );
}
