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
    <form onSubmit={(e) => { e.preventDefault(); setTried(true); if (!short) onSubmit(); }} className="panel !border-[#4a3a78] p-4 sm:p-5">
      <label htmlFor="idea" className="label text-lg">What do you want to build?</label>
      <textarea id="idea" className="field !text-[1.05rem] leading-relaxed" rows={6} maxLength={6000} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby="idea-help" aria-invalid={tried && short}
        placeholder="Say who uses it, what they do, where they are, and what you can spend." />
      <p id="idea-help" className={`mt-1 text-[.95rem] ${tried && short ? "text-bad" : "text-soft"}`}>{tried && short ? "Write at least one full sentence." : "Plain words are fine. You can correct anything afterwards."}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <button className="btn btn-main" disabled={busy}>{busy ? "Reading…" : button}<ArrowRight size={18} aria-hidden /></button>
        <div className="flex flex-wrap items-center gap-2 text-[.95rem]"><span className="text-soft">Try:</span>
          {EXAMPLES.map(([name, text]) => <button key={name} type="button" className="btn btn-small" onClick={() => onChange(text)}>{name}</button>)}
        </div>
      </div>
    </form>
  );
}

export function StartBox() {
  const [text, setText] = useState("");
  const router = useRouter();
  return <DescribeBox value={text} onChange={setText} onSubmit={() => { passText.set(text.trim()); router.push("/new"); }} />;
}
