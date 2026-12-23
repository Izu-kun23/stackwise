"use client";
import { useState } from "react";
import { TechIcon, tierStyle } from "./bits";

type Cell = { name: string; icon: string | null; color: string; price: string } | null;
export interface ExampleView {
  name: string;
  /** The description, split where the words were understood. */
  text: { t: string; hit: boolean }[];
  rows: { slot: string; free: Cell; paid: Cell; others: { name: string; icon: string | null; color: string; when: string }[] }[];
  totals: { users: string; free: string; paid: string }[];
}

const Tech = ({ c }: { c: Cell }) => c ? <span className="flex items-start gap-2.5"><span className="pt-0.5"><TechIcon tech={c} size={19} /></span><span><span className="font-medium block">{c.name}</span><span className="text-soft text-[.93rem]">{c.price}</span></span></span> : <span className="text-soft">Not needed</span>;

/** Real plans for different kinds of app, so the reader can see the stacks change with the description. */
export function ExampleStacks({ list }: { list: ExampleView[] }) {
  const [at, setAt] = useState(0), e = list[at]!;
  return (
    <div className="panel mt-5">
      <div className="border-b px-4 py-3 flex flex-wrap gap-2" role="group" aria-label="Example project">{list.map((x, i) => <button key={x.name} aria-pressed={i === at} onClick={() => setAt(i)} className={`min-h-9 px-3.5 rounded-md font-medium ${i === at ? "bg-sunk text-ink" : "text-soft hover:text-ink hover:bg-raised"}`}>{x.name}</button>)}</div>
      <div className="p-5 border-b"><p className="text-lg leading-[1.75] max-w-[88ch]">{e.text.map((p, i) => (p.hit ? <mark key={i} className="marked">{p.t}</mark> : <span key={i}>{p.t}</span>))}</p></div>
      <div className="scroll-x" tabIndex={0} role="region" aria-label={`Stacks for ${e.name}`}>
        <table className="w-full min-w-[52rem]">
          <caption className="sr-only">The free and paid stacks for {e.name}, with other trusted options for each part</caption>
          <thead><tr className="text-left"><th className="px-5 py-3 w-[17%]">Part</th>{(["free", "paid"] as const).map((t) => <th key={t} className="px-4 py-3 w-[22%]"><span className={`flex items-center gap-2 ${tierStyle(t).text}`}><span aria-hidden className={`dot ${tierStyle(t).bg}`} />{t === "free" ? "Free stack, cheapest" : "Paid stack"}</span></th>)}<th className="px-4 py-3">Also trusted</th></tr></thead>
          <tbody>
            {e.rows.map((r) => <tr key={r.slot} className="border-t align-top"><th scope="row" className="px-5 py-3.5 text-left font-normal text-soft">{r.slot}</th><td className="px-4 py-3.5"><Tech c={r.free} /></td><td className="px-4 py-3.5"><Tech c={r.paid} /></td>
              <td className="px-4 py-3.5">{r.others.length ? <ul className="space-y-2">{r.others.map((o) => <li key={o.name} className="flex gap-2.5"><span className="pt-0.5"><TechIcon tech={o} size={17} /></span><p><span className="font-medium">{o.name}</span> <span className="text-soft">when {o.when}</span></p></li>)}</ul> : <span className="text-soft">These two are the ones to choose from</span>}</td></tr>)}
            {e.totals.map((t) => <tr key={t.users} className="border-t"><th scope="row" className="px-5 py-3.5 text-left font-normal text-soft">Monthly, {t.users} users</th><td className="px-4 py-3.5 num text-xl">{t.free}</td><td className="px-4 py-3.5 num text-xl">{t.paid}</td><td /></tr>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
