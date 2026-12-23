"use client";
import { CATEGORIES, isTrusted, PRICING_CLASSES, type Technology } from "@stackwise/core";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Page, TechIcon } from "./bits";

type Item = Pick<Technology, "id" | "name" | "category" | "slots" | "description" | "icon" | "color" | "pricingClass" | "freeTier" | "openSource" | "selfHost" | "verifiedAt" | "ratings">;

export function TechnologyList({ list }: { list: Item[] }) {
  const [q, setQ] = useState(""), [cat, setCat] = useState(""), [price, setPrice] = useState(""), [open, setOpen] = useState(false), [host, setHost] = useState(false);
  const groups = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const t of list) if ((!cat || t.category === cat || (t.slots as string[]).includes(cat)) && (!price || t.pricingClass === price) && (!open || t.openSource) && (!host || t.selfHost) && `${t.name} ${t.description}`.toLowerCase().includes(q.trim().toLowerCase())) m.set(t.category, [...(m.get(t.category) ?? []), t]);
    return Object.entries(CATEGORIES).flatMap(([k, v]) => (m.has(k) ? [[v, m.get(k)!] as const] : []));
  }, [list, q, cat, price, open, host]);
  const n = groups.reduce((s, [, l]) => s + l.length, 0);
  return (
    <Page title="Technologies" intro="Everything a plan can be built from. Each entry has its price, its limits and the date it was last checked.">
      <div className="flex flex-wrap items-end gap-4 mb-8">
        <div className="flex-1 min-w-[14rem] max-w-sm"><label className="label" htmlFor="q">Search</label><input id="q" type="search" className="field" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="max-w-full"><label className="label" htmlFor="c">Used for</label><select id="c" className="field" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Anything</option>{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="max-w-full"><label className="label" htmlFor="p">Pricing</label><select id="p" className="field" value={price} onChange={(e) => setPrice(e.target.value)}><option value="">Any</option>{Object.entries(PRICING_CLASSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <label className="flex items-center gap-2 min-h-11"><input type="checkbox" className="size-5 accent-brand" checked={open} onChange={(e) => setOpen(e.target.checked)} />Open source</label>
        <label className="flex items-center gap-2 min-h-11"><input type="checkbox" className="size-5 accent-brand" checked={host} onChange={(e) => setHost(e.target.checked)} />Can run on your own server</label>
      </div>
      <p role="status" className="text-soft mb-6">{n} {n === 1 ? "technology" : "technologies"}</p>
      <div className="space-y-6">{groups.map(([name, items]) => (
        <section key={name} className="panel"><h2 className="text-lg text-soft font-medium px-5 py-3.5 border-b">{name}</h2>
          <ul className="p-4 grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 2xl:grid-cols-3 gap-4">{items.map((t) => (
            <li key={t.id} className="relative rounded-lg border bg-raised p-4 flex flex-col gap-3 hover:!border-edge">
              <h3 className="flex items-center gap-3.5 text-lg"><TechIcon tech={t} size={22} tile /><Link href={`/technologies/${t.id}`} className="after:absolute after:inset-0">{t.name}</Link></h3>
              <p className="text-soft flex-1">{t.description}</p>
              <p className="border-t !border-edge pt-3 flex flex-wrap gap-2"><span className="pill !whitespace-normal">{PRICING_CLASSES[t.pricingClass]}</span>{!isTrusted(t) && <span className="pill !whitespace-normal text-warn">Newer, only if you pick it</span>}</p>
            </li>))}</ul></section>
      ))}</div>
      {!n && <p>Nothing matches those filters. Clear one to see more.</p>}
    </Page>
  );
}
