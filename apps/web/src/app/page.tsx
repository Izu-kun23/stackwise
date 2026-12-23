import { analyseWithRules, buildBlueprint, seedCatalog, SLOTS, type Slot, type Tier } from "@stackwise/core";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { TechIcon } from "@/components/bits";
import { StartBox } from "@/components/describe-box";
import { ExampleStacks, type ExampleView } from "@/components/example-stacks";
import { Shot } from "@/components/shot";
import { priceOf } from "@/components/plan/price";
import { EXAMPLES } from "@/lib/examples";

const SHOWN: Slot[] = ["mobile", "web", "backend", "database", "payments", "push", "email", "hosting"];
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-GB")}`;

/** The words in each example that lead to a part or a price. */
const WORDS = ["multi-vendor marketplace", "upload products", "receive payments", "track orders", "Android and iOS", "Nigeria", "My budget is limited", "book appointments", "email reminders", "Manchester", "beginner", "no budget", "SaaS", "Europe", "send invoices", "teams", "monthly subscriptions", "reports", "TypeScript", "20,000 users", "moderate budget", "portfolio", "photography", "contact form"];

/** Splits a description at those words. */
function split(text: string, quotes: string[]) {
  const spans = quotes.map((q) => [text.indexOf(q), text.indexOf(q) + q.length] as [number, number]).filter(([a]) => a >= 0).sort((x, y) => x[0] - y[0]);
  const out: { t: string; hit: boolean }[] = [];
  let at = 0;
  for (const [a, b] of spans) { if (a < at) continue; out.push({ t: text.slice(at, a), hit: false }, { t: text.slice(a, b), hit: true }); at = b; }
  return [...out, { t: text.slice(at), hit: false }].filter((p) => p.t);
}

// The examples on this page are real output, worked out when the site is built. Prices are for 1,000 users a month.
const examples: ExampleView[] = EXAMPLES.map(([name, text]) => {
  const b = buildBlueprint(analyseWithRules(text), seedCatalog, undefined, new Date(0)), { free, paid } = b.stacks;
  const pick = (t: Tier, s: Slot) => b.stacks[t].picks.find((p) => p.slot === s);
  const cell = (t: Tier, s: Slot) => { const p = pick(t, s), x = p && b.technologies[p.techId]; return x ? { name: x.name, icon: x.icon, color: x.color, price: priceOf(b.stacks[t], x, 1, usd, !!p.bundledWith) } : null; };
  return {
    name, text: split(text, WORDS),
    rows: SHOWN.filter((s) => pick("free", s) || pick("paid", s)).map((s) => {
      const used = [pick("free", s)?.techId, pick("paid", s)?.techId];
      const others = (pick("free", s) ?? pick("paid", s))!.alternatives.filter((o) => o.trusted && !o.blocked && !used.includes(o.techId)).slice(0, s === "database" ? 2 : 1);
      return { slot: SLOTS[s], free: cell("free", s), paid: cell("paid", s), others: others.map((o) => { const x = b.technologies[o.techId]!; return { name: x.name, icon: x.icon, color: x.color, when: x.betterWhen }; }) };
    }),
    totals: [1, 2].map((i) => ({ users: free.costs[i]!.mau.toLocaleString("en-GB"), free: usd(free.costs[i]!.total), paid: usd(paid.costs[i]!.total) })),
  };
});

const known = ["nextjs", "react-native", "flutter", "laravel", "django", "postgresql", "mongodb", "supabase", "firebase", "stripe", "paystack", "auth0", "cloudflare", "vercel", "aws", "github"].flatMap((id) => seedCatalog.filter((t) => t.id === id));

const STEPS: [string, string][] = [
  ["Describe it", "Say what you want to build in plain words, then answer a few short questions."],
  ["Compare", "See two different stacks side by side, with the reason and price for every part."],
  ["Adjust", "Swap any part. The costs, diagram and documents follow."],
  ["Build", "Follow the roadmap and take the documents with you."],
];
const FEATURES: { title: string; text: string; shot: string; alt: string; href: string; more: string }[] = [
  { title: "Know the bill before you grow", text: "See what each stack costs from your first test to 200,000 users, when a free plan runs out, and which service takes the most.", shot: "costs", alt: "A chart of monthly cost for both stacks as users increase", href: "/docs/costs", more: "How costs are worked out" },
  { title: "See how the parts connect", text: "Every plan comes with an architecture diagram for your project. Move parts, add your own and export it for your team.", shot: "architecture", alt: "An architecture diagram with the website, app, backend, data and outside services", href: "/docs/architecture", more: "About the diagram" },
];
const QUESTIONS: [string, string][] = [
  ["Is it free to use?", "Yes. You can make a plan without an account. Create one when you want to save projects or share them."],
  ["Why two stacks?", "So you have a real choice. One is the cheapest that fits, the other uses different tools that are worth paying for as you grow."],
  ["Does AI choose the technologies?", "No. Fixed rules score each option against your project, and you can see the scores. The same project always gives the same plan."],
  ["Are the prices exact?", "They are estimates from published prices, each with the date it was checked. Prices that have not been confirmed are marked."],
];

