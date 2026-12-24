import { buildDiagram } from "./architecture/diagram";
import { assessComplexity } from "./analysis/complexity";
import { buildRoadmap } from "./documents/roadmap";
import { costScenarios, freeUntil, setupCosts } from "./pricing/costs";
import { compareStacks } from "./recommendation/compare";
import { selectStack } from "./recommendation/engine";
import { deriveNeeds } from "./recommendation/needs";
import { BUDGETS, byTier, EXPERIENCE, HOSTING_PREFS, PLATFORMS, REGIONS, SCALES, type Analysis, type Blueprint, type BlueprintInput, type Catalog, type Overrides, type StackResult, type Technology, type Tier } from "./schema";

export const ENGINE_VERSION = "2.0.0";

/** Runs every stage after analysis. Pure: the same inputs always give the same blueprint. */
export function buildBlueprint(analysis: Analysis, catalog: Catalog, overrides: Partial<Record<Tier, Overrides>> = {}, now = new Date()): Blueprint {
  const r = analysis.requirements;
  const technologies: Record<string, Technology> = {};
  const byId = Object.fromEntries(catalog.map((t) => [t.id, t]));

  // The other stacks are set against the free stack as first suggested, so editing one never changes the other.
  const suggested = selectStack(r, catalog, "free");
  const run = (tier: Tier): StackResult => {
    const sel = selectStack(r, catalog, tier, overrides[tier], tier === "free" ? undefined : suggested);
    const parts = sel.picks.map((p) => ({ slot: p.slot, tech: byId[p.techId]! }));
    for (const p of sel.picks) { technologies[p.techId] = byId[p.techId]!; for (const a of p.alternatives) technologies[a.techId] = byId[a.techId]!; }
    return {
      tier, freeUntil: freeUntil(parts, tier, r), picks: sel.picks, compatibility: sel.compatibility, costs: costScenarios(parts, tier, r), setup: setupCosts(r, sel.picks.map((p) => p.slot)),
      transactionFees: [...new Set(sel.techs)].filter((t) => t.cost.transactionFee).map((t) => ({ techId: t.id, fee: t.cost.transactionFee! })),
      diagram: buildDiagram(parts, r),
      roadmap: buildRoadmap(r, sel.picks, byId),
    };
  };
  const stacks = byTier(run);

  const guesses: [string, string, string][] = [
    ["platforms", "Platforms", r.platforms.map((p) => PLATFORMS[p]).join(", ")], ["budget", "Budget", BUDGETS[r.budget]], ["scale", "Expected size", SCALES[r.scale]], ["region", "Main market", REGIONS[r.region]], ["experience", "Experience", EXPERIENCE[r.experience]], ["hosting", "Servers", HOSTING_PREFS[r.hosting]],
  ];
  return {
    engineVersion: ENGINE_VERSION, generatedAt: now.toISOString(), requirements: r,
    assumptions: guesses.filter(([f]) => !analysis.known.includes(f)).map(([field, label, value]) => ({ field, label, value })),
    complexity: assessComplexity(r), needs: deriveNeeds(r),
    stacks, comparison: compareStacks(r, stacks, technologies), technologies,
  };
}

/** Plans saved before there were three levels keep the stacks they had, and gain the affordable one. */
export function withAllLevels(saved: Blueprint, input: BlueprintInput, catalog: Catalog): Blueprint {
  if (saved.stacks.affordable) return saved;
  const fresh = buildBlueprint(input.analysis, catalog, input.overrides, new Date(saved.generatedAt));
  const technologies = { ...fresh.technologies, ...saved.technologies }, stacks = { ...fresh.stacks, free: saved.stacks.free, paid: saved.stacks.paid };
  return { ...saved, technologies, stacks, comparison: compareStacks(saved.requirements, stacks, technologies) };
}

export interface StackChange { slot: string; before: string | null; after: string | null }
export interface StackDiff { changes: StackChange[]; monthly: { key: string; label: string; before: number; after: number }[]; newWarnings: string[] }

/** What changed between two stacks. Used after a customisation, between versions, and between levels. */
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
