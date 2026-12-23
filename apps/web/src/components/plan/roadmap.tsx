"use client";
import { totalDays } from "@stackwise/core";
import { useState } from "react";
import { TierSwitch, Notice } from "../bits";
import { useShared } from "../providers";
import { api, messageOf } from "@/lib/api";
import { usePlan } from "./context";
import { Markdown } from "./markdown";

function Ask() {
  const { input, tier } = usePlan(), { meta } = useShared();
  const [q, setQ] = useState(""), [busy, setBusy] = useState(false), [a, setA] = useState<{ q: string; text: string } | null>(null), [error, setError] = useState("");
  if (!meta?.ai) return null;
  return (
    <section aria-labelledby="ask" className="panel p-5 sm:p-6">
      <h2 id="ask" className="text-xl">Ask how to do something in this plan</h2>
      <p className="text-soft mt-1">{meta.ai.name} answers from the facts in this plan. It can be wrong, so check commands and settings in the official documentation.</p>
      <form className="mt-4 flex flex-wrap gap-3" onSubmit={async (e) => { e.preventDefault(); if (q.trim().length < 3) return; setBusy(true); setError(""); try { const r = await api.ask(input, tier, q.trim()); setA({ q: q.trim(), text: r.answer }); setQ(""); } catch (x) { setError(messageOf(x)); } finally { setBusy(false); } }}>
        <input className="field flex-1 min-w-[16rem]" aria-label="Your question" maxLength={1000} value={q} onChange={(e) => setQ(e.target.value)} placeholder="How do I confirm a payment safely?" /><button className="btn btn-main" disabled={busy || q.trim().length < 3}>{busy ? "Thinking…" : "Ask"}</button>
      </form>
      <div aria-live="polite">{error && <div className="mt-4"><Notice tone="bad">{error}</Notice></div>}{a && <div className="mt-5"><p className="font-semibold">{a.q}</p><Markdown text={a.text} /></div>}</div>
    </section>
  );
}

export function Roadmap() {
  const { blueprint: b, tier, setTier } = usePlan();
  const phases = b.stacks[tier].roadmap, [lo, hi] = totalDays(phases);
  const longest = Math.max(...phases.map((p) => p.days[1]), 1);
  return (
    <div className="space-y-8">
      <TierSwitch tier={tier} onChange={setTier} />
      <h2 className="text-2xl">About {lo} to {hi} working days for one developer</h2>
      <ol className="space-y-10">
        {phases.map((p, i) => (
          <li key={p.title} className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-[16rem_minmax(0,1fr)] gap-x-10 gap-y-4">
            <div>
              <h3 className="text-xl">{i + 1}. {p.title}</h3>
              <p className="mt-1 text-soft">{p.days[1] === 0 ? "Ongoing" : p.days[0] === p.days[1] ? `${p.days[0]} days` : `${p.days[0]} to ${p.days[1]} days`}</p>
              {p.days[1] > 0 && <span aria-hidden className="block h-2 rounded-sm bg-violet mt-2" style={{ width: `${Math.max(4, (p.days[1] / longest) * 100)}%` }} />}
              <p className="mt-3">{p.goal}</p>
            </div>
            <ul className="panel divide-y divide-line">{p.tasks.map((t) => (
              <li key={t.title} className="p-4"><p className="font-semibold">{t.title}</p><p className="text-soft">{t.detail}.</p>{t.command && <code className="mt-2 block scroll-x whitespace-pre bg-sunk border rounded-sm px-3 py-2 text-[.92rem]" tabIndex={0}>{t.command}</code>}{t.docs && <a className="link inline-block mt-2" href={t.docs} target="_blank" rel="noreferrer">Official guide<span className="sr-only"> for {t.title} (opens a new tab)</span></a>}</li>
            ))}</ul>
          </li>
        ))}
      </ol>
      <Ask />
    </div>
  );
}
