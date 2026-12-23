"use client";
import type { Technology, Tier } from "@stackwise/core";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { ICONS } from "@/lib/icons";

const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] as const; };
const luminance = (hex: string) => { const [r, g, b] = rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
/** Dark brand colours disappear on a dark page, so they are mixed towards white until they can be seen. */
const visible = (hex: string, aim = 0.5) => { const k = Math.min(0.85, Math.max(0, (aim - luminance(hex)) * 1.7)); return `rgb(${rgb(hex).map((c) => Math.round(c + (255 - c) * k)).join(" ")})`; };

/** The brand's icon, or its first letters when it does not publish one. Always shown beside the name. With `tile` it sits on a tinted square. */
export function TechIcon({ tech, size = 24, tile }: { tech: Pick<Technology, "name" | "icon" | "color">; size?: number; tile?: boolean }) {
  const path = tech.icon ? ICONS[tech.icon] : undefined;
  const hex = /^#[0-9a-f]{6}$/i.test(tech.color) ? tech.color : "#8f8f8f", color = visible(hex, path ? 0.5 : 0.72);
  const tint = color.replace(")", " / .16)");
  const mark = path ? <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0"><path d={path} fill={color} /></svg>
    : <span aria-hidden className="shrink-0 grid place-items-center rounded-sm font-semibold" style={{ width: size, height: size, background: tile ? undefined : tint, color, fontSize: size * (tile ? 0.72 : 0.5) }}>{tech.name.replace(/^(Amazon|AWS)\s+/, "").slice(0, 2)}</span>;
  return tile ? <span aria-hidden className="shrink-0 grid place-items-center rounded-md border border-white/5" style={{ width: size * 1.8, height: size * 1.8, background: tint }}>{mark}</span> : mark;
}

export const TIER_TEXT: Record<Tier, string> = { free: "Free stack", paid: "Paid stack" };
export const tierStyle = (t: Tier) => (t === "free" ? { text: "text-free", bg: "bg-free", wash: "bg-free-wash", border: "border-free", hex: "#34d399" } : { text: "text-paid", bg: "bg-paid", wash: "bg-paid-wash", border: "border-paid", hex: "#8aaaff" });

export function TierSwitch({ tier, onChange, note }: { tier: Tier; onChange: (t: Tier) => void; note?: (t: Tier) => string }) {
  return (
    <div role="group" aria-label="Which stack to show" className="inline-flex rounded-md border !border-[#333] bg-panel p-1 gap-1">
      {(["free", "paid"] as const).map((t) => (
        <button key={t} aria-pressed={tier === t} onClick={() => onChange(t)} className={`min-h-9 px-3.5 rounded-sm font-medium inline-flex items-center gap-2 transition-colors ${tier === t ? "bg-brand text-white" : "text-soft hover:bg-sunk hover:text-ink"}`}>
          <span aria-hidden className={`dot ${tierStyle(t).bg}`} />{TIER_TEXT[t]}{note && <span className="font-normal">{note(t)}</span>}
        </button>
      ))}
    </div>
  );
}

export function Notice({ children, tone = "warn", action }: { children: ReactNode; tone?: "warn" | "bad" | "plain"; action?: ReactNode }) {
  const c = { warn: "bg-warn-wash text-warn border !border-[#4a3b12]", bad: "bg-bad-wash text-bad border !border-[#5a2626]", plain: "bg-sunk text-ink border" }[tone];
  return (
    <div role={tone === "bad" ? "alert" : undefined} className={`rounded-md px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2 ${c}`}>
      {tone !== "plain" && <AlertTriangle size={19} aria-hidden className="shrink-0" />}
      <div className="flex-1 min-w-[14rem]">{children}</div>{action}
    </div>
  );
}
export const Busy = ({ text = "Loading" }: { text?: string }) => <p role="status" className="flex items-center gap-3 py-12 justify-center text-soft"><Loader2 className="animate-spin" size={20} aria-hidden />{text}</p>;

/** A dialog that slides in from the side. The browser handles focus and the Escape key. */
export function Drawer({ title, onClose, children, icon }: { title: string; onClose: () => void; children: ReactNode; icon?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="fixed m-0 ml-auto h-dvh max-h-none w-full max-w-xl bg-panel text-ink shadow-2xl border-l backdrop:bg-black/65 open:flex flex-col">
      <div className="flex items-center gap-3 border-b px-5 py-4">
        {icon}<h2 className="flex-1 text-xl">{title}</h2>
        <button className="btn btn-small btn-quiet" onClick={onClose} aria-label="Close"><X size={20} aria-hidden /></button>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
    </dialog>
  );
}
export const Page = ({ title, intro, actions, children }: { title: string; intro?: ReactNode; actions?: ReactNode; children: ReactNode }) => (
  <div className="mx-auto max-w-7xl px-4 sm:px-8 pt-8">
    <div className="flex flex-wrap items-end gap-4 justify-between mb-8">
      <div><h1 className="text-3xl sm:text-4xl">{title}</h1>{intro && <p className="mt-3 text-soft max-w-[62ch]">{intro}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
    {children}
  </div>
);
