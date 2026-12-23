import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "./db";

export const CURRENCIES = ["USD", "GBP", "EUR", "NGN", "GHS", "KES", "ZAR", "INR"] as const;
type Rates = Record<(typeof CURRENCIES)[number], number>;
export interface RateInfo { base: "USD"; date: string; rates: Rates }

/** Used when the rates service cannot be reached. */
const FALLBACK: RateInfo = { base: "USD", date: "2026-12-23", rates: { USD: 1, GBP: 0.7834, EUR: 0.9361, NGN: 1396.46, GHS: 12.0046, KES: 130.27, ZAR: 17.865, INR: 92.86 } };
const URL = "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json";
const zFeed = z.object({ date: z.string(), usd: z.record(z.string(), z.number()) });

let memory: { at: number; info: RateInfo } | null = null;
let pending: Promise<RateInfo> | null = null;

async function load(): Promise<RateInfo> {
  const [row] = await db.select().from(schema.cache).where(eq(schema.cache.key, "rates"));
  const stored = row?.value as RateInfo | undefined;
  if (row && Date.now() - row.updatedAt.getTime() < 86_400_000) return stored!;
  try {
    const res = await fetch(URL, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(String(res.status));
    const feed = zFeed.parse(await res.json());
    const rates = Object.fromEntries(CURRENCIES.map((c) => { const v = c === "USD" ? 1 : feed.usd[c.toLowerCase()]; if (!v || v <= 0) throw new Error(`no rate for ${c}`); return [c, v]; })) as Rates;
    const info: RateInfo = { base: "USD", date: feed.date, rates };
    await db.insert(schema.cache).values({ key: "rates", value: info }).onConflictDoUpdate({ target: schema.cache.key, set: { value: info, updatedAt: new Date() } });
    return info;
  } catch (e) {
    console.warn("Exchange rates could not be refreshed:", (e as Error).message);
    return stored ?? FALLBACK;
  }
}

export async function rates(): Promise<RateInfo> {
  if (memory && Date.now() - memory.at < 3_600_000) return memory.info;
  pending ??= load().then((info) => { memory = { at: Date.now(), info }; return info; }).finally(() => { pending = null; });
  return pending;
}
