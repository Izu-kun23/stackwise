import { seedCatalog } from "@stackwise/core";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "About", description: "What Stackwise is for, how it decides, and what it cannot do." };

const PARTS: [string, string[]][] = [
  ["Why it exists", ["Choosing technologies is one of the first decisions in a project, and one of the hardest to undo. Most advice is either a list of what is popular or the favourite tools of whoever you ask.", "Stackwise starts from the project instead. Who uses it, what it must do, where the users are, what you know and what you can spend all change the answer."]],
  ["How it decides", [`It keeps facts about ${seedCatalog.length} technologies: what they are good at, where they fall short, what they cost and what they work with. Each option is scored against your project, and only established ones are suggested.`, "The scoring is fixed and visible. The same project always gives the same plan, and AI never picks the technologies."]],
  ["What it cannot do", ["Costs are estimates for planning. Providers change their prices, so check their own pages before you commit. Prices we have not confirmed are marked.", "A plan is a strong starting point, not a replacement for someone who knows your business. Projects with legal, medical or financial duties need expert review."]],
];

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-8 pt-16 sm:pt-20">
      <h1 className="text-4xl sm:text-5xl !leading-[1.08] tracking-tight max-w-[20ch]">Technology advice that starts with your project</h1>
      <p className="mt-5 text-xl text-soft max-w-[58ch]">Stackwise helps people choose what to build with, before they write any code or pay for anything.</p>
      <div className="mt-14 border-t">{PARTS.map(([h, ps]) => <section key={h} className="border-b py-10 grid md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-12 gap-y-4"><h2 className="text-3xl">{h}</h2><div className="space-y-4 text-lg text-[#c9c9c9] max-w-[64ch]">{ps.map((p) => <p key={p}>{p}</p>)}</div></section>)}</div>
      <p className="mt-10 flex flex-wrap gap-3"><Link href="/new" className="btn btn-main">Start a plan</Link><Link href="/docs/choosing" className="btn">Read how technologies are chosen</Link></p>
    </div>
  );
}
