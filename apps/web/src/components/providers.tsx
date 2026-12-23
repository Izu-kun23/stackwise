"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { call, type Meta } from "@/lib/api";
import { CURRENCIES, money, type Currency, type Rates } from "@/lib/format";

interface Shared {
  currency: Currency; setCurrency: (c: Currency) => void; rateDate: string | null;
  fmt: (usd: number, exact?: boolean) => string;
  meta: Meta | null;
  say: (text: string, bad?: boolean) => void;
}
const Ctx = createContext<Shared | null>(null);
export const useShared = () => { const c = useContext(Ctx); if (!c) throw new Error("Providers is missing"); return c; };

export function Providers({ children }: { children: ReactNode }) {
  const [currency, set] = useState<Currency>("USD");
  const [rates, setRates] = useState<{ rates: Rates; date: string } | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [notes, setNotes] = useState<{ id: number; text: string; bad: boolean }[]>([]);
  const next = useRef(0);

  useEffect(() => {
    call<{ rates: Rates; date: string }>("GET", "/rates").then((r) => {
      setRates(r);
      const kept = localStorage.getItem("stackwise.currency");
      if (kept && kept in CURRENCIES) set(kept as Currency);
    }).catch(() => {});
    call<Meta>("GET", "/meta").then(setMeta).catch(() => {});
  }, []);

  const say = useCallback((text: string, bad = false) => {
    const id = next.current++;
    setNotes((n) => [...n.slice(-2), { id, text, bad }]);
    setTimeout(() => setNotes((n) => n.filter((x) => x.id !== id)), bad ? 9000 : 4500);
  }, []);
  const value = useMemo<Shared>(() => ({
    currency, rateDate: rates?.date ?? null, meta, say,
    setCurrency: (c) => { set(c); try { localStorage.setItem("stackwise.currency", c); } catch { /* storage may be off */ } },
    fmt: (usd, exact) => money(usd, currency, rates?.rates[currency] ?? 1, exact),
  }), [currency, rates, meta, say]);

  return (
    <Ctx value={value}>
      {children}
      <div className="no-print fixed z-50 bottom-4 inset-x-4 sm:left-auto sm:w-96 space-y-2" aria-live="polite">
        {notes.map((n) => (
          <div key={n.id} role={n.bad ? "alert" : "status"} className={`flex items-start gap-3 rounded-md px-4 py-3 border shadow-xl ${n.bad ? "bg-bad-wash text-bad !border-[#5a2626]" : "bg-raised text-ink !border-edge"}`}>
            <p className="flex-1">{n.text}</p>
            <button aria-label="Close this message" onClick={() => setNotes((l) => l.filter((x) => x.id !== n.id))} className="p-1 -m-1"><X size={18} aria-hidden /></button>
          </div>
        ))}
      </div>
    </Ctx>
  );
}

export function CurrencyPicker() {
  const { currency, setCurrency, rateDate } = useShared();
  return (
    <label className="inline-flex items-center gap-2 text-[.95rem]" title={rateDate ? `Exchange rates from ${rateDate}. Providers charge in US dollars.` : undefined}>
      <span className="sr-only">Show prices in</span>
      <select className="field !w-auto !min-h-9 !py-1 !border-line" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} disabled={!rateDate}>
        {Object.entries(CURRENCIES).map(([k, v]) => <option key={k} value={k}>{k}, {v}</option>)}
      </select>
    </label>
  );
}
