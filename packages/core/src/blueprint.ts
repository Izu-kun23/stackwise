import { buildDiagram } from "./architecture/diagram";
import { assessComplexity } from "./analysis/complexity";
import { buildRoadmap } from "./documents/roadmap";
import { costScenarios, setupCosts } from "./pricing/costs";
import { compareStacks } from "./recommendation/compare";
import { selectStack } from "./recommendation/engine";
import { deriveNeeds } from "./recommendation/needs";
import { BUDGETS, EXPERIENCE, HOSTING_PREFS, PLATFORMS, REGIONS, SCALES, type Analysis, type Blueprint, type Catalog, type Overrides, type StackResult, type Technology, type Tier } from "./schema";

export const ENGINE_VERSION = "1.1.0";

/** Runs every stage after analysis. Pure: the same inputs always give the same blueprint. */
export function buildBlueprint(analysis: Analysis, catalog: Catalog, overrides: Record<Tier, Overrides> = { free: {}, paid: {} }, now = new Date()): Blueprint {
  const r = analysis.requirements;
  const technologies: Record<string, Technology> = {};
  const byId = Object.fromEntries(catalog.map((t) => [t.id, t]));

  // The paid stack is set against the free stack as first suggested, so editing one never changes the other.
  const suggested = selectStack(r, catalog, "free");
  const run = (tier: Tier) => {
    const sel = selectStack(r, catalog, tier, overrides[tier], tier === "paid" ? suggested : undefined);
    const costs = costScenarios(sel.techs, tier, r);
    const setup = setupCosts(r, sel.picks.map((p) => p.slot));
    for (const p of sel.picks) { technologies[p.techId] = byId[p.techId]!; for (const a of p.alternatives) technologies[a.techId] = byId[a.techId]!; }
    const stack: StackResult = {
      tier, picks: sel.picks, compatibility: sel.compatibility, costs, setup,
      transactionFees: sel.techs.filter((t) => t.cost.transactionFee).map((t) => ({ techId: t.id, fee: t.cost.transactionFee! })),
      diagram: buildDiagram(sel.picks.map((p) => ({ slot: p.slot, tech: byId[p.techId]! })), r),
      roadmap: buildRoadmap(r, sel.picks, byId),
    };
    return { sel, costs, setup, stack };
  };
  const free = run("free"), paid = run("paid");

  const guesses: [string, string, string][] = [
    ["platforms", "Platforms", r.platforms.map((p) => PLATFORMS[p]).join(", ")], ["budget", "Budget", BUDGETS[r.budget]], ["scale", "Expected size", SCALES[r.scale]], ["region", "Main market", REGIONS[r.region]], ["experience", "Experience", EXPERIENCE[r.experience]], ["hosting", "Servers", HOSTING_PREFS[r.hosting]],
  ];
  return {
    engineVersion: ENGINE_VERSION, generatedAt: now.toISOString(), requirements: r,
    assumptions: guesses.filter(([f]) => !analysis.known.includes(f)).map(([field, label, value]) => ({ field, label, value })),
    complexity: assessComplexity(r), needs: deriveNeeds(r),
    stacks: { free: free.stack, paid: paid.stack }, comparison: compareStacks(r, free, paid), technologies,
  };
}

export interface StackChange { slot: string; before: string | null; after: string | null }
export interface StackDiff { changes: StackChange[]; monthly: { key: string; label: string; before: number; after: number }[]; newWarnings: string[] }

/** What changed between two stacks. Used after a customisation, between versions, and between free and paid. */
export function diffStacks(a: StackResult, b: StackResult): StackDiff {
  const slots = new Set([...a.picks, ...b.picks].map((p) => p.slot));
  const changes: StackChange[] = [];
  for (const slot of slots) {
    const before = a.picks.find((p) => p.slot === slot)?.techId ?? null, after = b.picks.find((p) => p.slot === slot)?.techId ?? null;
    if (before !== after) changes.push({ slot, before, after });
  }
  const risky = (s: StackResult) => s.compatibility.filter((c) => c.level === "caution" || c.level === "blocked").map((c) => c.note);
  const old = new Set(risky(a));
  return { changes, monthly: b.costs.map((c, i) => ({ key: c.key, label: c.label, before: a.costs[i]!.total, after: c.total })), newWarnings: risky(b).filter((n) => !old.has(n)) };
}
