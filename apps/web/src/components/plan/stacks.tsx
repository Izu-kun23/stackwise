"use client";
import { isTrusted, SLOTS, SLOT_ORDER, TIER_NAMES, TIERS, type Slot } from "@stackwise/core";
import { ArrowRight, Plus, RotateCcw, Undo2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Notice, TechIcon, TIER_ABOUT, TierSwitch, tierStyle, TIER_TEXT } from "../bits";
import { useShared } from "../providers";
import { stageOf, usePlan } from "./context";
import { priceOf } from "./price";

/** What the last change did to the rest of the plan. */
export function ChangeSummary() {
  const { change, clearChange, blueprint: b } = usePlan();
  const { fmt } = useShared();
  if (!change) return null;
  const { diff } = change, stage = stageOf(b), m = diff.monthly[stage]!;
  const name = (id: string | null) => (id ? (b.technologies[id]?.name ?? id) : "nothing");
  const delta = m.after - m.before;
  return (
    <section aria-live="polite" aria-label="What changed" className="panel !border-teal p-5">
      <div className="flex items-start gap-4">
        <h3 className="flex-1 text-lg">{Math.abs(delta) < 0.5 ? `The ${TIER_TEXT[change.tier].toLowerCase()} costs the same: ${fmt(m.after)} a month` : `The ${TIER_TEXT[change.tier].toLowerCase()} now costs ${fmt(m.after)} a month, ${fmt(Math.abs(delta))} ${delta > 0 ? "more" : "less"}`}</h3>
        <button className="btn btn-small" onClick={change.undo}><Undo2 size={16} aria-hidden />Undo</button>
        <button className="btn btn-small btn-quiet" onClick={clearChange} aria-label="Close"><X size={18} aria-hidden /></button>
      </div>
      {diff.changes.length ? <ul className="mt-3 space-y-1">{diff.changes.map((c) => <li key={c.slot}><span className="font-semibold">{SLOTS[c.slot as Slot]}:</span> {c.before ? (c.after ? `${name(c.before)} was replaced by ${name(c.after)}` : `${name(c.before)} was removed`) : `${name(c.after)} was added`}</li>)}</ul> : <p className="mt-2">Nothing else had to change.</p>}
      {diff.newWarnings.length > 0 && <div className="mt-4 space-y-2">{diff.newWarnings.map((w) => <Notice key={w}>{w}</Notice>)}</div>}
    </section>
  );
}

export function AddPart() {
  const { blueprint: b, tier, choose, open } = usePlan();
  const [slot, setSlot] = useState<Slot | "">(""), [wait, setWait] = useState<Slot | null>(null);
  const have = new Set(b.stacks[tier].picks.map((p) => p.slot));
  const missing = SLOT_ORDER.filter((s) => !have.has(s));
  useEffect(() => { if (wait && have.has(wait)) { open(wait); setWait(null); } });
  if (!missing.length) return null;
  return (
    <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => {
      e.preventDefault();
      if (!slot) return;
      const s = slot;
      // Start from the first technology that works here. The panel that opens next lists the others.
      void api.technologies().then((all) => {
        const used = new Set(b.stacks[tier].picks.map((p) => p.techId));
        const fit = all.filter((t) => t.slots.includes(s)).sort((x, y) => Number(isTrusted(y)) - Number(isTrusted(x)));
        const first = fit.find((t) => used.has(t.id)) ?? fit.find((t) => t.integrations.some((i) => used.has(i)) && (tier !== "free" || t.cost.plans.some((p) => !p.paid))) ?? fit[0];
        if (first) { setWait(s); choose(s, first.id); }
      }).catch(() => {});
      setSlot("");
    }}>
      <div><label className="label" htmlFor="add-part">Add a part</label><select id="add-part" className="field" value={slot} onChange={(e) => setSlot(e.target.value as Slot)}><option value="">Choose…</option>{missing.map((s) => <option key={s} value={s}>{SLOTS[s]}</option>)}</select></div>
      <button className="btn" disabled={!slot}><Plus size={17} aria-hidden />Add</button>
    </form>
  );
}

