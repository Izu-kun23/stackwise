import Link from "next/link";
import { Brand } from "./header";

const GROUPS: [string, [string, string][]][] = [
  ["Stackwise", [["/new", "Start a plan"], ["/how-to-use", "How to use"], ["/technologies", "Technologies"], ["/about", "About"]]],
  ["Docs", [["/docs", "Introduction"], ["/docs/first-plan", "Your first plan"], ["/docs/two-stacks", "Free and paid stacks"], ["/docs/costs", "How costs are worked out"]]],
  ["Account", [["/login", "Sign in"], ["/signup", "Create account"], ["/dashboard", "Projects"]]],
];

export function Footer() {
  return (
    <footer className="no-print border-t mt-24 bg-side">
      <div className="mx-auto max-w-7xl px-4 sm:px-8 py-12 grid gap-10 sm:grid-cols-3 lg:grid-cols-[1.8fr_1fr_1fr_1fr]">
        <div className="sm:col-span-3 lg:col-span-1"><Brand /><p className="mt-4 text-soft max-w-[44ch] text-[.93rem]">Costs are planning estimates, not quotations. Check the provider&rsquo;s own page before you commit. Product names and marks belong to their owners.</p></div>
        {GROUPS.map(([name, links]) => <nav key={name} aria-label={`${name} links`}><p className="font-medium mb-3">{name}</p><ul className="space-y-1">{links.map(([h, t]) => <li key={h}><Link href={h} className="inline-block py-1 text-soft hover:text-ink">{t}</Link></li>)}</ul></nav>)}
      </div>
    </footer>
  );
}