export default function Home() {
  return (
    <>
      <section className="hero px-4 sm:px-8 pt-16 sm:pt-24 pb-4 text-center">
        <h1 className="mx-auto max-w-[16ch] text-[2.6rem] sm:text-6xl !leading-[1.05] tracking-tight">Find the right stack before you write any code</h1>
        <p className="mx-auto mt-6 text-xl text-[#b8b8b8] max-w-[54ch]">Describe your idea and get two stacks of trusted technologies: the cheapest that works, and one worth paying for.</p>
        <div className="mx-auto mt-10 max-w-3xl text-left"><StartBox /></div>
        <p className="mt-6 text-soft">New here? <Link href="/how-to-use" className="link text-ink">See how it works</Link></p>
      </section>

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-8">
        <section aria-labelledby="example" className="mt-24">
          <h2 id="example" className="text-4xl tracking-tight">Your words decide what goes in</h2>
          <p className="mt-3 text-lg text-soft max-w-[62ch]">Pick a kind of app to see how its two stacks change. The highlighted words are the ones that shaped it.</p>
          <ExampleStacks list={examples} />
        </section>

        <section aria-labelledby="steps" className="mt-28">
          <h2 id="steps" className="text-4xl tracking-tight">From idea to plan in four steps</h2>
          <ol className="mt-9 grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-9">{STEPS.map(([h, t], i) => <li key={h} className="border-t !border-[#4a3a78] pt-5"><p aria-hidden className="num text-violet">{i + 1}</p><h3 className="mt-1 text-2xl">{h}</h3><p className="mt-2 text-soft">{t}</p></li>)}</ol>
        </section>

        {FEATURES.map((f, i) => (
          <section key={f.title} className="mt-28 grid lg:grid-cols-12 gap-x-12 gap-y-7 items-center">
            <div className={`lg:col-span-4 ${i % 2 ? "lg:order-2" : ""}`}><h2 className="text-4xl tracking-tight">{f.title}</h2><p className="mt-4 text-lg text-soft">{f.text}</p><p className="mt-5"><Link href={f.href} className="link">{f.more}</Link></p></div>
            <div className="lg:col-span-8"><Shot name={f.shot} alt={f.alt} /></div>
          </section>
        ))}

        <section aria-labelledby="trust" className="mt-28 grid lg:grid-cols-12 gap-x-12 gap-y-8">
          <div className="lg:col-span-4"><h2 id="trust" className="text-4xl tracking-tight">Only technologies with a record</h2><p className="mt-4 text-lg text-soft">Suggestions come from established tools among {seedCatalog.length} we keep facts on. Newer ones are there if you ask for them.</p><p className="mt-6"><Link className="btn" href="/technologies">Browse all {seedCatalog.length} technologies</Link></p></div>
          <ul className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 content-start">{known.map((t) => <li key={t.id}><Link href={`/technologies/${t.id}`} className="panel h-full flex items-center gap-3 px-3.5 py-3 font-medium hover:bg-raised"><TechIcon tech={t} size={20} /><span className="min-w-0">{t.name}</span></Link></li>)}</ul>
        </section>

        <section aria-labelledby="faq" className="mt-28 grid lg:grid-cols-12 gap-x-12 gap-y-6">
          <h2 id="faq" className="lg:col-span-4 text-4xl tracking-tight">Common questions</h2>
          <div className="lg:col-span-8 border-t">{QUESTIONS.map(([q, a]) => <details key={q} className="group border-b"><summary className="flex items-center justify-between gap-4 py-5 text-xl font-medium list-none [&::-webkit-details-marker]:hidden">{q}<ChevronDown size={20} aria-hidden className="shrink-0 text-soft transition-transform group-open:rotate-180" /></summary><p className="pb-6 text-lg text-soft max-w-[62ch]">{a}</p></details>)}</div>
        </section>

        <section className="mt-28 panel hero !border-[#4a3a78] px-6 py-14 text-center"><h2 className="text-4xl tracking-tight">What are you building?</h2><p className="mt-3 text-lg text-[#b8b8b8]">Your first plan takes a few minutes and needs no account.</p><p className="mt-7 flex flex-wrap justify-center gap-3"><Link href="/new" className="btn btn-main">Start a plan</Link><Link href="/docs" className="btn">Read the docs</Link></p></section>
      </div>
    </>
  );
}
