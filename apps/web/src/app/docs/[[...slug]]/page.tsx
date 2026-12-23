import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { DOC_PAGES, docHref, headingId } from "@/lib/docs";

type Props = { params: Promise<{ slug?: string[] }> };
const find = async ({ params }: Props) => { const s = ((await params).slug ?? []).join("/"); return DOC_PAGES.findIndex((p) => p.slug === s); };

export const dynamicParams = false;
export const generateStaticParams = () => DOC_PAGES.map((p) => ({ slug: p.slug ? [p.slug] : [] }));
export async function generateMetadata(props: Props): Promise<Metadata> { const p = DOC_PAGES[await find(props)]; return p ? { title: `${p.title} | Docs`, description: p.intro } : {}; }

const textOf = (n: ReactNode): string => (Array.isArray(n) ? n.map(textOf).join("") : typeof n === "string" ? n : "");

export default async function Page(props: Props) {
  const i = await find(props), p = DOC_PAGES[i];
  if (!p) notFound();
  const heads = [...p.body.matchAll(/^## (.+)$/gm)].map((m) => m[1]!), before = DOC_PAGES[i - 1], after = DOC_PAGES[i + 1];
  return (
    <div className="min-w-0 pt-8 xl:grid xl:grid-cols-[minmax(0,1fr)_12rem] xl:gap-12">
      <article className="min-w-0 max-w-[46rem]">
        <p className="text-violet font-medium">{p.group}</p>
        <h1 className="mt-1.5 text-[2rem] !leading-tight">{p.title}</h1>
        <p className="mt-3 text-lg text-soft">{p.intro}</p>
        <div className="prose-doc docs mt-6">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
            h2: ({ children }) => <h2 id={headingId(textOf(children))}>{children}</h2>,
            a: ({ href = "", children }) => <Link href={href}>{children}</Link>,
            table: ({ children }) => <div className="scroll-x panel my-5" tabIndex={0} role="region" aria-label="Table"><table>{children}</table></div>,
            pre: ({ children }) => <pre tabIndex={0} className="panel scroll-x p-4 my-4">{children}</pre>,
          }}>{p.body}</ReactMarkdown>
        </div>
        <nav aria-label="Next and previous page" className="no-print mt-12 grid sm:grid-cols-2 gap-4">
          {before ? <Link href={docHref(before.slug)} className="panel p-4 hover:bg-raised"><span className="flex items-center gap-1.5 text-soft"><ArrowLeft size={15} aria-hidden />Previous</span><span className="font-medium">{before.title}</span></Link> : <span className="hidden sm:block" />}
          {after && <Link href={docHref(after.slug)} className="panel p-4 hover:bg-raised text-right"><span className="flex items-center justify-end gap-1.5 text-soft">Next<ArrowRight size={15} aria-hidden /></span><span className="font-medium">{after.title}</span></Link>}
        </nav>
      </article>
      <nav aria-label="On this page" className="no-print hidden xl:block"><div className="sticky top-24"><p className="font-medium mb-2">On this page</p><ul>{heads.map((h) => <li key={h}><a href={`#${headingId(h)}`} className="block py-1 text-soft hover:text-ink">{h}</a></li>)}</ul></div></nav>
    </div>
  );
}
