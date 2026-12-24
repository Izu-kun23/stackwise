import { byTier, SLOTS, SLOT_ORDER, TIERS, type Blueprint, type ComparisonRow, type Requirements, type SetupCost, type SlotComparison, type ScenarioCost, type StackResult, type Technology, type Tier } from "../schema";
import { isStrict, SCENARIO_FOR_SCALE } from "../pricing/costs";

const usd = (n: number) => (n === 0 ? "$0" : n < 10 ? `$${n.toFixed(2).replace(/\.00$/, "")}` : `$${Math.round(n).toLocaleString("en-GB")}`);
const avg = (ts: Technology[], k: keyof Technology["ratings"]) => ts.reduce((s, t) => s + t.ratings[k], 0) / (ts.length || 1);
const words = { learning: ["Easy to learn", "Moderate to learn", "Hard to learn"], maintenance: ["Little upkeep", "Some upkeep", "Regular upkeep"], lockIn: ["Easy to leave", "Some effort to leave", "Hard to leave"], up: ["Modest", "Good", "Very good"] };
const low = (v: number, w: string[]) => w[v < 1.9 ? 0 : v < 2.8 ? 1 : 2]!;
const high = (v: number) => words.up[v < 3.6 ? 0 : v < 4.3 ? 1 : 2]!;
const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const NAMES: Record<Tier, string> = { free: "free", affordable: "affordable", paid: "paid" };

