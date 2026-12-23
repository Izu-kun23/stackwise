"use client";
import { CATEGORIES, PRICING_CLASSES, zTechnology, type Technology } from "@stackwise/core";
import { Check, ExternalLink, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { api, call, messageOf } from "@/lib/api";
import { auth } from "@/lib/auth";
import { checked, moment } from "@/lib/format";
import { Busy, Drawer, Notice, Page, TechIcon } from "./bits";
import { useShared } from "./providers";

/** Where administrators keep prices and facts current. */
export function KnowledgeAdmin() {
  const { data, isPending } = auth.useSession(), { say } = useShared();
  const [list, setList] = useState<Technology[] | null>(null), [only, setOnly] = useState(false), [q, setQ] = useState(""), [edit, setEdit] = useState<{ t: Technology; fresh: boolean } | null>(null);
  const load = () => api.technologies().then(setList).catch((e) => say(messageOf(e), true));
  useEffect(() => { void load(); }, []); // eslint-disable-line
  if (isPending || !list) return <Busy />;
  if (data?.user.role !== "admin") return <Page title="Knowledge base"><Notice>Only administrators can edit the knowledge base. Access is granted on the server with <code>pnpm admin:grant</code>.</Notice></Page>;
  const old = list.filter((t) => checked(t.verifiedAt).stale);
  const shown = (only ? old : list).filter((t) => t.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => (a.verifiedAt ?? "").localeCompare(b.verifiedAt ?? "") || a.name.localeCompare(b.name));
  return (
    <Page title="Knowledge base" intro={`${list.length} technologies. ${old.length} need checking because they were never checked or were last checked more than 90 days ago.`} actions={<button className="btn" onClick={() => setEdit({ t: { ...list[0]!, id: "new-technology", name: "New technology", verifiedAt: null, verifiedFrom: null, integrations: [], strong: {}, weak: {}, quickstart: [], icon: null }, fresh: true })}><Plus size={17} aria-hidden />Add a technology</button>}>
      <div className="flex flex-wrap items-end gap-4 mb-5"><div className="flex-1 max-w-sm"><label className="label" htmlFor="q">Search</label><input id="q" type="search" className="field" value={q} onChange={(e) => setQ(e.target.value)} /></div><label className="flex items-center gap-2 min-h-11"><input type="checkbox" className="size-5 accent-brand" checked={only} onChange={(e) => setOnly(e.target.checked)} />Only those that need checking</label></div>
      <ul className="panel divide-y divide-line">{shown.map((t) => { const c = checked(t.verifiedAt); return (
        <li key={t.id} className="px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-2"><span className="flex items-center gap-2.5 font-semibold w-52"><TechIcon tech={t} size={20} />{t.name}</span><span className="flex-1 min-w-[12rem]">{t.pricingModel}</span><span className={c.stale ? "text-warn" : "text-soft"}>{c.text}</span>
          <a className="btn btn-small" href={t.pricingUrl ?? t.website} target="_blank" rel="noreferrer">Source<ExternalLink size={14} aria-hidden /><span className="sr-only"> for {t.name} (opens a new tab)</span></a>
          <button className="btn btn-small" aria-label={`Mark ${t.name} as still correct`} onClick={async () => { try { await call("POST", `/technologies/${t.id}/verify`, {}); say(`${t.name} marked as checked today.`); void load(); } catch (e) { say(messageOf(e), true); } }}><Check size={15} aria-hidden />Still correct</button>
          <button className="btn btn-small" aria-label={`Edit ${t.name}`} onClick={() => setEdit({ t, fresh: false })}>Edit</button></li>
      ); })}</ul>
      {edit && <Editor {...edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); say("Saved. Projects that use it will offer to update."); void load(); }} />}
    </Page>
  );
}

const TEXTS = [["name", "Name"], ["description", "Description"], ["website", "Website"], ["docs", "Documentation"], ["pricingUrl", "Price page"], ["pricingModel", "How it charges"], ["freeTier", "What is free"], ["license", "Licence"], ["betterWhen", "Better when…"]] as const;
const RATINGS = { learning: "Hard to learn", maintenance: "Upkeep needed", scalability: "Room to grow", performance: "Performance", dx: "Developer experience", maturity: "Maturity", docs: "Documentation", lockIn: "Hard to leave" } as const;

