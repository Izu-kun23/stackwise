import type { ReactNode } from "react";
import { DocsNav } from "@/components/docs-nav";
import { docHref, DOCS } from "@/lib/docs";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-8 flex-1 lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:gap-12">
      <DocsNav links={DOCS.map((g) => ({ group: g.group, pages: g.pages.map((p) => ({ href: docHref(p.slug), title: p.title })) }))} />
      {children}
    </div>
  );
}
