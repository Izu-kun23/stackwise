"use client";
import { PRICING_CLASSES, SLOTS, WEIGHTS, type ScorePart, type Slot, type Technology } from "@stackwise/core";
import { ExternalLink, RotateCcw, Trash2 } from "lucide-react";
import { checked } from "@/lib/format";
import { Drawer, TechIcon } from "../bits";
import { useShared } from "../providers";
import { stageOf, usePlan } from "./context";

export const SCORE_TEXT: Record<ScorePart, string> = { fit: "Fits what you need", cost: "Cost at your size", simplicity: "Easy to learn and run", skills: "Uses what you know", ecosystem: "Maturity and documentation", scale: "Performance and room to grow" };

export function TechFacts({ t }: { t: Technology }) {
  const c = checked(t.verifiedAt);
  return (
    <>
      <div className="grid sm:grid-cols-2 gap-6">
        <div><h3 className="text-base mb-2">Advantages</h3><ul className="list-disc pl-5 space-y-1">{t.advantages.map((x) => <li key={x}>{x}</li>)}</ul></div>
        <div><h3 className="text-base mb-2">Disadvantages</h3><ul className="list-disc pl-5 space-y-1">{t.limitations.map((x) => <li key={x}>{x}</li>)}</ul></div>
      </div>
      <div><h3 className="text-base mb-2">Price</h3><p>{PRICING_CLASSES[t.pricingClass]}. {t.pricingModel}.</p><p className="mt-1">Free: {t.freeTier}.</p>{t.cost.transactionFee && <p className="mt-1">Each payment: {t.cost.transactionFee}.</p>}<p className={`mt-1 text-[.95rem] ${c.stale ? "text-warn" : "text-soft"}`}>{c.text}</p></div>
      <p className="flex flex-wrap gap-x-5 gap-y-2">{([["Documentation", t.docs], ["Website", t.website], ["Prices", t.pricingUrl]] as const).map(([n, u]) => u && <a key={n} href={u} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1.5 font-semibold min-h-9">{n}<ExternalLink size={15} aria-hidden /><span className="sr-only">(opens a new tab)</span></a>)}</p>
    </>
  );
}

export function PartDrawer({ slot, onClose }: { slot: Slot; onClose: () => void }) {
  const { blueprint: b, tier, choose, readOnly, input, busy } = usePlan();
  const { fmt } = useShared();
  const p = b.stacks[tier].picks.find((x) => x.slot === slot);
  if (!p) return null;
  const t = b.technologies[p.techId]!, stage = stageOf(b);
  const line = b.stacks[tier].costs[stage]!.lines.find((l) => l.techId === t.id);
  return (
    <Drawer title={t.name} icon={<TechIcon tech={t} size={28} />} onClose={onClose}>
      <div className="space-y-7">
        <div><p className="text-soft">{SLOTS[slot]}. {t.description}</p><p className="mt-3 text-lg">{p.explanation}</p>{p.notFree && <p className="mt-3"><span className="font-medium">Why it is not free:</span> {p.notFree}.</p>}</div>
        {(p.reasons.length > 0 || p.tradeoffs.length > 0) && <div><h3 className="text-base mb-2">For this project</h3><ul className="space-y-1.5">{p.reasons.map((x) => <li key={x}>{x}</li>)}{p.tradeoffs.map((x) => <li key={x} className="text-warn">{x}</li>)}</ul></div>}
        {line && <div><h3 className="text-base mb-1">At your expected size</h3><p><span className="num text-2xl">{fmt(line.total, true)}</span> a month on the {line.plan} plan{line.capped && ", or more"}.</p>{line.drivers.map((d) => <p key={d} className="text-soft">{d}</p>)}{line.note && <p className="text-soft">{line.note}</p>}</div>}
        <TechFacts t={t} />
        <div>
          <h3 className="text-base mb-3">Score: {p.score} of 100</h3>
          <dl className="space-y-2">{(Object.keys(SCORE_TEXT) as ScorePart[]).map((k) => {
            const max = Math.max(WEIGHTS[tier][k] + (k === "skills" ? 10 : 0), p.breakdown[k]);
            return <div key={k} className="grid grid-cols-[1fr_7rem_3rem] gap-3 items-center"><dt>{SCORE_TEXT[k]}</dt><dd aria-hidden className="h-2 rounded-sm bg-line"><span className="block h-2 rounded-sm bg-teal" style={{ width: `${Math.min(100, (p.breakdown[k] / max) * 100)}%` }} /></dd><dd className="num text-right">{Math.round(p.breakdown[k])}</dd></div>;
          })}</dl>
        </div>
        <div>
          <h3 className="text-base mb-3">{readOnly ? "Alternatives" : "Swap it for"}</h3>
          <ul className="divide-y divide-line border-y">{p.alternatives.map((a) => {
            const x = b.technologies[a.techId]!;
            return (
              <li key={a.techId} className="py-3.5 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 items-start">
                <p className="flex items-center gap-2.5 font-semibold"><TechIcon tech={x} size={20} />{x.name}<span className="font-normal text-soft">{fmt(a.monthly)}, scores {a.score}</span></p>
                {!readOnly && <button className="btn btn-small" disabled={busy} onClick={() => { choose(slot, x.id); onClose(); }} aria-label={`Use ${x.name}`}>Use it</button>}
                <p className="col-span-2 text-soft">Better when {x.betterWhen}.{a.alsoChanges && ` ${a.alsoChanges}.`}</p>
                {a.trusted === false && <p className="col-span-2 text-warn">Newer and less proven, so it is never suggested automatically.</p>}
                {a.unsuited && <p className="col-span-2 text-warn">Not a good match here. {a.unsuited}.</p>}
                {a.blocked && <p className="col-span-2 text-bad">{a.blocked}.</p>}
              </li>
            );
          })}</ul>
        </div>
        {!readOnly && <div className="flex flex-wrap gap-3">
          {slot in input.overrides[tier] && <button className="btn" disabled={busy} onClick={() => { choose(slot, undefined); onClose(); }}><RotateCcw size={17} aria-hidden />Go back to the suggestion</button>}
          <button className="btn btn-bad" disabled={busy} onClick={() => { choose(slot, null); onClose(); }}><Trash2 size={17} aria-hidden />Remove from the stack</button>
        </div>}
      </div>
    </Drawer>
  );
}
