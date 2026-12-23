"use client";
import { BUDGETS, COMPLIANCE, EXPERIENCE, FEATURES, HOSTING_PREFS, PLATFORMS, PROJECT_TYPES, REGIONS, SCALES, SKILLS, type Analysis, type Requirements } from "@stackwise/core";
import { useId, useState } from "react";

export function Chips<T extends string>({ legend, options, value, onChange, hint, quotes, onPoint }: { legend: string; options: Record<T, string>; value: T[]; onChange: (v: T[]) => void; hint?: string; quotes?: Record<string, string>; onPoint?: (key: string | null) => void }) {
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      {hint && <p className="text-soft text-[.95rem] -mt-1 mb-2">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {(Object.keys(options) as T[]).map((k) => {
          const on = value.includes(k);
          return (
            <label key={k} onMouseEnter={() => onPoint?.(k)} onMouseLeave={() => onPoint?.(null)} title={quotes?.[k] ? `From your words: “${quotes[k]}”` : undefined}
              className={`inline-flex items-center gap-2 min-h-10 px-3 rounded-md border cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-violet ${on ? "bg-brand text-white border-[#8f55f7]" : "bg-panel border-edge hover:bg-sunk"}`}>
              <input type="checkbox" className="sr-only" checked={on} onChange={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])} onFocus={() => onPoint?.(k)} onBlur={() => onPoint?.(null)} />
              {options[k]}{on && quotes?.[k] && <span aria-hidden className="size-2 rounded-full bg-mark" />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Pick<T extends string>({ label, options, value, onChange, assumed, onPoint, field }: { label: string; options: Record<T, string>; value: T; onChange: (v: T) => void; assumed?: boolean; onPoint?: (key: string | null) => void; field?: string }) {
  const id = useId();
  return (
    <div onMouseEnter={() => field && onPoint?.(field)} onMouseLeave={() => onPoint?.(null)}>
      <label className="label" htmlFor={id}>{label}{assumed && <span className="font-normal text-warn"> (assumed)</span>}</label>
      <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value as T)}>{(Object.entries(options) as [T, string][]).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
    </div>
  );
}

export function RequirementsForm({ analysis, onChange, onPoint }: { analysis: Analysis; onChange: (a: Analysis) => void; onPoint?: (key: string | null) => void }) {
  const r = analysis.requirements;
  const [roles, setRoles] = useState(r.roles.join(", "));
  const id = useId();
  const set = <K extends keyof Requirements>(k: K, v: Requirements[K]) => onChange({ ...analysis, requirements: { ...r, [k]: v }, known: [...new Set([...analysis.known, k])] });
  const guess = (k: string) => !analysis.known.includes(k);
  return (
    <div className="space-y-7">
      <div className="grid sm:grid-cols-2 gap-5">
        <div><label className="label" htmlFor={`${id}n`}>Project name</label><input id={`${id}n`} className="field" maxLength={80} value={r.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!r.name.trim()} />{!r.name.trim() && <p className="text-bad mt-1">Enter a name.</p>}</div>
        <Pick label="Kind of project" options={PROJECT_TYPES} value={r.projectType} onChange={(v) => set("projectType", v)} field="projectType" onPoint={onPoint} />
        <Pick label="Monthly budget for services" options={BUDGETS} value={r.budget} onChange={(v) => set("budget", v)} assumed={guess("budget")} field="budget" onPoint={onPoint} />
        <Pick label="Expected size" options={SCALES} value={r.scale} onChange={(v) => set("scale", v)} assumed={guess("scale")} field="scale" onPoint={onPoint} />
        <Pick label="Main market" options={REGIONS} value={r.region} onChange={(v) => set("region", v)} assumed={guess("region")} field="region" onPoint={onPoint} />
        <Pick label="Your experience" options={EXPERIENCE} value={r.experience} onChange={(v) => set("experience", v)} assumed={guess("experience")} field="experience" onPoint={onPoint} />
        <Pick label="Servers" options={HOSTING_PREFS} value={r.hosting} onChange={(v) => set("hosting", v)} assumed={guess("hosting")} field="hosting" onPoint={onPoint} />
        <div><label className="label" htmlFor={`${id}r`}>Who signs in</label><input id={`${id}r`} className="field" value={roles} placeholder="Customer, Administrator" onChange={(e) => { setRoles(e.target.value); set("roles", [...new Set(e.target.value.split(",").map((x) => x.trim().slice(0, 40)).filter(Boolean))].slice(0, 12)); }} /></div>
      </div>
      <Chips legend={`Platforms${guess("platforms") ? " (assumed)" : ""}`} options={PLATFORMS} value={r.platforms} onChange={(v) => v.length && set("platforms", v)} />
      <Chips legend="Features" hint="A yellow dot means it came from your own words. The rest are what projects like this usually need." options={FEATURES} value={r.features} onChange={(v) => set("features", v)} quotes={analysis.evidence} onPoint={onPoint} />
      <Chips legend="Languages you know" options={SKILLS} value={r.skills} onChange={(v) => set("skills", v)} />
      <Chips legend="Rules it must meet" options={COMPLIANCE} value={r.compliance} onChange={(v) => set("compliance", v)} />
    </div>
  );
}
export const formReady = (a: Analysis) => !!a.requirements.name.trim() && a.requirements.platforms.length > 0;
