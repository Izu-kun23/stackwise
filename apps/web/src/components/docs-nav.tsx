"use client";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export type DocLinks = { group: string; pages: { href: string; title: string }[] }[];

/** The docs menu: a side column on wide screens, a fold-out on small ones. */
export function DocsNav({ links }: { links: DocLinks }) {
  const path = usePathname(), [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const now = links.flatMap((g) => g.pages).find((p) => p.href === path)?.title ?? "Docs";
  const list = links.map((g) => <div key={g.group} className="mb-7"><p className="px-3 mb-1.5 font-semibold">{g.group}</p>{g.pages.map((p) => <Link key={p.href} href={p.href} aria-current={p.href === path ? "page" : undefined} className="nav-item !min-h-9 !whitespace-normal">{p.title}</Link>)}</div>);
  return (
    <>
      <div className="no-print lg:hidden sticky top-16 z-20 -mx-4 sm:-mx-8 border-b bg-ground">
        <button className="w-full min-h-12 px-4 sm:px-8 flex items-center justify-between font-medium" aria-expanded={open} aria-controls="docs-menu" onClick={() => setOpen(!open)}><span><span className="text-soft">Docs: </span>{now}</span><ChevronDown size={18} aria-hidden className={open ? "rotate-180" : ""} /></button>
        {open && <nav id="docs-menu" aria-label="Docs" className="border-t px-1 sm:px-5 pt-4 max-h-[65dvh] overflow-y-auto">{list}</nav>}
      </div>
      <aside className="no-print hidden lg:block border-r"><nav aria-label="Docs" className="sticky top-16 max-h-[calc(100dvh-4rem)] overflow-y-auto py-8 pr-5 -ml-3">{list}</nav></aside>
    </>
  );
}
