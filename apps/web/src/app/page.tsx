import { analyseWithRules, buildBlueprint, byTier, seedCatalog, SLOTS, TIERS, type Slot, type Technology, type Tier } from "@stackwise/core";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { TechIcon } from "@/components/bits";
import { StartBox } from "@/components/describe-box";
import { ExampleStacks, type ExampleView } from "@/components/example-stacks";
import { HeroArt } from "@/components/hero-art";
import { Shot, type ShotName } from "@/components/shot";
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
  const b = buildBlueprint(analyseWithRules(text), seedCatalog, undefined, new Date(0));
  const pick = (t: Tier, s: Slot) => b.stacks[t].picks.find((p) => p.slot === s);
  const cell = (t: Tier, s: Slot) => { const p = pick(t, s), x = p && b.technologies[p.techId]; return x ? { name: x.name, icon: x.icon, color: x.color, price: priceOf(b.stacks[t], x, 1, usd, !!p.bundledWith) } : null; };
  return {
    name, text: split(text, WORDS),
    rows: SHOWN.filter((s) => TIERS.some((t) => pick(t, s))).map((s) => {
      const used = TIERS.map((t) => pick(t, s)?.techId);
      const others = (pick("free", s) ?? pick("paid", s))!.alternatives.filter((o) => o.trusted && !o.blocked && !o.unsuited && !used.includes(o.techId)).slice(0, s === "database" ? 2 : 1);
      return { slot: SLOTS[s], cells: byTier((t) => cell(t, s)), others: others.map((o) => { const x = b.technologies[o.techId]!; return { name: x.name, icon: x.icon, color: x.color, when: x.betterWhen }; }) };
    }),
    totals: [1, 2].map((i) => ({ users: b.stacks.free.costs[i]!.mau.toLocaleString("en-GB"), cost: byTier((t) => usd(b.stacks[t].costs[i]!.total)) })),
  };
});

const known = ["nextjs", "react-native", "flutter", "laravel", "django", "postgresql", "mongodb", "supabase", "firebase", "stripe", "paystack", "auth0", "cloudflare", "vercel", "aws", "github"].flatMap((id) => seedCatalog.filter((t) => t.id === id));

const art = ([["react-native", "nextjs", "flutter"], ["supabase", "nodejs", "laravel"], ["cloudflare", "postgresql", "vercel", "mongodb"]] as const).map((ids) => ids.flatMap((id) => seedCatalog.filter((t) => t.id === id))) as [Technology[], Technology[], Technology[]];

