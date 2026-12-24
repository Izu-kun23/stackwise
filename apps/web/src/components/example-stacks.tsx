"use client";
import { TIERS, type Tier } from "@stackwise/core";
import { useState } from "react";
import { TechIcon, TIER_TEXT, tierStyle } from "./bits";

type Cell = { name: string; icon: string | null; color: string; price: string } | null;
export interface ExampleView {
  name: string;
  /** The description, split where the words were understood. */
  text: { t: string; hit: boolean }[];
  rows: { slot: string; cells: Record<Tier, Cell>; others: { name: string; icon: string | null; color: string; when: string }[] }[];
  totals: { users: string; cost: Record<Tier, string> }[];
}

const Tech = ({ c }: { c: Cell }) => c ? <span className="flex items-start gap-2.5"><span className="pt-0.5"><TechIcon tech={c} size={19} /></span><span><span className="font-medium block">{c.name}</span><span className="text-soft text-[.93rem]">{c.price}</span></span></span> : <span className="text-soft">Not needed</span>;

/** Real plans for different kinds of app, so the reader can see the stacks change with the description. */
export function ExampleStacks({ list }: { list: ExampleView[] }) {
  const [at, setAt] = useState(0), e = list[at]!;
  return (
    <div className="mt-10">
      <div className="mx-auto w-fit max-w-full rounded-[1.6rem] bg-sunk p-1 flex flex-wrap justify-center gap-1" role="group" aria-label="Example project">{list.map((x, i) => <button key={x.name} aria-pressed={i === at} onClick={() => setAt(i)} className={`min-h-10 px-4 rounded-full font-medium ${i === at ? "bg-panel text-ink shadow-sm" : "text-soft hover:text-ink"}`}>{x.name}</button>)}</div>
      <div className="py-8"><p className="mx-auto text-lg leading-[1.8] max-w-[80ch]">{e.text.map((p, i) => (p.hit ? <mark key={i} className="marked">{p.t}</mark> : <span key={i}>{p.t}</span>))}</p></div>
      <div className="scroll-x border rounded-md" tabIndex={0} role="region" aria-label={`Stacks for ${e.name}`}>
        <table className="w-full min-w-[62rem]">
          <caption className="sr-only">The free, affordable and paid stacks for {e.name}, with other trusted options for each part</caption>
          <thead><tr className="text-left"><th className="px-5 py-3 w-[14%]">Part</th>{TIERS.map((t) => <th key={t} className="px-4 py-3 w-[19%]"><span className={`flex items-center gap-2 ${tierStyle(t).text}`}><span aria-hidden className={`dot ${tierStyle(t).bg}`} />{TIER_TEXT[t]}</span></th>)}<th className="px-4 py-3">Also trusted</th></tr></thead>
          <tbody>
            {e.rows.map((r) => <tr key={r.slot} className="border-t align-top"><th scope="row" className="px-5 py-3.5 text-left font-normal text-soft">{r.slot}</th>{TIERS.map((t) => <td key={t} className="px-4 py-3.5"><Tech c={r.cells[t]} /></td>)}
              <td className="px-4 py-3.5">{r.others.length ? <ul className="space-y-2">{r.others.map((o) => <li key={o.name} className="flex gap-2.5"><span className="pt-0.5"><TechIcon tech={o} size={17} /></span><p><span className="font-medium">{o.name}</span> <span className="text-soft">when {o.when}</span></p></li>)}</ul> : <span className="text-soft">No other established option fits as well</span>}</td></tr>)}
            {e.totals.map((t) => <tr key={t.users} className="border-t"><th scope="row" className="px-5 py-3.5 text-left font-normal text-soft">Monthly, {t.users} users</th>{TIERS.map((l) => <td key={l} className="px-4 py-3.5 num text-xl">{t.cost[l]}</td>)}<td /></tr>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
