"use client";
import { applyAnswers, openQuestions, zBlueprintInput, type Analysis } from "@stackwise/core";
import { ArrowRight, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Notice } from "./bits";
import { DescribeBox } from "./describe-box";
import { RequirementsForm, formReady } from "./requirements-form";
import { useShared } from "./providers";
import { api, messageOf } from "@/lib/api";
import { passText, readDraft, writeDraft } from "@/lib/draft";

/** Shows the description with one quoted passage picked out. */
function Words({ text, quote }: { text: string; quote?: string }) {
  const flat = quote && new RegExp(quote.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+"), "i").exec(text);
  if (!flat) return <>{text}</>;
  return <>{text.slice(0, flat.index)}<mark className="marked">{flat[0]}</mark>{text.slice(flat.index + flat[0].length)}</>;
}

export function NewPlan() {
  const router = useRouter();
  const { meta } = useShared();
  const [text, setText] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [point, setPoint] = useState<string | null>(null);
  const [hasDraft, setHasDraft] = useState(false);
  const started = useRef(false), heading = useRef<HTMLHeadingElement>(null);

  async function read(t: string) {
    setBusy(true); setError("");
    try { setAnalysis(await api.analyze(t)); setAnswers({}); requestAnimationFrame(() => { window.scrollTo({ top: 0 }); heading.current?.focus(); }); }
    catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  }
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    setHasDraft(!!readDraft());
    const t = passText.take();
    if (t) { setText(t); void read(t); }
  }, []);

  if (!analysis) return (
    <div className="mx-auto w-full max-w-3xl px-4 sm:px-8 pt-8">
      <h1 className="text-3xl sm:text-4xl">Start a new plan</h1>
      <p className="mt-3 mb-8 text-soft">Next you will see what was understood and answer anything that is missing.</p>
      {error && <div className="mb-4"><Notice tone="bad">{error}</Notice></div>}
      <DescribeBox value={text} onChange={setText} onSubmit={() => void read(text.trim())} busy={busy} />
      {hasDraft && <p className="mt-6">You have an unsaved plan in this browser. <a href="/plan" className="link font-semibold">Open it</a></p>}
    </div>
  );

  const questions = openQuestions(analysis);
  const build = () => {
    const given = Object.fromEntries(Object.entries(answers).filter(([, v]) => v.length));
    const input = zBlueprintInput.parse({ description: text.trim(), analysis: applyAnswers(analysis, given) });
    writeDraft(input);
    router.push("/plan");
  };
  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-8 pt-8">
      <h1 ref={heading} tabIndex={-1} className="text-3xl sm:text-4xl !outline-none">{questions.length ? "A few things to settle" : "Check what was understood"}</h1>
      <div className="mt-8 grid lg:grid-cols-[1fr_2fr] gap-8 items-start">
        <aside className="lg:sticky lg:top-6">
          <h2 className="text-lg mb-2">Your description</h2>
          <p className="text-lg leading-relaxed whitespace-pre-wrap break-words max-h-[50vh] overflow-y-auto"><Words text={text} quote={point ? analysis.evidence[point] : undefined} /></p>
          <button className="btn btn-small mt-4" onClick={() => setAnalysis(null)}><Pencil size={16} aria-hidden />Change it</button>
          <p className="mt-4 text-soft text-[.95rem]">{analysis.source === "ai" ? `Read by ${meta?.ai?.name ?? "an AI model"}. The recommendations themselves come from the knowledge base.` : "Read with built-in rules, so unusual wording can be missed. Check the details."} Point at a detail to see the words behind it.</p>
        </aside>
        <div className="space-y-8">
          {analysis.notice && <Notice>{analysis.notice}</Notice>}
          {questions.length > 0 && (
            <section aria-label="Questions" className="panel p-5 sm:p-6 space-y-7">
              {questions.map((q) => (
                <fieldset key={q.id}>
                  <legend className="font-display font-semibold text-lg">{q.prompt}</legend>
                  <p className="text-soft mb-3">{q.why}</p>
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((o) => {
                      const on = (answers[q.id] ?? []).includes(o.value);
                      return (
                        <label key={o.value} className={`inline-flex items-center min-h-11 px-3.5 rounded-md border cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-teal ${on ? "bg-brand text-white border-brand" : "border-edge hover:bg-sunk"}`}>
                          <input type={q.multiple ? "checkbox" : "radio"} name={q.id} className="sr-only" checked={on} onChange={() => setAnswers((a) => ({ ...a, [q.id]: q.multiple ? (on ? a[q.id]!.filter((x) => x !== o.value) : [...(a[q.id] ?? []), o.value]) : [o.value] }))} />
                          {o.label}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
              <p className="text-soft">Skip anything you are unsure about. The plan will list what it had to assume.</p>
            </section>
          )}
          <details className="panel p-5 sm:p-6" open={!questions.length}>
            <summary className="font-display font-semibold text-lg">What was understood: {analysis.requirements.name}, {analysis.requirements.features.length} features</summary>
            <div className="mt-6"><RequirementsForm analysis={analysis} onChange={setAnalysis} onPoint={setPoint} /></div>
          </details>
          <button className="btn btn-main text-lg" disabled={!formReady(analysis)} onClick={build}>Build my plan<ArrowRight size={18} aria-hidden /></button>
        </div>
      </div>
    </div>
  );
}
