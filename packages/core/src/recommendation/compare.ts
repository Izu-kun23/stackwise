import { SLOTS, SLOT_ORDER, type Blueprint, type ComparisonRow, type Requirements, type SetupCost, type SlotComparison, type ScenarioCost, type Technology, type Tier } from "../schema";
import { SCENARIO_FOR_SCALE } from "../pricing/costs";
import type { Selection } from "./engine";

const usd = (n: number) => (n === 0 ? "$0" : n < 10 ? `$${n.toFixed(2).replace(/\.00$/, "")}` : `$${Math.round(n).toLocaleString("en-GB")}`);
const avg = (ts: Technology[], k: keyof Technology["ratings"]) => ts.reduce((s, t) => s + t.ratings[k], 0) / (ts.length || 1);
const words = { learning: ["Easy to learn", "Moderate to learn", "Hard to learn"], maintenance: ["Little upkeep", "Some upkeep", "Regular upkeep"], lockIn: ["Easy to leave", "Some effort to leave", "Hard to leave"], up: ["Modest", "Good", "Very good"] };
const low = (v: number, w: string[]) => w[v < 1.9 ? 0 : v < 2.8 ? 1 : 2]!;
const high = (v: number) => words.up[v < 3.6 ? 0 : v < 4.3 ? 1 : 2]!;

type Side = { sel: Selection; costs: ScenarioCost[]; setup: SetupCost[] };

