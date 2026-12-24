"use client";
import { SLOTS, TIERS } from "@stackwise/core";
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
        <h2 id="dims" className="text-2xl">{b.comparison.verdict.title}</h2>
        <p className="mt-2 max-w-[70ch]">{cash(b.comparison.verdict.text)}</p>
        <div className="panel mt-6 scroll-x" tabIndex={0} role="region" aria-label="The three levels compared">
          <table className="w-full min-w-[56rem]"><caption className="sr-only">The free, affordable and paid stacks compared</caption>
            <thead><tr className="text-left"><th className="p-4">&nbsp;<span className="sr-only">Point</span></th>{TIERS.map((t) => <th key={t} className={`p-4 ${tierStyle(t).text}`}>{TIER_TEXT[t]}</th>)}<th className="p-4">What it means</th></tr></thead>
            <tbody>{b.comparison.rows.map((r) => (
              <tr key={r.key} className="border-t align-top"><th scope="row" className="text-left font-semibold p-4 w-44">{r.label}</th>
                {TIERS.map((t) => { const best = r.best.includes(t); return <td key={t} className={`p-4 max-w-[24ch] ${best ? `${tierStyle(t).wash} font-semibold` : ""}`}>{cash(r.values[t])}{best && <span className="sr-only"> (best here)</span>}</td>; })}
                <td className="p-4 text-soft max-w-[32ch]">{cash(r.note)}</td></tr>
            ))}</tbody></table>
        </div>
        <p className="mt-2 text-soft">A shaded cell does best on that point. Rows with no shading are about equal.</p>
      </section>
      <section aria-labelledby="parts">
        <h2 id="parts" className="text-2xl">What paying more gets you, part by part</h2>
        <div className="panel mt-6 scroll-x" tabIndex={0} role="region" aria-label="What each level adds for each part">
          <table className="w-full min-w-[56rem]">
            <thead><tr className="text-left"><th className="p-4">Part</th>{TIERS.map((t) => <th key={t} className={`p-4 ${tierStyle(t).text}`}>{TIER_TEXT[t]}</th>)}</tr></thead>
            <tbody>{b.comparison.slots.map((s) => <tr key={s.slot} className="border-t align-top"><th scope="row" className="text-left font-semibold p-4">{SLOTS[s.slot]}</th><td className="p-4">{cell(s.techs.free)}</td>{(["affordable", "paid"] as const).map((t) => <td key={t} className="p-4 max-w-[34ch]">{cell(s.techs[t])}<p className="mt-1.5 text-soft">{cash(s.gain[t])}</p></td>)}</tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
