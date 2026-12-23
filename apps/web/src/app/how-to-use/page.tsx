import type { Metadata } from "next";
import Link from "next/link";
import { Shot } from "@/components/shot";

export const metadata: Metadata = { title: "How to use", description: "Go from an idea to a costed plan with Stackwise in five steps." };

const STEPS: { title: string; text: string; shot: string; alt: string; more: [string, string] }[] = [
  { title: "Describe what you want to build", text: "Write it the way you would tell a friend. Say who uses it, what they do, where they are and what you can spend. Then correct anything that was misread and answer the few questions left.", shot: "questions", alt: "The description on the left and questions about users, languages and experience on the right", more: ["/docs/describe", "Writing a good description"] },
  { title: "Compare the two stacks", text: "The free stack is the cheapest that fits. The paid stack uses different trusted tools with more room to grow. Each part gives its reason, its price and its weak point.", shot: "stacks", alt: "Cards for each technology in the paid stack with prices, reasons and other trusted options", more: ["/docs/two-stacks", "Free and paid stacks"] },
  { title: "Swap what you do not like", text: "Open any part and choose another option. The costs, diagram and documents follow, and you are warned if two parts do not work together.", shot: "swap", alt: "The details panel for one technology, open beside the stack", more: ["/docs/choosing", "How technologies are chosen"] },
  { title: "Check the cost before you grow", text: "Move the slider to see the bill for each stack at any number of users. You can see when a free plan runs out, and which service costs the most.", shot: "costs", alt: "A chart of monthly cost for both stacks as users increase", more: ["/docs/costs", "How costs are worked out"] },
  { title: "Take the plan with you", text: "Export the diagram, follow the roadmap and download the documents. Create an account to save the project and share it with your team.", shot: "architecture", alt: "The architecture diagram, showing how the parts connect", more: ["/docs/documents", "Roadmap and documents"] },
];

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-8 pt-16 sm:pt-20">
      <header className="max-w-3xl"><h1 className="text-4xl sm:text-5xl !leading-[1.08] tracking-tight">How to use Stackwise</h1><p className="mt-5 text-xl text-soft max-w-[56ch]">Five steps from an idea to a plan with real costs. You do not need an account to try it.</p><p className="mt-7"><Link href="/new" className="btn btn-main">Start a plan</Link></p></header>
      <ol className="mt-16 space-y-20">{STEPS.map((s, i) => (
        <li key={s.title} className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] gap-x-12 gap-y-6 items-start">
          <div className="lg:sticky lg:top-28"><p aria-hidden className="size-9 grid place-items-center rounded-full border !border-[#4a3a78] text-violet num">{i + 1}</p><h2 className="mt-4 text-3xl">{s.title}</h2><p className="mt-3 text-lg text-soft max-w-[48ch]">{s.text}</p><p className="mt-4"><Link href={s.more[0]} className="link">{s.more[1]}</Link></p></div>
          <Shot name={s.shot} alt={s.alt} first={i === 0} />
        </li>))}</ol>
    </div>
  );
}