export function compareStacks(r: Requirements, free: Side, paid: Side): Blueprint["comparison"] {
  const F = free.sel.techs.filter((t) => t.category !== "vcs"), P = paid.sel.techs.filter((t) => t.category !== "vcs");
  const core = (s: Selection) => s.picks.filter((p) => ["web", "mobile", "desktop", "backend", "database", "auth", "storage", "hosting", "server"].includes(p.slot)).map((p) => s.techs.find((t) => t.id === p.techId)!);
  const fc = core(free.sel), pc = core(paid.sel);
  const at = (s: Side, k: string) => s.costs.find((c) => c.key === k)!;
  const edge = (f: number, p: number, better: "low" | "high", margin = 0.25): ComparisonRow["edge"] => (Math.abs(f - p) < margin ? "even" : (better === "low") === f < p ? "free" : "paid");
  const setup = (s: Side) => s.setup.reduce((n, x) => n + x.amount, 0);
  const limits = F.filter((t) => t.pricingClass === "free-tier");
  const usage = (s: Side) => at(s, "growing").lines.filter((l) => l.usage > 0).map((l) => s.sel.techs.find((t) => t.id === l.techId)!.name);
  const rows: ComparisonRow[] = [
    { key: "setup", label: "Initial setup cost", free: usd(setup(free)), paid: usd(setup(paid)), edge: edge(setup(free), setup(paid), "low", 1), note: "Domain and app store fees. Your own time is estimated separately." },
    { key: "monthly", label: "Monthly cost at 1,000 users", free: usd(at(free, "small").total), paid: usd(at(paid, "small").total), edge: edge(at(free, "small").total, at(paid, "small").total, "low", 1), note: "The paid stack starts on paid plans from the first day." },
    { key: "limits", label: "Free-tier limits", free: limits.length ? `${limits.length} services with a free allowance` : "No allowances to watch", paid: "Mostly paid plans with room to grow", edge: "paid", note: limits.slice(0, 2).map((t) => `${t.name}: ${t.freeTier}`).join(". ") + (limits.length ? "." : "") },
    { key: "usage", label: "Usage-based charges at 20,000 users", free: usage(free).join(", ") || "None", paid: usage(paid).join(", ") || "None", edge: edge(usage(free).length, usage(paid).length, "low", 1), note: "These bills move with traffic, so set a spending limit where the provider offers one." },
    { key: "growth", label: "Monthly cost at 200,000 users", free: usd(at(free, "large").total), paid: usd(at(paid, "large").total), edge: edge(at(free, "large").total, at(paid, "large").total, "low", 10), note: "At this size the free stack is no longer free; this is what it grows into." },
    { key: "performance", label: "Performance", free: high(avg(fc, "performance")), paid: high(avg(pc, "performance")), edge: edge(avg(fc, "performance"), avg(pc, "performance"), "high"), note: "Free instances may sleep or share a processor, which shows up as slow first requests." },
    { key: "dx", label: "Developer experience", free: high(avg(fc, "dx")), paid: high(avg(pc, "dx")), edge: edge(avg(fc, "dx"), avg(pc, "dx"), "high"), note: `${low(avg(fc, "learning"), words.learning)} on the free side; ${low(avg(pc, "learning"), words.learning).toLowerCase()} on the paid side.` },
    { key: "lockin", label: "Vendor lock-in", free: low(avg(fc, "lockIn"), words.lockIn), paid: low(avg(pc, "lockIn"), words.lockIn), edge: edge(avg(fc, "lockIn"), avg(pc, "lockIn"), "low"), note: "How much would have to be rewritten to move to another provider." },
    { key: "maintenance", label: "Maintenance", free: low(avg(fc, "maintenance"), words.maintenance), paid: low(avg(pc, "maintenance"), words.maintenance), edge: edge(avg(fc, "maintenance"), avg(pc, "maintenance"), "low"), note: "Updates, backups and watching for problems." },
    { key: "longterm", label: "Long-term suitability", free: high((avg(fc, "scalability") + avg(fc, "maturity")) / 2), paid: high((avg(pc, "scalability") + avg(pc, "maturity")) / 2), edge: edge(avg(fc, "scalability") + avg(fc, "maturity"), avg(pc, "scalability") + avg(pc, "maturity"), "high", 0.4), note: "Room to grow and how established each part is." },
  ];

  const slots: SlotComparison[] = SLOT_ORDER.flatMap((slot) => {
    const f = free.sel.picks.find((p) => p.slot === slot), p = paid.sel.picks.find((x) => x.slot === slot);
    if (!f && !p) return [];
    const ft = f && free.sel.techs.find((t) => t.id === f.techId)!, pt = p && paid.sel.techs.find((t) => t.id === p.techId)!;
    if (ft && pt && ft.id === pt.id) {
      const plan = at(paid, "small").lines.find((l) => l.techId === pt.id)!;
      const upgraded = plan.plan !== at(free, "small").lines.find((l) => l.techId === ft.id)!.plan;
      return [{ slot, free: ft.id, paid: pt.id, gain: upgraded ? `Same tool on its ${plan.plan} plan, with higher limits and support.${p.sameBecause ? ` ${p.sameBecause}.` : ""}` : p.sameBecause ? `Same tool in both. ${p.sameBecause}.` : "Same tool in both. Paying would not improve this part.", sacrifice: upgraded ? `Free allowance: ${ft.freeTier}.` : "Nothing." }];
    }
    if (!ft || !pt) {
      const only = (ft ?? pt)!;
      return [{ slot, free: ft?.id ?? null, paid: pt?.id ?? null, gain: pt ? `${pt.name} is only needed here because the paid stack is built from separate parts.` : `${only.name} is only needed in the free stack.`, sacrifice: ft ? "The paid stack covers this another way." : `The free stack covers ${SLOTS[slot].toLowerCase()} inside another product.` }];
    }
    const line = at(paid, "small").lines.find((l) => l.techId === pt.id);
    const noBill = !!line && line.base + line.usage === 0 && !pt.cost.transactionFee && p.bundledWith === null;
    return [{ slot, free: ft.id, paid: pt.id, gain: `${noBill ? "Another choice, not a paid upgrade: it has no bill of its own at a small size. " : ""}${pt.advantages[0]}. ${pt.advantages[1] ?? ""}`.trim() + ".", sacrifice: `With ${ft.name}: ${lower(ft.limitations[0]!)}. ${ft.limitations[1] ?? ""}`.trim() + "." }];
  });

  const key = SCENARIO_FOR_SCALE[r.scale], fNow = at(free, key).total, pNow = at(paid, key).total;
  const strict = r.compliance.includes("finance") || r.compliance.includes("health");
  const tier: Tier = strict || r.budget === "flexible" || (r.budget === "moderate" && r.scale !== "prototype" && r.scale !== "small") || (r.scale === "large" && r.budget !== "zero" && fNow > pNow * 0.7) ? "paid" : "free";
  const gap = pNow - fNow;
  const text = tier === "free"
    ? `Start with the free stack. At your expected size it costs about ${usd(fNow)} a month${gap > 1 ? `, against ${usd(pNow)} for the paid one` : ""}. Move a part to the paid option when you reach its limit, not before.`
    : `The paid stack makes more sense here, at about ${usd(pNow)} a month against ${usd(fNow)}. ${strict ? "Regulated data needs the access controls, records and support that come with paid plans." : "Your size and budget make the higher limits and lower upkeep worth paying for."}`;
  // A side only wins on words when the words differ.
  for (const x of rows) if (x.free === x.paid) x.edge = "even";
  return { rows, slots, verdict: { tier, text } };
}
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