const FEATURES: { title: string; text: string; shot: ShotName; alt: string; href: string; more: string }[] = [
  { title: "Describe it", text: "Say what you want to build in plain words. Stackwise finds the features, users and market, then asks only what is missing.", shot: "questions", alt: "The description on the left and questions about users, languages and experience on the right", href: "/docs/describe", more: "Writing a good description" },
  { title: "Compare it", text: "See a reason, a price and a weak point for every part. Swap anything, and the rest of the plan follows.", shot: "stacks", alt: "Cards for each technology with prices, reasons and other trusted options", href: "/docs/levels", more: "Free, affordable and paid" },
  { title: "Cost it", text: "See the bill from your first test to 200,000 users, when a free plan runs out, and which service takes the most.", shot: "costs", alt: "A chart of monthly cost for all three stacks as users increase", href: "/docs/costs", more: "How costs are worked out" },
  { title: "Build it", text: "Take the architecture diagram, roadmap and documents with you, or save the project and share it with your team.", shot: "architecture", alt: "An architecture diagram with the website, app, backend, data and outside services", href: "/docs/architecture", more: "About the diagram" },
];
const QUESTIONS: [string, string][] = [
  ["Is it free to use?", "Yes. You can make a plan without an account. Create one when you want to save projects or share them."],
  ["Why three levels?", "So you can start for free and know what comes next. The free tools come first, the affordable level pays for what keeps you online, and the paid level gives you the most room to grow."],
  ["Will it suggest something I do not need?", "No. A part is only added when your description calls for it, and a tool that is weak at something your project depends on is left out. If your description is not clear, you are asked before anything is suggested."],
  ["Does AI choose the technologies?", "No. Fixed rules score each option against your project, and you can see the scores. The same project always gives the same plan."],
  ["Are the prices exact?", "They are estimates from published prices, each with the date it was checked. Prices that have not been confirmed are marked."],
];

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-[86rem] px-4 sm:px-8">
      <section className="hero mt-3 rounded-xl px-6 sm:px-12 py-12 lg:py-10 grid lg:grid-cols-[minmax(0,10fr)_minmax(0,13fr)] gap-10 items-center overflow-hidden">
        <div>
          <h1 className="display">Find the right stack before you code</h1>
          <p className="mt-6 text-xl text-[#45433d] max-w-[40ch]">Describe your idea and get the free tools that fit it first, then affordable ones, then the ones worth paying more for.</p>
          <p className="mt-8 flex flex-wrap gap-3"><a href="#idea" className="btn btn-main">Start a plan</a><Link href="/how-to-use" className="btn">See how it works</Link></p>
        </div>
        <HeroArt layers={art} />
      </section>

      <section aria-label="Start a plan" className="mt-20 sm:mt-28 mx-auto max-w-3xl [&_label]:text-center"><StartBox /></section>

      <section aria-labelledby="example" className="mt-20 sm:mt-28 rounded-xl bg-panel px-4 sm:px-10 py-14 sm:py-20">
        <h2 id="example" className="big text-center">Your words decide what goes in</h2>
        <p className="mt-5 mx-auto text-lg text-soft text-center max-w-[58ch]">Pick a kind of app to see how its three stacks change. The highlighted words are the ones that shaped it.</p>
        <ExampleStacks list={examples} />
      </section>

      <section aria-labelledby="steps" className="mt-6 rounded-xl bg-panel px-5 sm:px-10 py-14 sm:py-20">
        <h2 id="steps" className="big text-center mx-auto max-w-[16ch]">From an idea to a plan you can build</h2>
        <div className="mt-14 sm:mt-20 space-y-16 sm:space-y-24">{FEATURES.map((f, i) => (
          <div key={f.title} className="grid lg:grid-cols-[minmax(0,4fr)_minmax(0,9fr)] gap-x-14 gap-y-7 items-center">
            <div><h3 className="text-4xl">{f.title}</h3><p className="mt-3 text-lg text-soft max-w-[44ch]">{f.text}</p><p className="mt-5"><Link href={f.href} className="link font-medium">{f.more}</Link></p></div>
            <Shot name={f.shot} alt={f.alt} tone={i} />
          </div>))}</div>
      </section>

      <section aria-labelledby="trust" className="mt-24 sm:mt-32 text-center">
        <h2 id="trust" className="big mx-auto max-w-[18ch]">Only technologies with a record</h2>
        <p className="mt-5 mx-auto text-lg text-soft max-w-[56ch]">Suggestions come from established tools among {seedCatalog.length} we keep facts on. Newer ones are there if you ask for them.</p>
        <ul className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-3 text-left">{known.map((t) => <li key={t.id}><Link href={`/technologies/${t.id}`} className="rounded-lg bg-panel h-full min-h-16 flex items-center gap-3 px-4 sm:px-5 py-3 font-medium transition-shadow hover:shadow-lg hover:shadow-ink/10"><TechIcon tech={t} size={22} /><span className="min-w-0">{t.name}</span></Link></li>)}</ul>
        <p className="mt-9"><Link className="btn" href="/technologies">Browse all {seedCatalog.length} technologies</Link></p>
      </section>

      <section aria-labelledby="faq" className="mt-24 sm:mt-32 grid lg:grid-cols-12 gap-x-12 gap-y-8">
        <h2 id="faq" className="lg:col-span-4 big">Common questions</h2>
        <div className="lg:col-span-8 space-y-3">{QUESTIONS.map(([q, a]) => <details key={q} className="group rounded-lg bg-panel px-5 sm:px-7"><summary className="flex items-center justify-between gap-4 py-5 text-xl font-semibold list-none rounded-md [&::-webkit-details-marker]:hidden">{q}<ChevronDown size={20} aria-hidden className="shrink-0 text-soft transition-transform group-open:rotate-180" /></summary><p className="pb-6 text-lg text-soft max-w-[62ch]">{a}</p></details>)}</div>
      </section>

      <section className="hero mt-24 sm:mt-32 rounded-xl px-6 py-16 sm:py-24 text-center"><h2 className="big">Plan it before you pay for it</h2><p className="mt-5 text-lg text-[#45433d]">Your first plan takes a few minutes and needs no account.</p><p className="mt-8 flex flex-wrap justify-center gap-3"><Link href="/new" className="btn btn-main">Start a plan</Link><Link href="/docs" className="btn">Read the docs</Link></p></section>
    </div>
  );
}