export function compareStacks(r: Requirements, stacks: Record<Tier, StackResult>, technologies: Record<string, Technology>): Blueprint["comparison"] {
  const tech = (id: string) => technologies[id]!;
  const core = byTier((t) => stacks[t].picks.filter((p) => ["web", "mobile", "desktop", "backend", "database", "auth", "storage", "hosting", "server"].includes(p.slot)).map((p) => tech(p.techId)));
  const at = (t: Tier, k: ScenarioCost["key"]) => stacks[t].costs.find((c) => c.key === k)!;
  const line = (t: Tier, id: string, k: ScenarioCost["key"]) => at(t, k).lines.find((l) => l.techId === id);
  const now = SCENARIO_FOR_SCALE[r.scale];

  /** Marks the levels that share the best figure. When the words are all the same, nobody wins. */
  const row = (key: string, label: string, n: (t: Tier) => number, text: (t: Tier) => string, better: "low" | "high", note: string, margin = 0.25): ComparisonRow => {
    const values = byTier(text), top = Math[better === "low" ? "min" : "max"](...TIERS.map(n));
    // Levels this close are equal, so they are described the same way.
    if (margin < 0.5 && Math.max(...TIERS.map(n)) - Math.min(...TIERS.map(n)) < margin) for (const t of TIERS) values[t] = text("free");
    const best = new Set(TIERS.map((t) => values[t])).size === 1 ? [] : TIERS.filter((t) => Math.abs(n(t) - top) < Math.max(margin, margin >= 1 ? top * 0.05 : 0) || values[t] === values[TIERS.find((x) => n(x) === top)!]);
    return { key, label, values, best: best.length === TIERS.length ? [] : best, note };
  };
  const mean = (k: keyof Technology["ratings"]) => (t: Tier) => avg(core[t], k);
  const setup = (t: Tier) => stacks[t].setup.reduce((n, x: SetupCost) => n + x.amount, 0);
  const onFree = (t: Tier) => at(t, now).lines.filter((l) => l.total === 0 && tech(l.techId).pricingClass === "free-tier" && tech(l.techId).category !== "vcs").map((l) => tech(l.techId).name);
  const usage = (t: Tier) => at(t, "growing").lines.filter((l) => l.usage > 0 && tech(l.techId).category !== "vcs").map((l) => tech(l.techId).name);
  const sum = (t: Tier) => mean("scalability")(t) + mean("maturity")(t);

  const rows: ComparisonRow[] = [
    row("monthly", "Monthly cost at 1,000 users", (t) => at(t, "small").total, (t) => usd(at(t, "small").total), "low", "The affordable level pays only for the parts that keep the product online. The paid level uses paid plans wherever they exist.", 1),
    row("mid", "Monthly cost at 20,000 users", (t) => at(t, "growing").total, (t) => usd(at(t, "growing").total), "low", "At this size many free plans are too small, so the free level has a bill too.", 1),
    row("growth", "Monthly cost at 200,000 users", (t) => at(t, "large").total, (t) => usd(at(t, "large").total), "low", "What each choice grows into. No level is free here.", 10),
    row("setup", "Initial setup cost", setup, (t) => usd(setup(t)), "low", "Domain and app store fees. Your own time is estimated separately.", 1),
    row("limits", "Free plans with limits to watch", (t) => onFree(t).length, (t) => onFree(t).join(", ") || "None", "low", "When a free plan runs out, the service stops or asks for payment.", 0.5),
    row("usage", "Charged by use at 20,000 users", (t) => usage(t).length, (t) => usage(t).join(", ") || "None", "low", "These bills move with traffic, so set a spending limit where the provider offers one.", 0.5),
    row("performance", "Performance", mean("performance"), (t) => high(mean("performance")(t)), "high", "Free instances may sleep or share a processor, which shows up as slow first requests."),
    row("dx", "Developer experience", mean("dx"), (t) => high(mean("dx")(t)), "high", new Set(TIERS.map((t) => low(mean("learning")(t), words.learning))).size === 1 ? `${low(mean("learning")("free"), words.learning)} at every level.` : TIERS.map((t) => `${low(mean("learning")(t), words.learning)} at the ${NAMES[t]} level`).join(". ") + "."),
    row("lockin", "Vendor lock-in", mean("lockIn"), (t) => low(mean("lockIn")(t), words.lockIn), "low", "How much would have to be rewritten to move to another provider."),
    row("maintenance", "Maintenance", mean("maintenance"), (t) => low(mean("maintenance")(t), words.maintenance), "low", "Updates, backups and watching for problems."),
    row("longterm", "Long-term suitability", sum, (t) => high(sum(t) / 2), "high", "Room to grow and how established each part is.", 0.4),
  ];

  const pick = (t: Tier, slot: string) => stacks[t].picks.find((p) => p.slot === slot);
  /** What moving up one level gets you in one part. */
  const step = (from: Tier, to: Tier, slot: SlotComparison["slot"]): string => {
    const a = pick(from, slot), b = pick(to, slot);
    if (!a && !b) return "Not needed.";
    if (!b) return `The ${NAMES[to]} stack covers this another way.`;
    const x = tech(b.techId), l = line(to, x.id, now);
    if (!a) return `${x.name} is needed because this stack is built from separate parts.`;
    if (a.techId === b.techId) {
      const was = line(from, x.id, now);
      if (l && was && l.plan !== was.plan && l.total > was.total) return b.bundledWith ? `Covered by the ${l.plan} plan of ${x.name}.` : `The ${l.plan} plan, at ${usd(l.total)} a month, with higher limits.`;
      return "No change.";
    }
    if (b.bundledWith) return `It is part of ${x.name}, so there is one account and one bill fewer.`;
    const bill = l && l.total > 0 && !b.bundledWith ? `${usd(l.total)} a month. ` : "";
    return `${bill}${x.advantages[0]}. ${x.advantages[1] ? `${x.advantages[1]}. ` : ""}Weak point: ${lower(x.limitations[0]!)}.`;
  };
  const slots: SlotComparison[] = SLOT_ORDER.filter((s) => TIERS.some((t) => pick(t, s))).map((slot) => ({
    slot, techs: byTier((t) => pick(t, slot)?.techId ?? null), gain: { affordable: step("free", "affordable", slot), paid: step("affordable", "paid", slot) },
  }));

  const cost = byTier((t) => at(t, now).total), users = at("free", now).mau.toLocaleString("en-GB");
  const rich = r.budget === "flexible", some = r.budget === "moderate", big = r.scale === "large", growing = r.scale === "growing";
  const until = stacks.free.freeUntil ?? 0;
  const why: [Tier, string, string] =
    r.budget === "zero" ? ["free", "Start with the free stack", "You said there is nothing to spend"]
    : isStrict(r) ? (rich || some || big ? ["paid", "Go with the paid stack", "Regulated records need the access controls, history and support that come with paid plans"] : ["affordable", "Go with the affordable stack", "Regulated records need backups and a server that is always on"])
    : rich ? ["paid", "Go with the paid stack", "Your budget allows room to grow and less upkeep from the start"]
    : big ? (some ? ["paid", "Go with the paid stack", "At this size, higher limits and support are worth paying for"] : ["affordable", "Go with the affordable stack", "This many users is more than free plans are made for"])
    : growing && (some || cost.free > 0) ? ["affordable", "Go with the affordable stack", "Your size is past what free plans are made for"]
    : ["free", "Start with the free stack", "It does everything this project needs"];
  const [tier, title, because] = why;
  const text = tier === "free"
    ? `${because}, and it costs ${cost.free === 0 ? "nothing" : `about ${usd(cost.free)} a month`} at ${users} users. ${cost.affordable > cost.free ? `Move to the affordable stack, at about ${usd(cost.affordable)} a month, ${until && cost.free === 0 ? "when people depend on it or a free limit is close" : "when people depend on it every day"}.` : "There is no need to pay for more at this size."}`
    : `${because}. It costs about ${usd(cost[tier])} a month at ${users} users. ${tier === "paid" ? `The affordable stack is about ${usd(cost.affordable)}` : `The free stack ${cost.free === 0 ? "costs nothing" : `is about ${usd(cost.free)}`}`}, if you want to start lower.`;
  return { rows, slots, verdict: { tier, title, text } };
}
