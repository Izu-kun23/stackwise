"use client";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { passText } from "@/lib/draft";
import { EXAMPLES } from "@/lib/examples";

export function DescribeBox({ value, onChange, onSubmit, busy, button = "Read my idea" }: { value: string; onChange: (v: string) => void; onSubmit: () => void; busy?: boolean; button?: string }) {
  const short = value.trim().length < 12;
  const [tried, setTried] = useState(false);
  return (
    <form onSubmit={(e) => { e.preventDefault(); setTried(true); if (!short) onSubmit(); }}>
      <label htmlFor="idea" className="block font-semibold text-3xl sm:text-4xl tracking-[-.03em] mb-5">What do you want to build?</label>
      <div className="rounded-xl border bg-panel p-5 sm:p-6 shadow-xl shadow-ink/5 focus-within:border-teal">
        <textarea id="idea" className="block w-full bg-transparent text-lg leading-relaxed resize-y outline-none" rows={4} maxLength={6000} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby="idea-help" aria-invalid={tried && short}
          placeholder="Say who uses it, what they do, where they are, and what you can spend." />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <p id="idea-help" className={`text-[.95rem] ${tried && short ? "text-bad" : "text-soft"}`}>{tried && short ? "Write at least one full sentence." : "Plain words are fine. You can correct anything afterwards."}</p>
          <button className="btn btn-main" disabled={busy}>{busy ? "Reading…" : button}<ArrowRight size={18} aria-hidden /></button>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2 text-[.95rem]"><span className="text-soft mr-1">Try an example:</span>
        {EXAMPLES.map(([name, text]) => <button key={name} type="button" className="btn btn-small" onClick={() => onChange(text)}>{name}</button>)}
      </div>
    </form>
  );
}

export function StartBox() {
  const [text, setText] = useState("");
  const router = useRouter();
  return <DescribeBox value={text} onChange={setText} onSubmit={() => { passText.set(text.trim()); router.push("/new"); }} />;
}
