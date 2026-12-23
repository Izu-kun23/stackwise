import { analyseWithRules, buildBlueprint, seedCatalog, SLOTS, type Slot, type Tier } from "@stackwise/core";
import Link from "next/link";
import { StartBox } from "@/components/describe-box";
import { ExampleStacks, type ExampleView } from "@/components/example-stacks";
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

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-8 pt-10 sm:pt-14">
      <section className="max-w-3xl">
        <h1 className="text-[2rem] sm:text-[2.6rem] !leading-[1.12]">Find the right stack before you write any code</h1>
        <p className="mt-4 mb-7 text-lg text-soft max-w-[62ch]">Describe your idea. Get two different stacks built from trusted technologies: the cheapest one that works, and one worth paying for. Both come with costs, a diagram and a build plan.</p>
        <StartBox />
      </section>

      <section aria-labelledby="example" className="mt-16">
        <h2 id="example" className="text-2xl">Your words decide what goes in</h2>
        <p className="mt-1.5 text-soft">Pick a kind of app to see how its two stacks change. The highlighted words are the ones that shaped it.</p>
        <ExampleStacks list={examples} />
      </section>

      <section aria-labelledby="how" className="mt-16">
        <h2 id="how" className="text-2xl">Every choice comes with its reason, its price and its weak points</h2>
        <div className="mt-5 grid md:grid-cols-3 gap-4">
          {[
            ["Only trusted technologies", `Suggestions come from ${seedCatalog.length} technologies with recorded prices, limits and dates. Only those with an established record are suggested. Newer ones are there if you ask for them.`],
            ["Nothing you do not need", "A portfolio does not get a database. A marketplace does not get Kubernetes. The plan grows only when your project gives it a reason to."],
            ["Yours to change", "Swap any part and the rest adapts. You see what the change does to the cost, what stops working together and what to use instead."],
          ].map(([h, p]) => <div key={h} className="panel p-5"><h3 className="text-lg">{h}</h3><p className="mt-2 text-soft">{p}</p></div>)}
        </div>
        <p className="mt-6"><Link className="btn" href="/technologies">Browse all {seedCatalog.length} technologies</Link></p>
      </section>
    </div>
  );
}