export function Stacks() {
  const { blueprint: b, tier, setTier, open, readOnly, input, choose } = usePlan();
  const { fmt } = useShared();
  const s = b.stacks[tier], stage = stageOf(b);
  const care = s.compatibility.filter((c) => c.level === "caution" || c.level === "blocked");
  const removed = Object.entries(input.overrides[tier]).filter(([, v]) => v === null).map(([k]) => k as Slot);
  const shown = new Set<string>();
  return (
    <div className="space-y-7">
      <div><TierSwitch tier={tier} onChange={setTier} note={(t) => fmt(b.stacks[t].costs[stage]!.total)} /><p className="mt-3 text-soft max-w-[70ch]">{TIER_ABOUT[tier]}</p></div>
      <ChangeSummary />
      <ul className="grid grid-cols-[minmax(0,1fr)] xl:grid-cols-2 gap-4">
        {s.picks.map((p) => {
          const t = b.technologies[p.techId]!, repeat = shown.has(t.id);
          shown.add(t.id);
          const across = new Map([...TIERS].reverse().filter((l) => l !== tier).map((l) => [b.stacks[l].picks.find((x) => x.slot === p.slot)?.techId, l] as const));
          // The other levels' choices come first, then the strongest trusted options.
          const options = p.alternatives.filter((x) => x.trusted && !x.blocked && !x.unsuited).sort((x, y) => Number(across.has(y.techId)) - Number(across.has(x.techId))).slice(0, 3);
          return (
            <li key={p.slot} aria-label={SLOTS[p.slot]} className="panel flex flex-col">
              <div className="p-5 flex items-start gap-4">
                <TechIcon tech={t} size={24} tile />
                <div className="flex-1 min-w-0"><h3 className="text-lg">{t.name}</h3><p className="text-soft">{SLOTS[p.slot]}</p></div>
                <div className="flex flex-col items-end gap-1.5"><span className="pill"><span aria-hidden className={`dot ${tierStyle(tier).bg}`} />{priceOf(s, t, stage, fmt, repeat)}</span>{p.chosenByUser && <span className="text-teal font-medium">Your choice</span>}</div>
              </div>
              <div className="px-5 pb-5 flex-1"><p>{p.explanation}</p>{!repeat && p.tradeoffs[0] && <p className="mt-2 text-soft"><span className="font-medium text-ink">Weak point:</span> {p.tradeoffs[0]}</p>}
                {p.notFree && <p className="mt-2 text-soft"><span className="font-medium text-ink">Why it is not free:</span> {p.notFree}.</p>}
                {p.sameBecause && <p className="mt-2 text-soft"><span className="font-medium text-ink">Same as the free stack:</span> {p.sameBecause}.</p>}</div>
              {options.length > 0 && <div className="border-t px-5 py-4"><p className="text-soft mb-2.5">Other trusted options</p><ul className="space-y-2.5">{options.map((o) => { const x = b.technologies[o.techId]!, level = across.get(o.techId); return <li key={o.techId} className="flex gap-3"><span className="pt-0.5"><TechIcon tech={x} size={18} /></span><p className="min-w-0"><span className="font-medium">{x.name}</span>{level && <span className={`ml-2 ${tierStyle(level).text}`}>in the {TIER_NAMES[level].toLowerCase()} stack</span>} <span className="text-soft">Better when {x.betterWhen}.{o.alsoChanges && ` ${o.alsoChanges}.`}</span></p></li>; })}</ul></div>}
              <div className="border-t px-5 py-3 flex justify-end"><button className="btn btn-small" onClick={() => open(p.slot)}>{readOnly ? "Details" : "Details and swaps"}<ArrowRight size={15} aria-hidden /></button></div>
            </li>
          );
        })}
      </ul>
      {!readOnly && <div className="flex flex-wrap items-end gap-x-8 gap-y-4 justify-between"><AddPart />{removed.length > 0 && <p className="flex flex-wrap items-center gap-2">Removed: {removed.map((x) => <button key={x} className="btn btn-small" onClick={() => choose(x, undefined)}><RotateCcw size={15} aria-hidden />{SLOTS[x]}</button>)}</p>}</div>}
      <section aria-labelledby="fit">
        <h2 id="fit" className="text-2xl mb-4">How the parts fit together</h2>
        {care.length > 0 && <div className="space-y-2 mb-4">{care.map((c) => <Notice key={c.a + c.b + c.note} tone={c.level === "blocked" ? "bad" : "warn"}><span className="font-semibold">{b.technologies[c.a]!.name} and {b.technologies[c.b]!.name}:</span> {c.note}</Notice>)}</div>}
        <ul className="grid md:grid-cols-2 gap-x-10 gap-y-3">{s.compatibility.filter((c) => !care.includes(c)).map((c) => <li key={c.a + c.b + c.note}><span className="font-semibold">{b.technologies[c.a]!.name} and {b.technologies[c.b]!.name}.</span> <span className="text-soft">{c.note}</span></li>)}</ul>
      </section>
    </div>
  );
}