function Editor({ t, fresh, onClose, onSaved }: { t: Technology; fresh: boolean; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState(t), [plans, setPlans] = useState(JSON.stringify(t.cost.plans, null, 2)), [rest, setRest] = useState(JSON.stringify({ slots: t.slots, languages: t.languages, integrations: t.integrations, strong: t.strong, weak: t.weak, runtime: t.runtime, hosts: t.hosts, regions: t.regions }, null, 2)), [note, setNote] = useState(""), [errors, setErrors] = useState<string[]>([]), [busy, setBusy] = useState(false), [log, setLog] = useState<{ id: string; note: string; createdAt: string; by: string | null }[]>([]);
  useEffect(() => { if (!fresh) call<typeof log>("GET", `/technologies/${t.id}/revisions`).then(setLog).catch(() => {}); }, [t.id, fresh]);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    let data: unknown;
    try { data = { ...v, ...JSON.parse(rest), cost: { ...v.cost, plans: JSON.parse(plans) }, verifiedAt: new Date().toISOString().slice(0, 10), verifiedFrom: v.pricingUrl ?? v.website }; } catch { return setErrors(["The plans or the matching rules are not valid JSON."]); }
    const r = zTechnology.safeParse(data);
    if (!r.success) return setErrors(r.error.issues.slice(0, 6).map((i) => `${i.path.join(" › ")}: ${i.message}`));
    setBusy(true); setErrors([]);
    try { await call(fresh ? "POST" : "PUT", fresh ? "/technologies" : `/technologies/${t.id}`, { data: r.data, note }); onSaved(); } catch (x) { setErrors([messageOf(x)]); setBusy(false); }
  }
  const lines = (k: "advantages" | "limitations", label: string) => <div><label className="label" htmlFor={k}>{label}, one on each line</label><textarea id={k} className="field" rows={4} value={v[k].join("\n")} onChange={(e) => setV({ ...v, [k]: e.target.value.split("\n") })} onBlur={() => setV((x) => ({ ...x, [k]: x[k].map((s) => s.trim()).filter(Boolean) }))} /></div>;
  return (
    <Drawer title={fresh ? "Add a technology" : `Edit ${t.name}`} onClose={onClose}>
      <form className="space-y-5" onSubmit={(e) => void save(e)}>
        {fresh && <><div><label className="label" htmlFor="tid">Id, in small letters and hyphens</label><input id="tid" className="field" value={v.id} onChange={(e) => setV({ ...v, id: e.target.value })} /></div><div><label className="label" htmlFor="tc">Category</label><select id="tc" className="field" value={v.category} onChange={(e) => setV({ ...v, category: e.target.value as Technology["category"] })}>{Object.entries(CATEGORIES).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></div></>}
        {TEXTS.map(([k, label]) => <div key={k}><label className="label" htmlFor={`f-${k}`}>{label}</label><input id={`f-${k}`} className="field" value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value || (k === "pricingUrl" ? null : "") })} /></div>)}
        <div><label className="label" htmlFor="pc">Pricing class</label><select id="pc" className="field" value={v.pricingClass} onChange={(e) => setV({ ...v, pricingClass: e.target.value as Technology["pricingClass"] })}>{Object.entries(PRICING_CLASSES).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></div>
        {lines("advantages", "Advantages")}{lines("limitations", "Disadvantages")}
        <fieldset><legend className="label">Ratings, 1 to 5</legend><div className="grid grid-cols-2 gap-3">{(Object.keys(RATINGS) as (keyof typeof RATINGS)[]).map((k) => <label key={k} className="flex items-center justify-between gap-3">{RATINGS[k]}<input type="number" min={1} max={5} className="field !w-20" value={v.ratings[k]} onChange={(e) => setV({ ...v, ratings: { ...v.ratings, [k]: Number(e.target.value) } })} /></label>)}</div></fieldset>
        <div><label className="label" htmlFor="pl">Plans, in US dollars (JSON)</label><textarea id="pl" className="field font-mono !text-sm" rows={12} spellCheck={false} value={plans} onChange={(e) => setPlans(e.target.value)} /></div>
        <details><summary className="link min-h-9">Matching rules (JSON)</summary><textarea aria-label="Matching rules" className="field font-mono !text-sm mt-2" rows={16} spellCheck={false} value={rest} onChange={(e) => setRest(e.target.value)} /></details>
        <div><label className="label" htmlFor="nt">What changed</label><input id="nt" className="field" required minLength={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Pro plan went up to $25" /></div>
        {errors.length > 0 && <Notice tone="bad"><ul>{errors.map((x) => <li key={x}>{x}</li>)}</ul></Notice>}
        <button className="btn btn-main" disabled={busy}>Save and mark as checked today</button>
      </form>
      {log.length > 0 && <div className="mt-8"><h3 className="text-lg mb-2">Past changes</h3><ul className="space-y-2">{log.map((l) => <li key={l.id}>{l.note} <span className="text-soft">{moment(l.createdAt)}{l.by && ` by ${l.by}`}</span></li>)}</ul></div>}
    </Drawer>
  );
}
