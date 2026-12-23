"use client";
import { COST_KINDS, costStack, SCENARIOS, seatsFor, TIERS, totalDays, usageFor, type CostLine, type Tier } from "@stackwise/core";
import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TechIcon, TierSwitch, TIER_TEXT, tierStyle } from "../bits";
import { useShared } from "../providers";
import { count } from "@/lib/format";
import { stageOf, usePlan } from "./context";

const MIN = 50, MAX = 200_000, STEPS = 60;
const usersAt = (i: number) => { const n = MIN * (MAX / MIN) ** (i / STEPS); const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; };
const stepOf = (n: number) => Math.round((Math.log(n / MIN) / Math.log(MAX / MIN)) * STEPS);

function Tip({ active, payload, label }: { active?: boolean; payload?: readonly { dataKey?: unknown; value?: unknown }[]; label?: unknown }) {
  const { fmt } = useShared();
  if (!active || !payload?.length) return null;
  return <div className="panel px-3 py-2 shadow-lg"><p className="text-soft">{count(Number(label))} users a month</p>{payload.map((p) => { const t = p.dataKey as Tier; return <p key={t} className="flex items-center gap-2"><span aria-hidden className={`w-4 h-0.5 ${tierStyle(t).bg}`} /><span className="num">{fmt(Number(p.value))}</span><span className="text-soft">{TIER_TEXT[t]}</span></p>; })}</div>;
}

/** The seven kinds of cost the plan keeps apart. */
function sortOf(l: CostLine): string {
  if (l.total === 0) return l.kind === "hosting" || l.kind === "infrastructure" ? "Free hosting allowance" : l.kind === "api" ? "Free API allowance" : "Free tool or plan";
  if (l.usage > 0) return l.base > 0 ? `${COST_KINDS[l.kind]}: plan plus use` : `${COST_KINDS[l.kind]}: charged by use`;
  return `${COST_KINDS[l.kind]}: monthly plan`;
}

