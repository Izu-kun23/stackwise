"use client";
import { TIERS, type Technology, type Tier } from "@stackwise/core";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { ICONS } from "@/lib/icons";

const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] as const; };
const contrast = (c: readonly number[]) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }) as [number, number, number]; return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05); };
/** Pale brand colours disappear on a white page, so they are darkened until they can be seen. */
const visible = (hex: string, least: number) => { let c: readonly number[] = rgb(hex); while (contrast(c) < least) c = c.map((v) => v * 0.94); return `rgb(${c.map(Math.round).join(" ")})`; };

/** The brand's icon, or its first letters when it does not publish one. Always shown beside the name. With `tile` it sits on a tinted square. */
export function TechIcon({ tech, size = 24, tile }: { tech: Pick<Technology, "name" | "icon" | "color">; size?: number; tile?: boolean }) {
  const path = tech.icon ? ICONS[tech.icon] : undefined;
  const hex = /^#[0-9a-f]{6}$/i.test(tech.color) ? tech.color : "#8f8f8f", color = visible(hex, path ? 2.4 : 6.4);
  const tint = color.replace(")", " / .1)");
  const mark = path ? <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0"><path d={path} fill={color} /></svg>
    : <span aria-hidden className="shrink-0 grid place-items-center rounded-sm font-semibold" style={{ width: size, height: size, background: tile ? undefined : tint, color, fontSize: size * (tile ? 0.72 : 0.5) }}>{tech.name.replace(/^(Amazon|AWS)\s+/, "").slice(0, 2)}</span>;
  return tile ? <span aria-hidden className="shrink-0 grid place-items-center rounded-md border border-ink/5" style={{ width: size * 1.8, height: size * 1.8, background: tint }}>{mark}</span> : mark;
}

export const TIER_TEXT: Record<Tier, string> = { free: "Free stack", affordable: "Affordable stack", paid: "Paid stack" };
/** What each level is for, in the order they are recommended. */
export const TIER_ABOUT: Record<Tier, string> = { free: "Free plans and free software. Start here.", affordable: "Pays only for the parts that keep your product online and hold its data.", paid: "Paid plans wherever they exist, for higher limits, support and less upkeep." };
const STYLES = { free: { text: "text-free", bg: "bg-free", wash: "bg-free-wash", border: "border-free", hex: "#0b7a4b" }, affordable: { text: "text-affordable", bg: "bg-affordable", wash: "bg-affordable-wash", border: "border-affordable", hex: "#c2410c" }, paid: { text: "text-paid", bg: "bg-paid", wash: "bg-paid-wash", border: "border-paid", hex: "#2450d6" } } satisfies Record<Tier, object>;
export const tierStyle = (t: Tier) => STYLES[t];

export function TierSwitch({ tier, onChange, note }: { tier: Tier; onChange: (t: Tier) => void; note?: (t: Tier) => string }) {
  return (
    <div role="group" aria-label="Which stack to show" className="inline-flex flex-wrap max-w-full rounded-[1.5rem] border !border-transparent bg-sunk p-1 gap-1">
      {TIERS.map((t) => (
        <button key={t} aria-pressed={tier === t} onClick={() => onChange(t)} className={`min-h-9 px-3.5 rounded-full font-medium inline-flex items-center gap-2 transition-colors ${tier === t ? "bg-panel text-ink shadow-sm" : "text-soft hover:text-ink"}`}>
          <span aria-hidden className={`dot ${tierStyle(t).bg}`} />{TIER_TEXT[t]}{note && <span className="font-normal">{note(t)}</span>}
        </button>
      ))}
    </div>
  );
}

export function Notice({ children, tone = "warn", action }: { children: ReactNode; tone?: "warn" | "bad" | "plain"; action?: ReactNode }) {
  const c = { warn: "bg-warn-wash text-warn border !border-[#efd48e]", bad: "bg-bad-wash text-bad border !border-[#f0b9b3]", plain: "bg-sunk text-ink border" }[tone];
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
      className="fixed m-0 ml-auto h-dvh max-h-none w-full max-w-xl bg-panel text-ink shadow-2xl border-l backdrop:bg-ink/45 open:flex flex-col">
      <div className="flex items-center gap-3 border-b px-5 py-4">
        {icon}<h2 className="flex-1 text-xl">{title}</h2>
        <button className="btn btn-small btn-quiet" onClick={onClose} aria-label="Close"><X size={20} aria-hidden /></button>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
    </dialog>
  );
}
export const Page = ({ title, intro, actions, children }: { title: string; intro?: ReactNode; actions?: ReactNode; children: ReactNode }) => (
  <div className="mx-auto w-full max-w-7xl px-4 sm:px-8 pt-8">
    <div className="flex flex-wrap items-end gap-4 justify-between mb-8">
      <div><h1 className="text-3xl sm:text-4xl">{title}</h1>{intro && <p className="mt-3 text-soft max-w-[62ch]">{intro}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
    {children}
  </div>
);
