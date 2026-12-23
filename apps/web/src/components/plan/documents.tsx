"use client";
import type { DocumentKey } from "@stackwise/core";
import { Copy, Download, Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { api, messageOf, type Documents as Docs } from "@/lib/api";
import { download, fileName } from "@/lib/format";
import { Busy, Notice, TierSwitch } from "../bits";
import { useShared } from "../providers";
import { DiagramFigure } from "./architecture";
import { usePlan } from "./context";
import { Markdown } from "./markdown";

export function Documents() {
  const { input, tier, setTier, blueprint, busy } = usePlan(), { say } = useShared();
  const [docs, setDocs] = useState<Docs | null>(null), [error, setError] = useState(""), [key, setKey] = useState<DocumentKey | "all">("overview");
  useEffect(() => {
    if (busy) return;
    let live = true;
    setError("");
    api.documents(input, tier).then((d) => { if (live) setDocs(d); }).catch((e) => { if (live) setError(messageOf(e)); });
    return () => { live = false; };
  }, [input, tier, busy]);
  const text = docs ? (key === "all" ? docs.combined : docs.documents[key]) : "";
  const name = `${fileName(blueprint.requirements.name)}-${tier}-${key === "all" ? "blueprint" : key}.md`;
  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap gap-4 items-center justify-between">
        <TierSwitch tier={tier} onChange={setTier} />
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-small" disabled={!text} onClick={() => navigator.clipboard.writeText(text).then(() => say("Copied."), () => say("Your browser did not allow copying. Download it instead.", true))}><Copy size={16} aria-hidden />Copy</button>
          <button className="btn btn-small" disabled={!text} onClick={() => download(name, text)}><Download size={16} aria-hidden />Download this</button>
          <button className="btn btn-small" disabled={!docs} onClick={() => docs && download(`${fileName(blueprint.requirements.name)}-${tier}-blueprint.md`, docs.combined)}><Download size={16} aria-hidden />Download everything</button>
          <button className="btn btn-small" disabled={!text} onClick={() => window.print()}><Printer size={16} aria-hidden />Print or save as PDF</button>
        </div>
      </div>
      {error ? <Notice tone="bad">{error}</Notice> : !docs ? <Busy text="Writing the documents" /> : (
        <div className="grid lg:grid-cols-[15rem_1fr] gap-6 items-start">
          <nav aria-label="Documents" className="no-print flex lg:flex-col gap-1 scroll-x">{[...(Object.entries(docs.titles) as [DocumentKey, string][]), ["all", "Everything in one"] as const].map(([k, v]) => <button key={k} aria-current={k === key ? "page" : undefined} onClick={() => setKey(k)} className="text-left whitespace-nowrap px-3 min-h-10 rounded-md hover:bg-panel aria-[current]:bg-sunk aria-[current]:text-ink">{v}</button>)}</nav>
          <article className="panel p-5 sm:p-8 min-w-0"><Markdown text={text} figure={<DiagramFigure />} /></article>
        </div>
      )}
    </div>
  );
}
