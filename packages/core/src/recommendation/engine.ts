import { costOf, SCENARIO_FOR_SCALE, SCENARIOS, usageFor } from "../pricing/costs";
import { REGIONS, SKILLS, SLOTS, SLOT_ORDER, type Alternative, type Catalog, type CompatCheck, type Component, type Need, type Overrides, type Pick, type Requirements, type ScorePart, type Slot, type Technology, type Tier } from "../schema";
import { checkPair } from "./compatibility";
import { deriveNeeds, needsForTier, requiredComponents } from "./needs";

/** How much each question counts, out of 100. Popularity is deliberately not one of them. */
export const WEIGHTS: Record<Tier, Record<ScorePart, number>> = {
  free: { fit: 40, cost: 22, simplicity: 14, skills: 12, ecosystem: 7, scale: 5 },
  paid: { fit: 40, cost: 6, simplicity: 14, skills: 11, ecosystem: 11, scale: 18 },
};

/** Order of decisions. Each choice narrows the ones after it. */
const DECIDE: Slot[] = ["mobile", "web", "desktop", "backend", "database", "auth", "storage", "realtime", "jobs", "search", "cms", "hosting", "server", "payments", "push", "email", "sms", "maps", "ai", "video", "monitoring", "analytics", "vcs"];

/**
 * Only technologies with an established record are suggested without being asked for. The rest stay in the catalogue as options.
 * The rating is kept in the knowledge base, so an administrator can change it.
 */
export const isTrusted = (t: { ratings: Technology["ratings"] }) => t.ratings.maturity >= 4;

/** How many points of suitability the paid stack may give up to offer a different tool from the free one. */
const DIFFER_WITHIN = 25;
/** Moving the code host gains nothing for the product, so both stacks may share it. */
const MAY_SHARE: Slot[] = ["vcs"];
const CODE_SLOTS: Slot[] = ["web", "mobile", "desktop", "backend"];

interface Context { r: Requirements; tier: Tier; needs: Need[]; catalog: Catalog; chosen: Map<Slot, Technology>; mau: number }
interface Scored { tech: Technology; score: number; breakdown: Record<ScorePart, number>; monthly: number; blocked: string | null; met: Need[]; missed: Need[] }

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const serves = (t: Technology, slot: Slot) => t.slots.includes(slot);

function blockedReason(tech: Technology, slot: Slot, ctx: Context): string | null {
  if (slot === "payments" && tech.regions && !tech.regions.includes(ctx.r.region)) return "Not available to businesses in your main market";
  if (slot === "sms" && tech.regions && !tech.regions.includes(ctx.r.region)) return "Does not cover your main market";
  if (slot === "video" && tech.id === "mux" && ctx.r.features.includes("video-calls") && !ctx.r.features.includes("video")) return "Streams video but does not carry two-way calls";
  if (slot === "video" && tech.id === "livekit" && !ctx.r.features.includes("video-calls")) return "Made for live calls rather than recorded video";
  if (slot === "payments" && tech.id === "paddle" && !["saas", "ai"].includes(ctx.r.projectType)) return "Only sells software and digital products";
  for (const [other, t] of ctx.chosen) {
    if (other === slot) continue;
    const c = checkPair({ slot, tech }, { slot: other, tech: t });
    if (c?.level === "blocked") return c.note;
  }
  return null;
}

