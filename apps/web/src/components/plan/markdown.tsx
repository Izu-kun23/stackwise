"use client";
import { useEffect, useId, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

function Mermaid({ code }: { code: string }) {
  const id = "m" + useId().replace(/\W/g, "");
  const [svg, setSvg] = useState<string | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    void import("mermaid").then(async ({ default: m }) => {
      // Boxes are sized by measuring text, so the font has to be there first.
      await document.fonts.ready;
      m.initialize({ startOnLoad: false, securityLevel: "strict", theme: "neutral", fontFamily: getComputedStyle(document.body).fontFamily, themeVariables: { fontSize: "14px" } });
      const r = await m.render(id, code);
      if (live) setSvg(r.svg);
    }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [code, id]);
  if (failed) return <pre className="scroll-x bg-sunk border rounded-md p-4 text-sm" tabIndex={0}>{code}</pre>;
  return svg ? <div className="scroll-x my-4 border rounded-md p-3 [&_svg]:max-w-none" tabIndex={0} role="img" aria-label="Diagram" dangerouslySetInnerHTML={{ __html: svg }} /> : <p className="text-soft py-6">Drawing…</p>;
}

/** Shows Markdown safely: raw HTML in the text is not rendered. */
export function Markdown({ text, figure }: { text: string; figure?: ReactNode }) {
  return (
    <div className="prose-doc">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
        a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
        table: ({ children }) => <div className="scroll-x my-4" tabIndex={0}><table>{children}</table></div>,
        pre: ({ children }) => {
          const p = (children as { props?: { className?: string; children?: unknown } })?.props;
          if (figure && String(p?.children).startsWith("flowchart")) return figure;
          return p?.className === "language-mermaid" ? <Mermaid code={String(p.children)} /> : <pre className="scroll-x bg-sunk border rounded-md p-4" tabIndex={0}>{children}</pre>;
        },
      }}>{text}</ReactMarkdown>
    </div>
  );
}
