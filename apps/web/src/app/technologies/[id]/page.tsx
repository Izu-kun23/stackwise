import { CATEGORIES, isCommand } from "@stackwise/core";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TechIcon } from "@/components/bits";
import { TechFacts } from "@/components/plan/part-drawer";
import { getTechnologies } from "@/lib/server";

type Props = { params: Promise<{ id: string }> };
const find = async (id: string) => { const all = await getTechnologies(); return { all, t: all.find((x) => x.id === id) }; };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { t } = await find((await params).id); return { title: t?.name ?? "Not found", description: t?.description }; }

const usd = (n: number) => `$${n.toLocaleString("en-GB")}`;
const bar = (n: number) => <span className="flex gap-1" role="img" aria-label={`${n} of 5`}>{[1, 2, 3, 4, 5].map((i) => <span key={i} className={`h-2.5 w-5 rounded-sm ${i <= n ? "bg-teal" : "bg-edge"}`} />)}</span>;

export default async function Page({ params }: Props) {
  const { all, t } = await find((await params).id);
  if (!t) notFound();
  const by = new Map(all.map((x) => [x.id, x]));
  const rivals = all.filter((x) => x.id !== t.id && x.slots.some((s) => t.slots.includes(s)) && x.category === t.category);
  return (
    <div className="mx-auto w-full max-w-5xl px-4 sm:px-8 pt-8">
      <Link href="/technologies" className="link text-soft">Technologies</Link>
      <h1 className="mt-2 text-3xl sm:text-4xl flex items-center gap-4"><TechIcon tech={t} size={40} />{t.name}</h1>
      <p className="mt-4 text-lg max-w-[62ch]">{t.description}</p>
      <p className="mt-3 max-w-[62ch]"><span className="font-semibold">Choose it when</span> {t.betterWhen}.</p>
      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gap-12">
        <div className="space-y-8 min-w-0">
          <TechFacts t={t} />
          <div><h2 className="text-xl mb-3">Plans</h2><div className="panel scroll-x" tabIndex={0} role="region" aria-label="Plans"><table className="w-full min-w-[26rem]"><thead><tr className="text-left"><th className="p-3">Plan</th><th className="p-3">From, a month</th><th className="p-3">Notes</th></tr></thead><tbody>{t.cost.plans.map((p) => <tr key={p.name} className="border-t align-top"><td className="p-3 font-semibold">{p.name}</td><td className="p-3 num">{usd(p.base)}{Object.keys(p.overage).length > 0 && <span className="font-sans font-normal"> plus use</span>}</td><td className="p-3 text-soft">{p.note ?? ""}</td></tr>)}</tbody></table></div></div>
          {t.quickstart.length > 0 && <div><h2 className="text-xl mb-3">First steps</h2>{t.quickstart.map((c) => !isCommand(c) ? <p key={c} className="mb-2">{c}</p> : <code key={c} tabIndex={0} className="block scroll-x whitespace-pre bg-panel border rounded-sm px-3 py-2 mb-2">{c}</code>)}</div>}
        </div>
        <aside className="space-y-8">
          <dl className="space-y-3">{([["Easy to learn", 6 - t.ratings.learning], ["Little upkeep", 6 - t.ratings.maintenance], ["Room to grow", t.ratings.scalability], ["Performance", t.ratings.performance], ["Developer experience", t.ratings.dx], ["Maturity", t.ratings.maturity], ["Documentation", t.ratings.docs], ["Easy to leave", 6 - t.ratings.lockIn]] as const).map(([k, v]) => <div key={k} className="flex justify-between items-center gap-4"><dt>{k}</dt><dd>{bar(v)}</dd></div>)}</dl>
          <dl className="space-y-2"><div><dt className="text-soft">Used for</dt><dd className="font-semibold">{t.slots.map((s) => CATEGORIES[s]).join(", ")}</dd></div><div><dt className="text-soft">Licence</dt><dd className="font-semibold">{t.license}</dd></div><div><dt className="text-soft">On your own server</dt><dd className="font-semibold">{t.selfHost ? "Yes" : "No"}</dd></div></dl>
          {t.integrations.length > 0 && <div><h2 className="text-lg mb-2">Works well with</h2><ul className="flex flex-wrap gap-x-4 gap-y-2">{t.integrations.flatMap((i) => by.get(i) ?? []).map((x) => <li key={x.id}><Link className="link inline-flex items-center gap-2 min-h-9" href={`/technologies/${x.id}`}><TechIcon tech={x} size={17} />{x.name}</Link></li>)}</ul></div>}
          {rivals.length > 0 && <div><h2 className="text-lg mb-2">Instead of it</h2><ul className="space-y-3">{rivals.map((x) => <li key={x.id}><Link className="link font-semibold" href={`/technologies/${x.id}`}>{x.name}</Link> <span className="text-soft">when {x.betterWhen}.</span></li>)}</ul></div>}
        </aside>
      </div>
    </div>
  );
}