function scoreTech(tech: Technology, slot: Slot, rivals: Technology[], ctx: Context): Scored {
  const { r, tier, needs } = ctx;
  // A website and a phone app only share code when both are built with React.
  const partner = ctx.chosen.get(slot === "web" ? "mobile" : "web");
  const apart = !!partner && (slot === "web" ? partner.id !== "react-native" : slot === "mobile" && !["react", "nextjs"].includes(partner.id));
  const relevant = needs.filter((n) => !(apart && n.tag === "shared-code") && rivals.some((t) => t.strong[n.tag] || t.weak[n.tag]));
  const met = relevant.filter((n) => tech.strong[n.tag]).sort((a, b) => b.weight - a.weight);
  const missed = relevant.filter((n) => tech.weak[n.tag]).sort((a, b) => b.weight - a.weight);
  const total = relevant.reduce((s, n) => s + n.weight, 0) || 1;
  const sum = (l: Need[]) => l.reduce((s, n) => s + n.weight, 0);
  const x = tech.ratings;

  // A framework also needs somewhere to run and somewhere to keep data, so compare it with a backend platform on the full price.
  const usage = usageFor(ctx.mau, r);
  let monthly = costOf(tech, usage, tier, r.region).total;
  if (slot === "backend" && tech.category !== "baas" && tech.runtime !== "web-host") {
    const hosts = ctx.catalog.filter((h) => serves(h, "server") && tech.runtime && h.hosts.includes(tech.runtime));
    monthly += Math.min(...hosts.map((h) => costOf(h, usage, tier, r.region).total), 1e4);
  }
  if (slot === "database" && tech.runtime === "server-db") monthly += tier === "paid" ? 6 : 0;

  const neverPay = r.budget === "zero" ? 4 : r.budget === "limited" ? 14 : r.budget === "moderate" ? 35 : 90;
  const ease = (5 - x.learning) / 4, calm = (5 - x.maintenance) / 4;
  const beginner = r.experience === "beginner", expert = r.experience === "experienced";
  const languageMatters = tech.languages.length > 0 && ["web", "mobile", "desktop", "backend", "auth", "jobs"].includes(slot);
  const chosenLanguage = ctx.chosen.get("mobile")?.languages.concat(ctx.chosen.get("web")?.languages ?? []) ?? ctx.chosen.get("web")?.languages ?? [];
  const skills = !languageMatters ? 0.6 : r.skills.length ? (tech.languages.some((l) => r.skills.includes(l)) ? 1 : 0) : tech.languages.some((l) => chosenLanguage.includes(l)) ? 0.8 : 0.45;
  const bigness = { prototype: 0.2, small: 0.4, growing: 0.7, large: 1 }[r.scale];

  // A pairing that works but needs care loses points. A pairing made for each other gains a few.
  let friction = 0;
  for (const [other, t] of ctx.chosen) {
    const c = checkPair({ slot, tech }, { slot: other, tech: t });
    if (c?.level === "caution") friction -= 0.25;
    else if (c?.level === "works") friction -= 0.05;
    else if (c?.level === "native") friction += 0.08;
    // Using a part that the backend platform already includes avoids a second account, bill and set of permissions.
    if (other === "backend" && t.id === tech.id) friction += 0.3;
  }

  const parts: Record<ScorePart, number> = {
    fit: clamp(0.35 + (0.65 * sum(met)) / total - (0.6 * sum(missed)) / total + friction),
    cost: tier === "free" ? 1 / (1 + monthly / neverPay) : 1 / (1 + monthly / (neverPay * 6)),
    simplicity: clamp(beginner ? ease * 0.65 + calm * 0.35 : expert ? ease * 0.35 + calm * 0.65 : ease * 0.5 + calm * 0.5),
    skills,
    ecosystem: (x.maturity + x.docs) / 10,
    scale: ((x.scalability * bigness + x.performance * (1 - bigness)) / 5) * 0.7 + (tier === "paid" ? ((5 - x.lockIn) / 4) * 0.3 : (x.dx / 5) * 0.3),
  };
  // When someone tells us what they already know, that is worth more than a small difference in fit.
  const w = r.skills.length && ["backend", "web", "mobile"].includes(slot) ? { ...WEIGHTS[tier], fit: WEIGHTS[tier].fit - 10, skills: WEIGHTS[tier].skills + 10 } : WEIGHTS[tier];
  const breakdown = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(v * w[k as ScorePart] * 10) / 10])) as Record<ScorePart, number>;
  const score = Math.round(Object.values(breakdown).reduce((s, v) => s + v, 0));
  return { tech, score, breakdown, monthly, blocked: blockedReason(tech, slot, ctx), met, missed };
}