export function Costs() {
  const { blueprint: b, tier, setTier } = usePlan(), { fmt, currency, rateDate } = useShared();
  const r = b.requirements;
  const [step, setStep] = useState(() => stepOf(SCENARIOS[stageOf(b)]!.mau));
  const [rate, setRate] = useState("");
  const users = usersAt(step);
  const techs = useMemo(() => Object.fromEntries(TIERS.map((t) => [t, b.stacks[t].picks.map((p) => b.technologies[p.techId]!)])) as Record<Tier, (typeof b.technologies)[string][]>, [b]);
  const curve = useMemo(() => Array.from({ length: STEPS + 1 }, (_, i) => { const n = usersAt(i), seats = seatsFor(n); return { users: n, free: costStack(techs.free, n, "free", r, seats).total, paid: costStack(techs.paid, n, "paid", r, seats).total }; }), [techs, r]);
  const now = useMemo(() => ({ free: costStack(techs.free, users, "free", r), paid: costStack(techs.paid, users, "paid", r) }), [techs, users, r]);
  const s = b.stacks[tier], use = usageFor(users, r), [lo, hi] = totalDays(s.roadmap);
  const half = curve.find((c) => c.free > 0);
  const perDay = Number(rate);
  // Keep the chart readable at the chosen size: show from the start to a little past the marker.
  const shown = curve.filter((c) => c.users <= Math.max(users * 2.5, 2000));

  return (
    <div className="space-y-12">
      <section aria-labelledby="run">
        <h2 id="run" className="text-2xl">Running costs as you grow</h2>
        <div className="mt-5 max-w-3xl">
          <label htmlFor="users" className="label">People using it each month: <span className="num text-xl">{count(users)}</span></label>
          <input id="users" type="range" min={0} max={STEPS} value={step} onChange={(e) => setStep(Number(e.target.value))} aria-valuetext={`${count(users)} users`} className="w-full h-11 accent-violet" />
          <div className="flex flex-wrap gap-2">{SCENARIOS.map((x) => <button key={x.key} className="btn btn-small" aria-pressed={stepOf(x.mau) === step} onClick={() => setStep(stepOf(x.mau))}>{x.label}</button>)}</div>
        </div>
        <div className="mt-7 grid lg:grid-cols-[15rem_1fr] gap-8 items-center">
          <dl className="flex lg:flex-col gap-8 lg:gap-6">{TIERS.map((t) => <div key={t}><dt className="flex items-center gap-2"><span aria-hidden className={`w-5 h-1 ${tierStyle(t).bg}`} />{TIER_TEXT[t]}</dt><dd><span className="num text-4xl">{fmt(now[t].total)}</span> <span className="text-soft">a month{now[t].lines.some((l) => l.capped) && ", or more"}</span></dd></div>)}</dl>
          <div className="panel p-4 pr-6 min-w-0" role="img" aria-label={`Line chart of monthly cost against users. At ${count(users)} users the free stack costs ${fmt(now.free.total)} and the paid stack ${fmt(now.paid.total)}. The table below has the detail.`}>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={shown} margin={{ top: 10, right: 10, bottom: 4, left: 8 }} accessibilityLayer={false}>
                <CartesianGrid vertical={false} stroke="#262626" />
                <XAxis dataKey="users" type="number" scale="log" domain={["dataMin", "dataMax"]} ticks={[50, 200, 1000, 5000, 20000, 50000, 200000].filter((n) => n <= shown.at(-1)!.users)} tickFormatter={(n: number) => (n >= 1000 ? `${n / 1000}k` : String(n))} tick={{ fill: "#a3a3a3", fontSize: 13 }} stroke="#3a3a3a" />
                <YAxis width={72} tickFormatter={(n: number) => fmt(n)} tick={{ fill: "#a3a3a3", fontSize: 13 }} axisLine={false} tickLine={false} />
                <Tooltip content={<Tip />} cursor={{ stroke: "#a3a3a3" }} />
                <ReferenceLine x={users} stroke="#a3a3a3" strokeWidth={1.5} strokeDasharray="6 4" />
                {TIERS.map((t) => <Line key={t} dataKey={t} stroke={tierStyle(t).hex} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: "#161616", strokeWidth: 2 }} isAnimationActive={false} type="linear" />)}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <p className="mt-4 max-w-[75ch]">{half && half.users > MIN ? `The free stack stays at nothing until about ${count(half.users)} users a month.` : curve[STEPS]!.free === 0 ? "The free stack stays at nothing across this whole range." : "The free stack has a small cost from the start."}</p>
      </section>

      <section aria-labelledby="where">
        <div className="flex flex-wrap items-center gap-4 justify-between"><h2 id="where" className="text-2xl">Where the money goes at {count(users)} users</h2><TierSwitch tier={tier} onChange={setTier} /></div>
        <div className="panel mt-5 scroll-x" tabIndex={0} role="region" aria-label="Cost of each service">
          <table className="w-full min-w-[46rem]">
            <thead><tr className="text-left"><th className="p-4">Service</th><th className="p-4">Plan</th><th className="p-4">Kind of cost</th><th className="p-4 text-right">Fixed</th><th className="p-4 text-right">By use</th><th className="p-4 text-right">Total</th></tr></thead>
            <tbody>
              {now[tier].lines.map((l) => { const t = b.technologies[l.techId]!; return (
                <tr key={l.techId} className="border-t align-top"><th scope="row" className="text-left p-4 font-semibold"><span className="flex items-center gap-2.5"><TechIcon tech={t} size={20} />{t.name}</span></th>
                  <td className="p-4 max-w-[34ch]">{l.plan}{l.drivers.map((d) => <span key={d} className="block text-soft text-[.95rem]">{d}</span>)}{l.note && <span className="block text-soft text-[.95rem]">{l.note}</span>}</td>
                  <td className="p-4">{sortOf(l)}</td><td className="p-4 text-right">{fmt(l.base, true)}</td><td className="p-4 text-right">{fmt(l.usage, true)}</td><td className="p-4 text-right num">{fmt(l.total, true)}{l.capped && "+"}</td></tr>
              ); })}
              <tr className="border-t-2 !border-edge"><th scope="row" colSpan={5} className="text-left p-4">Total each month</th><td className="p-4 text-right num text-xl">{fmt(now[tier].total, true)}</td></tr>
            </tbody>
          </table>
        </div>
        {s.transactionFees.length > 0 && <p className="mt-4 max-w-[80ch]"><span className="font-semibold">Also taken from each payment:</span> {s.transactionFees.map((f) => `${b.technologies[f.techId]!.name}, ${f.fee}`).join("; ")}. This depends on sales, so it is not in the total.</p>}
        <details className="mt-4"><summary className="link min-h-9">What is assumed about each user</summary><p className="mt-2 max-w-[80ch] text-soft">At {count(users)} users a month: {count(use.requests * 1e6)} server requests, {count(use.bandwidthGb)} GB of traffic, {count(use.dbGb)} GB of records, {count(use.storageGb)} GB of files, {r.features.includes("email") && `${count(use.emails)} emails, `}{r.features.includes("sms") && `${count(use.sms)} text messages, `}and {seatsFor(users)} developer {seatsFor(users) === 1 ? "seat" : "seats"}. Your real numbers will differ.</p></details>
        {currency !== "USD" && <p className="mt-2 text-soft">Providers charge in US dollars. Shown in {currency} at the rate for {rateDate}.</p>}
      </section>

      <section aria-labelledby="start" className="grid md:grid-cols-2 gap-10">
        <div><h2 id="start" className="text-2xl">To get started</h2>
          <ul className="mt-4 space-y-3">{s.setup.map((x) => <li key={x.label} className="flex gap-4 justify-between border-b pb-3"><span><span className="font-semibold">{x.label}</span><span className="block text-soft">{x.reason}</span></span><span className="text-right whitespace-nowrap"><span className="num">{fmt(x.amount)}</span><span className="block text-soft">{x.recurrence === "once" ? "once" : "a year"}</span></span></li>)}{!s.setup.length && <li>Nothing to pay before you begin.</li>}</ul></div>
        <div><h2 className="text-2xl">To build it</h2><p className="mt-4">About {lo} to {hi} working days for one developer.</p>
          <label htmlFor="rate" className="label mt-4">Daily rate in {currency}, if you are hiring</label><input id="rate" className="field max-w-48" type="number" inputMode="decimal" min={0} value={rate} onChange={(e) => setRate(e.target.value)} />
          {perDay > 0 && <p className="mt-3"><span className="num text-2xl">{new Intl.NumberFormat("en-GB", { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(perDay * lo)} to {new Intl.NumberFormat("en-GB", { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(perDay * hi)}</span></p>}</div>
      </section>
    </div>
  );
}
