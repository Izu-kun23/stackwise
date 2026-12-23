"use client";
import { SLOTS } from "@stackwise/core";
import { TechIcon, TIER_TEXT, tierStyle } from "../bits";
import { useShared } from "../providers";
import { usePlan } from "./context";

export function ComparePanel() {
  const { blueprint: b } = usePlan();
  const { fmt } = useShared();
  // Prices inside sentences are written in dollars, so convert them to the chosen currency.
  const cash = (s: string) => s.replace(/\$([\d,]+(?:\.\d+)?)/g, (_, n: string) => fmt(Number(n.replace(/,/g, "")), true));
  const cell = (id: string | null) => { const t = id ? b.technologies[id] : null; return t ? <span className="flex items-center gap-2.5 font-semibold"><TechIcon tech={t} size={20} />{t.name}</span> : <span className="text-soft">Not used</span>; };
  return (
    <div className="space-y-12">
      <section aria-labelledby="dims">
        <h2 id="dims" className="text-2xl">{cash(b.comparison.verdict.text.split(". ")[0]!)}.</h2>
        <p className="mt-2 max-w-[70ch]">{cash(b.comparison.verdict.text.split(". ").slice(1).join(". "))}</p>
        <div className="panel mt-6 scroll-x" tabIndex={0} role="region" aria-label="Free and paid stacks on ten points">
          <table className="w-full min-w-[46rem]"><caption className="sr-only">Free and paid stacks on ten points</caption>
            <thead><tr className="text-left"><th className="p-4">&nbsp;<span className="sr-only">Point</span></th>{(["free", "paid"] as const).map((t) => <th key={t} className={`p-4 ${tierStyle(t).text}`}>{TIER_TEXT[t]}</th>)}<th className="p-4">What it means</th></tr></thead>
            <tbody>{b.comparison.rows.map((r) => (
              <tr key={r.key} className="border-t align-top"><th scope="row" className="text-left font-semibold p-4 w-44">{r.label}</th>
                {(["free", "paid"] as const).map((t) => <td key={t} className={`p-4 ${r.edge === t ? `${tierStyle(t).wash} font-semibold` : ""}`}>{cash(r[t])}{r.edge === t && <span className="sr-only"> (better here)</span>}</td>)}
                <td className="p-4 text-soft max-w-[34ch]">{cash(r.note)}</td></tr>
            ))}</tbody></table>
        </div>
        <p className="mt-2 text-soft">A shaded cell is the better side on that point.</p>
      </section>
      <section aria-labelledby="parts">
        <h2 id="parts" className="text-2xl">What you gain and give up, part by part</h2>
        <div className="panel mt-6 scroll-x" tabIndex={0} role="region" aria-label="Gains and losses for each part">
          <table className="w-full min-w-[54rem]">
            <thead><tr className="text-left"><th className="p-4">Part</th><th className="p-4">Free</th><th className="p-4">Paid</th><th className="p-4">Paying gets you</th><th className="p-4">You give up</th></tr></thead>
            <tbody>{b.comparison.slots.map((s) => <tr key={s.slot} className="border-t align-top"><th scope="row" className="text-left font-semibold p-4">{SLOTS[s.slot]}</th><td className="p-4">{cell(s.free)}</td><td className="p-4">{cell(s.paid)}</td><td className="p-4 max-w-[32ch]">{cash(s.gain)}</td><td className="p-4 max-w-[32ch] text-soft">{cash(s.sacrifice)}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