function rank(slot: Slot, ctx: Context): Scored[] {
  const pool = ctx.catalog.filter((t) => serves(t, slot));
  return pool.map((t) => scoreTech(t, slot, pool, ctx)).sort((a, b) => Number(!!a.blocked) - Number(!!b.blocked) || b.score - a.score || a.tech.ratings.lockIn - b.tech.ratings.lockIn || a.tech.name.localeCompare(b.tech.name));
}

/** Free and paid must both be sensible, so some options are left out of the automatic choice. Users can still pick them. */
function eligible(s: Scored, slot: Slot, ctx: Context): boolean {
  const { r, tier } = ctx, t = s.tech;
  if (s.blocked) return false;
  if (tier === "free" && !t.cost.plans.some((p) => !p.paid)) return false;
  // Vercel's free plan forbids commercial use.
  if (tier === "free" && t.id === "vercel" && !(["portfolio", "blog", "crud"].includes(r.projectType) && !r.features.includes("payments"))) return false;
  if (tier === "free" && t.pricingClass === "trial" && slot !== "sms") return false;
  if (tier === "free" && t.id === "hetzner" && r.budget === "zero") return false;
  if (slot === "server" && t.id === "hetzner" && r.hosting === "managed") return false;
  if (slot === "backend" && t.id === "nextjs-api" && !ctx.chosen.has("web")) return false;
  if (slot === "backend" && t.id === "nextjs-api" && ctx.chosen.has("mobile")) return false;
  // Enterprise tooling is never suggested for a small product.
  if (tier === "paid" && r.scale !== "large" && ["datadog", "spring"].includes(t.id) && !r.compliance.some((c) => c === "finance" || c === "health")) return false;
  // A self-run database only makes sense beside a server you run.
  if (t.runtime === "server-db" && (tier === "paid" || r.hosting === "managed")) return false;
  if (slot === "auth" && t.id === "keycloak" && r.experience !== "experienced") return false;
  // Convex files and jobs live inside Convex functions, so they are no use beside another backend.
  if (t.id === "convex" && slot !== "backend" && ctx.chosen.get("backend")?.id !== "convex") return false;
  return true;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const join = (l: string[]) => (l.length <= 1 ? (l[0] ?? "") : l.slice(0, -1).join(", ") + " and " + l.at(-1));

function explain(s: Scored, slot: Slot, ctx: Context, chosenByUser: boolean, bundled: boolean): Pick["explanation"] {
  const { r } = ctx, t = s.tech;
  // The full case is made once, where the platform first appears.
  if (bundled && !chosenByUser) return `${t.name} is recommended because it is already in this stack and covers ${SLOTS[slot].toLowerCase()} too. There is no extra account or bill.`;
  const [first, second] = s.met;
  const opening = chosenByUser ? `You chose ${t.name}.` : "";
  const why = first
    ? `${t.name} ${chosenByUser ? "fits" : "is recommended"} because ${first.because}, and it ${t.strong[first.tag]}.`
    : `${t.name} ${chosenByUser ? "covers" : "is recommended because it covers"} ${SLOTS[slot].toLowerCase()} without adding more than this project needs.`;
  const also = second ? ` It also ${t.strong[second.tag]}, which matters because ${second.because}.` : "";
  const skill = t.languages.find((l) => r.skills.includes(l));
  const know = skill && ["web", "mobile", "backend"].includes(slot) ? ` You already know ${SKILLS[skill]}.` : "";
  const same = bundled ? ` It is part of ${t.name}, so there is no extra account or bill.` : "";
  return [opening, why + also + know + same].filter(Boolean).join(" ");
}

/** Says plainly when a part was chosen to give the reader a second option. */
function contrast(s?: { from: Technology; gap: number }): string {
  if (!s) return "";
  return `The free stack uses ${s.from.name}, so this is a different established option to compare it with.${s.gap > 12 ? ` ${s.from.name} is the closer match for this project, so choose this one for its own strengths.` : ""}`;
}

export interface Selection { picks: Pick[]; compatibility: CompatCheck[]; techs: Technology[] }

export function selectStack(r: Requirements, catalog: Catalog, tier: Tier, overrides: Overrides = {}, other?: Selection): Selection {
  const needs = needsForTier(deriveNeeds(r), tier);
  const byId = new Map(catalog.map((t) => [t.id, t]));
  const mau = SCENARIOS.find((s) => s.key === SCENARIO_FOR_SCALE[r.scale])!.mau;
  const ctx: Context = { r, tier, needs, catalog, chosen: new Map(), mau };
  const required = new Map<Slot, Component>(requiredComponents(r).map((c) => [c.slot, c]));

  // User choices go in first so that every automatic choice adapts to them.
  const used = new Map(other?.picks.map((p) => [p.slot, p.techId]));
  const same = new Map<Slot, string>();
  const swapped = new Map<Slot, { from: Technology; gap: number }>();
  const userChosen = new Set<Slot>();
  for (const [slot, id] of Object.entries(overrides) as [Slot, string | null | undefined][]) {
    if (id === null) { required.delete(slot); continue; }
    const tech = id ? byId.get(id) : undefined;
    if (!tech || !serves(tech, slot)) continue;
    if (!required.has(slot)) required.set(slot, { slot, because: "You added this component", optional: true });
    ctx.chosen.set(slot, tech);
    userChosen.add(slot);
  }
  // Choosing one part of a platform does not drag in the rest, but choosing a platform as the backend does.
  const removed = (slot: Slot) => overrides[slot] === null;

  const decide = (slot: Slot) => {
    if (ctx.chosen.has(slot)) return;
    const allowed = rank(slot, ctx).filter((s) => eligible(s, slot, ctx)), proven = allowed.filter((s) => isTrusted(s.tech));
    const ranked = proven.length ? proven : allowed;
    const platform = ctx.chosen.get("backend");
    const own = platform?.category === "baas" ? ranked.find((s) => s.tech.id === platform.id) : undefined;
    const best = own && ["database", "auth", "storage", "realtime", "search", "jobs"].includes(slot) ? (ranked[0]!.score - own.score > 12 && slot !== "database" ? ranked[0] : own) : ranked[0];
    if (!best) { required.delete(slot); return; }
    ctx.chosen.set(slot, best.tech);
    if (used.get(slot) !== best.tech.id) return;
    // Two stacks that repeat each other give nobody a choice, so take the next good option if there is one.
    const knows = (t: Technology) => t.languages.some((l) => r.skills.includes(l));
    const rivals = ranked.filter((s) => s.tech.id !== best.tech.id);
    // Being different is not worth a second backend platform beside the first, or a language nobody on the team knows.
    const inUse = new Set([...ctx.chosen.values()].map((t) => t.id));
    const fair = rivals.filter((s) => !(CODE_SLOTS.includes(slot) && knows(best.tech) && !knows(s.tech)) && !(s.tech.category === "baas" && slot !== "backend" && slot !== "database" && !inUse.has(s.tech.id)));
    const standing = (s: Scored) => s.score + (s.tech.ratings.maturity - 4) * 5;
    const next = [...fair].sort((a, b) => standing(b) - standing(a)).find((s) => best.score - s.score <= DIFFER_WITHIN && s.monthly <= best.monthly * 3 + 60);
    if (MAY_SHARE.includes(slot)) same.set(slot, "Changing it would cost effort and improve nothing for your users");
    else if (next) { ctx.chosen.set(slot, next.tech); swapped.set(slot, { from: best.tech, gap: best.score - next.score }); }
    else if (!rivals.length) same.set(slot, `It is the only established option that suits this project${r.region !== "global" && slot === "payments" ? ` in ${REGIONS[r.region]}` : ""}`);
    else if (!fair.length) same.set(slot, "It is the best match for the language you already know");
    else same.set(slot, "The other established options suit this project much less, or cost far more at your size");
  };

  for (const slot of DECIDE) {
    if (slot === "server") {
      const be = ctx.chosen.get("backend");
      const needsServer = be && be.category !== "baas" && be.runtime !== "web-host";
      if (needsServer && !removed("server")) required.set("server", { slot, because: `${be.name} needs a server to run on`, optional: false });
      else if (!userChosen.has("server")) required.delete("server");
    }
    if (required.has(slot)) decide(slot);
  }

  const backend = ctx.chosen.get("backend");
  const picks: Pick[] = [];
  for (const slot of SLOT_ORDER) {
    const tech = ctx.chosen.get(slot), comp = required.get(slot);
    if (!tech || !comp) continue;
    const others = new Map(ctx.chosen);
    others.delete(slot);
    // When judging another backend, ignore the parts that would move with it.
    if (slot === "backend") for (const [s, t] of others) if (!userChosen.has(s) && (t.id === tech.id || ["database", "auth", "server", "jobs", "realtime", "search", "storage"].includes(s))) others.delete(s);
    if (slot === "web" || slot === "hosting") for (const s of ["web", "hosting", "backend", "cms"] as Slot[]) if (!userChosen.has(s)) others.delete(s);
    // Another database is a fair option even when the backend brings its own, because the backend can change with it.
    const tied = slot === "database" && ctx.chosen.get("backend")?.category === "baas" && !userChosen.has("backend") ? ctx.chosen.get("backend")! : null;
    if (tied) for (const s of ["backend", "storage", "realtime"] as Slot[]) if (!userChosen.has(s)) others.delete(s);
    if (slot === "database") for (const s of ["search", "jobs", "auth"] as Slot[]) if (!userChosen.has(s)) others.delete(s);
    if (slot === "mobile" && !userChosen.has("push")) others.delete("push");
    const local: Context = { ...ctx, chosen: others };
    const ranked = rank(slot, local);
    // The score of the choice itself is taken in its real surroundings.
    const self = scoreTech(tech, slot, catalog.filter((t) => serves(t, slot)), { ...ctx, chosen: new Map([...ctx.chosen].filter(([s]) => s !== slot)) });
    const bundled = !!backend && backend.category === "baas" && backend.id === tech.id && slot !== "backend";
    const alternatives: Alternative[] = ranked.filter((s) => s.tech.id !== tech.id).map((s) => ({ techId: s.tech.id, score: s.score, monthly: s.monthly, betterWhen: s.tech.betterWhen, blocked: s.blocked, trusted: isTrusted(s.tech), alsoChanges: tied && !s.blocked ? `The backend changes too, because ${tied.name} works only with its own database` : null }))
      .sort((a, b) => Number(!!a.blocked) - Number(!!b.blocked) || Number(b.trusted) - Number(a.trusted));
    picks.push({
      slot, techId: tech.id, bundledWith: bundled ? backend.id : null, chosenByUser: userChosen.has(slot), because: comp.because,
      score: self.score, breakdown: self.breakdown, explanation: [explain(self, slot, ctx, userChosen.has(slot), bundled), contrast(swapped.get(slot))].filter(Boolean).join(" "),
      reasons: self.met.slice(0, 4).map((n) => `${cap(n.because)}: it ${tech.strong[n.tag]}.`),
      tradeoffs: self.missed.length ? self.missed.slice(0, 2).map((n) => `${cap(n.because)}, but it ${tech.weak[n.tag]}.`) : tech.limitations.slice(0, 1).map((l) => `${l}.`),
      sameBecause: used.get(slot) === tech.id && !userChosen.has(slot) ? (same.get(slot) ?? `It comes with ${backend?.name ?? tech.name}`) : null,
      alternatives,
    });
  }

  const placed = picks.map((p) => ({ slot: p.slot, tech: byId.get(p.techId)! }));
  const seen = new Set<string>();
  const compatibility: CompatCheck[] = [];
  const order = { blocked: 0, caution: 1, works: 2, good: 3, native: 4 };
  for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
    const c = checkPair(placed[i]!, placed[j]!);
    const key = c && [c.a, c.b].sort().join("|") + c.note;
    if (c && !seen.has(key!)) { seen.add(key!); compatibility.push(c); }
  }
  compatibility.sort((a, b) => order[a.level] - order[b.level]);
  return { picks, compatibility, techs: placed.map((p) => p.tech) };
}

export const describeNeeds = (needs: Need[]) => join(needs.slice(0, 3).map((n) => n.because));
