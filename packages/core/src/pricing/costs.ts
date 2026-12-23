import type { CostLine, Metric, Plan, Requirements, ScenarioCost, ScenarioKey, SetupCost, Slot, Technology, Tier, Usage } from "../schema";
import { METRICS } from "../schema";

export const SCENARIOS: { key: ScenarioKey; label: string; mau: number; seats: number }[] = [
  { key: "development", label: "Development and testing", mau: 50, seats: 1 },
  { key: "small", label: "Small application", mau: 1_000, seats: 1 },
  { key: "growing", label: "Growing application", mau: 20_000, seats: 3 },
  { key: "large", label: "Larger application", mau: 200_000, seats: 6 },
];
export const SCENARIO_FOR_SCALE = { prototype: "development", small: "small", growing: "growing", large: "large" } as const;

const round = (n: number, p = 100) => Math.round(n * p) / p;

/** Turns a number of monthly users into quantities providers charge for. These are planning assumptions, shown to the user. */
export function usageFor(mau: number, r: Pick<Requirements, "features" | "platforms">, seats = seatsFor(mau)): Usage {
  const has = (...f: Requirements["features"]) => f.some((x) => r.features.includes(x));
  const media = has("catalog", "posts", "uploads");
  return {
    mau, seats,
    serverUnits: mau <= 200 ? 0.25 : mau <= 3000 ? 0.5 : Math.max(1, round(mau / 25_000)),
    dbGb: round(0.05 + mau * 0.0004),
    dbReads: round(mau * 0.0006, 1e4),
    dbWrites: round(mau * 0.00006, 1e4),
    storageGb: media ? round(0.1 + mau * 0.004) : round(0.01 + mau * 0.0001),
    bandwidthGb: round(0.2 + mau * (media ? 0.015 : 0.004)),
    requests: round(mau * 0.0004, 1e4),
    emails: Math.round(mau * 3),
    sms: Math.round(mau * 1.5),
    mapLoads: Math.round(mau * 6),
    aiInput: round(mau * 0.02, 1e4),
    aiOutput: round(mau * 0.004, 1e4),
    errors: Math.round(mau * 0.2),
    events: Math.round(mau * 40),
    searches: Math.round(mau * 8),
    jobs: Math.round(mau * 8),
    connections: Math.ceil(mau * 0.02),
    videoMinutes: Math.round(mau * 20),
  };
}
export const seatsFor = (mau: number) => (mau < 5_000 ? 1 : mau < 75_000 ? 3 : 6);

function priceOf(plan: Plan, usage: Usage): { base: number; extra: number; over: Metric[] } | null {
  let extra = 0;
  const over: Metric[] = [];
  for (const m of new Set([...Object.keys(plan.includes), ...Object.keys(plan.overage)]) as Set<Metric>) {
    const beyond = usage[m] - (plan.includes[m] ?? 0);
    if (beyond <= 0) continue;
    const rate = plan.overage[m];
    if (!rate) return null;
    extra += (beyond / rate.per) * rate.price;
    over.push(m);
  }
  return { base: plan.base, extra, over };
}

/** Picks the cheapest plan that covers the usage. In the paid stack, a paid plan is used whenever the provider sells one. */
export function costOf(tech: Technology, usage: Usage, tier: Tier, region: Requirements["region"]): CostLine {
  const open = tech.cost.plans.filter((p) => !p.regions || p.regions.includes(region));
  const preferred = tier === "paid" && open.some((p) => p.paid) ? open.filter((p) => p.paid) : open;
  const priced = (plans: Plan[]) => plans.map((plan) => ({ plan, price: priceOf(plan, usage) })).filter((x) => x.price).sort((a, b) => a.price!.base + a.price!.extra - (b.price!.base + b.price!.extra));
  const best = priced(preferred)[0] ?? priced(open)[0];
  if (!best) {
    const top = preferred.reduce((x, p) => (p.base >= x.base ? p : x), preferred[0]!);
    const hit = (Object.keys(top.includes) as Metric[]).filter((m) => usage[m] > top.includes[m]!);
    return { techId: tech.id, plan: `Beyond ${top.name}`, kind: tech.cost.kind, base: top.base, usage: 0, total: top.base, drivers: hit.map((m) => `Over the ${METRICS[m]} limit`), capped: true, note: "This usage is beyond the published plans. Ask the provider for a price." };
  }
  const free = open.filter((p) => !p.paid && p.base === 0);
  const drivers = best.price!.over.map((m) => `Charged for ${METRICS[m]}`);
  if (best.plan.paid && tier === "free" && free.length) {
    const limit = free.at(-1)!;
    for (const m of Object.keys(limit.includes) as Metric[]) if (usage[m] > limit.includes[m]!) drivers.unshift(`Past the free limit on ${METRICS[m].replace(/^(GB|million) (of )?/, "")}`);
  }
  const base = round(best.price!.base), extra = round(best.price!.extra);
  return { techId: tech.id, plan: best.plan.name, kind: tech.cost.kind, base, usage: extra, total: round(base + extra), drivers: [...new Set(drivers)], capped: false, note: best.plan.note ?? tech.cost.note };
}

/** Prices each product once, however many roles it plays. */
export function costStack(techs: Technology[], mau: number, tier: Tier, r: Requirements, seats?: number): { total: number; lines: CostLine[] } {
  const usage = usageFor(mau, r, seats);
  const lines = [...new Map(techs.map((t) => [t.id, t])).values()].map((t) => costOf(t, usage, tier, r.region)).sort((a, b) => b.total - a.total);
  return { total: round(lines.reduce((s, l) => s + l.total, 0)), lines };
}

export const costScenarios = (techs: Technology[], tier: Tier, r: Requirements): ScenarioCost[] =>
  SCENARIOS.map((s) => ({ key: s.key, label: s.label, mau: s.mau, ...costStack(techs, s.mau, tier, r, s.seats) }));

export function setupCosts(r: Requirements, slots: Slot[]): SetupCost[] {
  const out: SetupCost[] = [];
  if (slots.includes("hosting") || slots.includes("server")) out.push({ label: "Domain name", amount: 12, recurrence: "yearly", reason: "Typical price for a .com address" });
  if (r.platforms.includes("android")) out.push({ label: "Google Play developer account", amount: 25, recurrence: "once", reason: "Needed to publish on Google Play" });
  if (r.platforms.includes("ios")) out.push({ label: "Apple Developer Program", amount: 99, recurrence: "yearly", reason: "Needed to publish on the App Store and test on phones" });
  return out;
}
