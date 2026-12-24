import { costOf, costStack, freeUntil, isStrict, SCENARIO_FOR_SCALE, SCENARIOS, usageFor, usageIn, type Part } from "../pricing/costs";
import { REGIONS, SKILLS, SLOTS, SLOT_ORDER, type Alternative, type Catalog, type CompatCheck, type Component, type Need, type Overrides, type Pick, type Requirements, type ScorePart, type Slot, type Technology, type Tier } from "../schema";
import { checkPair } from "./compatibility";
import { deriveNeeds, isLocal, needsForTier, requiredComponents } from "./needs";

/** How much each question counts, out of 100. Popularity is deliberately not one of them. */
export const WEIGHTS: Record<Tier, Record<ScorePart, number>> = {
  free: { fit: 40, cost: 22, simplicity: 14, skills: 12, ecosystem: 7, scale: 5 },
  affordable: { fit: 40, cost: 16, simplicity: 14, skills: 12, ecosystem: 9, scale: 9 },
  paid: { fit: 40, cost: 6, simplicity: 14, skills: 11, ecosystem: 11, scale: 18 },
};

/** Order of decisions. Each choice narrows the ones after it. */
const DECIDE: Slot[] = ["mobile", "web", "desktop", "backend", "database", "auth", "storage", "realtime", "jobs", "search", "cms", "hosting", "server", "payments", "push", "email", "sms", "maps", "ai", "video", "monitoring", "analytics", "vcs"];

/**
 * Only technologies with an established record are suggested without being asked for. The rest stay in the catalogue as options.
 * The rating is kept in the knowledge base, so an administrator can change it.
 */
export const isTrusted = (t: { ratings: Technology["ratings"] }) => t.ratings.maturity >= 4;

/** How far behind the best match a different tool may be before the paid level stays with the best match. */
const DIFFER_WITHIN = 12;
/** How far behind a free choice may be before the affordable level drops it. Changing tools for less is not worth the work. */
const KEEP_WITHIN = 8;
/** What one part may cost each month above the cheapest good option and still count as affordable. */
const AFFORDABLE = 12;
/** A need this strong is a requirement. A tool that is weak at one is never suggested. */
const MUST = 4;
/** These make life easier. The product still works without them. */
const WISHES = ["low-ops", "quick-start", "simple-server"];
/** The least a tool may match the project's needs, from 0 to 1, and still be suggested. */
const LEAST_FIT = 0.25;
/** Moving the code host gains nothing for the product, so every level may share it. */
const MAY_SHARE: Slot[] = ["vcs"];
const CODE_SLOTS: Slot[] = ["web", "mobile", "desktop", "backend"];
/** Changing one of these later means rebuilding, so the affordable level keeps the free choice when it is close. */
const FOUNDATION: Slot[] = [...CODE_SLOTS, "database"];

interface Context { r: Requirements; tier: Tier; needs: Need[]; must: Set<string>; catalog: Catalog; chosen: Map<Slot, Technology>; mau: number }
interface Scored { tech: Technology; score: number; breakdown: Record<ScorePart, number>; fit: number; monthly: number; blocked: string | null; met: Need[]; missed: Need[] }

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const serves = (t: Technology, slot: Slot) => t.slots.includes(slot);

function blockedReason(tech: Technology, slot: Slot, ctx: Context): string | null {
  if (slot === "payments" && tech.regions && !tech.regions.includes(ctx.r.region)) return "Not available to businesses in your main market";
  if (slot === "sms" && tech.regions && !tech.regions.includes(ctx.r.region)) return "Does not cover your main market";
  if (slot === "video" && tech.id === "mux" && ctx.r.features.includes("video-calls") && !ctx.r.features.includes("video")) return "Streams video but does not carry two-way calls";
  if (slot === "video" && ["livekit", "daily"].includes(tech.id) && !ctx.r.features.includes("video-calls")) return "Made for live calls rather than recorded video";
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
  const now: Part[] = [...ctx.chosen].filter(([s]) => s !== slot).map(([s, t]) => ({ slot: s, tech: t }));
  // A platform chosen as the backend brings its own database and accounts, so they are part of its price.
  const then: Part[] = [...now, { slot, tech }, ...(slot === "backend" && tech.category === "baas" ? (["database", "auth"] as Slot[]).filter((s) => serves(tech, s) && !ctx.chosen.has(s)).map((s) => ({ slot: s, tech })) : [])];
  const already = now.some((p) => p.tech.id === tech.id) ? costOf(tech, usageIn(now, tech, usage), tier, r).total : 0;
  let monthly = Math.max(0, costOf(tech, usageIn(then, tech, usage), tier, r).total - already);
  if (slot === "backend" && tech.category !== "baas" && tech.runtime !== "web-host") {
    const hosts = ctx.catalog.filter((h) => serves(h, "server") && tech.runtime && h.hosts.includes(tech.runtime));
    monthly += Math.min(...hosts.map((h) => costOf(h, usage, tier, r).total), 1e4);
    if (r.hosting !== "selfhost" && !ctx.chosen.has("database")) monthly += Math.min(...ctx.catalog.filter((d) => serves(d, "database") && d.category !== "baas" && !d.runtime && isTrusted(d)).map((d) => costOf(d, usage, tier, r).total), 1e4);
  }

  const neverPay = r.budget === "zero" ? (tier === "free" ? 4 : 10) : r.budget === "limited" ? 14 : r.budget === "moderate" ? 35 : 90;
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

  // A whole platform bought only for its database is more than a separate backend needs.
  if (slot === "database" && tech.category === "baas" && ctx.chosen.has("backend") && ctx.chosen.get("backend")!.id !== tech.id) friction -= 0.15;

  const parts: Record<ScorePart, number> = {
    fit: clamp(0.35 + (0.65 * sum(met)) / total - (0.6 * sum(missed)) / total + friction),
    cost: 1 / (1 + monthly / (neverPay * { free: 1, affordable: 1.5, paid: 6 }[tier])),
    simplicity: clamp(beginner ? ease * 0.65 + calm * 0.35 : expert ? ease * 0.35 + calm * 0.65 : ease * 0.5 + calm * 0.5),
    skills,
    ecosystem: (x.maturity + x.docs) / 10,
    scale: ((x.scalability * bigness + x.performance * (1 - bigness)) / 5) * 0.7 + (tier === "paid" ? ((5 - x.lockIn) / 4) * 0.3 : (x.dx / 5) * 0.3),
  };
  // When someone tells us what they already know, that is worth more than a small difference in fit.
  const w = r.skills.length && ["backend", "web", "mobile"].includes(slot) ? { ...WEIGHTS[tier], fit: WEIGHTS[tier].fit - 10, skills: WEIGHTS[tier].skills + 10 } : WEIGHTS[tier];
  const breakdown = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(v * w[k as ScorePart] * 10) / 10])) as Record<ScorePart, number>;
  const score = Math.round(Object.values(breakdown).reduce((s, v) => s + v, 0));
  return { tech, score, breakdown, fit: parts.fit, monthly: Math.round(monthly * 100) / 100, blocked: blockedReason(tech, slot, ctx), met, missed };
}

function rank(slot: Slot, ctx: Context): Scored[] {
  const pool = ctx.catalog.filter((t) => serves(t, slot));
  return pool.map((t) => scoreTech(t, slot, pool, ctx)).sort((a, b) => Number(!!a.blocked) - Number(!!b.blocked) || b.score - a.score || a.tech.ratings.lockIn - b.tech.ratings.lockIn || a.tech.name.localeCompare(b.tech.name));
}

/** Every level must be sensible, so some options are left out of the automatic choice. Users can still pick them. */
function eligible(s: Scored, slot: Slot, ctx: Context): boolean {
  const { r, tier } = ctx, t = s.tech, own = r.hosting === "selfhost";
  if (s.blocked) return false;
  // Vercel's free plan forbids commercial use.
  if (tier === "free" && t.id === "vercel" && r.projectType !== "portfolio") return false;
  // Trial credit runs out, so it does not count as free.
  if (tier !== "paid" && t.pricingClass === "trial") return false;
  // Someone who wants everything on their own server is not helped by a service that runs elsewhere.
  if (own) {
    if (t.category === "baas") return false;
    if (["server", "hosting"].includes(slot) && !t.strong["self-host"]) return false;
    if (["auth", "realtime", "search", "jobs", "cms", "storage", "vcs"].includes(slot) && !t.selfHost && ctx.catalog.some((x) => serves(x, slot) && x.selfHost && x.category !== "baas" && isTrusted(x))) return false;
    // A queue that runs on the same server makes an outside service unnecessary, when one works with this backend and database.
    const bills = (x: Technology) => x.cost.plans.some((p) => p.paid);
    if (slot === "jobs" && bills(t) && ctx.catalog.some((x) => serves(x, slot) && !bills(x) && x.category !== "baas" && isTrusted(x) && !blockedReason(x, slot, ctx))) return false;
    if (slot === "database" && !["server-db", "local-db"].includes(t.runtime ?? "")) return false;
  } else if (t.runtime === "server-db" || t.id === "coolify" || (t.id === "hetzner" && r.hosting === "managed")) return false;
  // A file on the device suits an app that never talks to a server, and nothing else does.
  if (slot === "database" && isLocal(r) !== (t.runtime === "local-db")) return false;
  if (slot === "backend" && r.projectType === "api" && (t.category === "baas" || t.id === "nextjs-api")) return false;
  if (slot === "backend" && t.id === "nextjs-api" && (!ctx.chosen.has("web") || ctx.chosen.has("mobile"))) return false;
  // Enterprise tooling is never suggested for a small product.
  if (t.id === "datadog" && r.scale !== "large" && !isStrict(r)) return false;
  // These two are for teams that already work in the language. Nobody should learn it for one project.
  if ((t.id === "spring" && !r.skills.includes("java")) || (t.id === "aspnet" && !r.skills.includes("csharp"))) return false;
  if (tier !== "paid" && t.id === "datadog") return false;
  if (slot === "auth" && t.id === "keycloak" && r.experience !== "experienced") return false;
  // A second backend platform, used for one small job, means two accounts and two sets of permissions.
  if (t.category === "baas" && slot !== "backend" && slot !== "database" && ![...ctx.chosen.values()].some((x) => x.id === t.id)) return false;
  // Convex files and jobs live inside Convex functions, so they are no use beside another backend.
  if (t.id === "convex" && slot !== "backend" && ctx.chosen.get("backend")?.id !== "convex") return false;
  return true;
}
const sells = (t: Technology) => !!t.cost.transactionFee || t.cost.plans.some((p) => p.paid);

/** Who may be suggested for a slot, best first. Each rule is dropped only when nothing would be left. */
function shortlist(slot: Slot, ctx: Context): Scored[] {
  const keep = (l: Scored[], f: (s: Scored) => boolean) => { const k = l.filter(f); return k.length ? k : l; };
  let l = rank(slot, ctx).filter((s) => eligible(s, slot, ctx));
  l = keep(l, (s) => isTrusted(s.tech));
  // A backend in a language nobody on the team knows is not a good match, however good it is.
  if (slot === "backend" && ctx.r.skills.length) l = keep(l, (s) => s.tech.languages.some((x) => ctx.r.skills.includes(x)));
  l = keep(l, (s) => !s.missed.some((n) => ctx.must.has(n.tag)));
  l = keep(l, (s) => s.fit >= LEAST_FIT);
  // A tool that is weak at as much as it is strong at is not a match, even when it is cheap.
  const total = (l: Need[]) => l.reduce((n, x) => n + x.weight, 0);
  const lacks = (s: Scored) => total(s.missed.filter((n) => !WISHES.includes(n.tag)));
  l = keep(l, (s) => !lacks(s) || lacks(s) < total(ctx.needs.filter((n) => !WISHES.includes(n.tag) && s.tech.strong[n.tag])));
  const least = Math.min(...l.map((s) => s.monthly));
  if (ctx.tier === "free") l = keep(keep(l, (s) => s.monthly === 0), (s) => s.monthly <= (slot === "backend" ? least * 1.5 + 10 : least * 1.15 + 2));
  if (ctx.tier === "affordable" && !FOUNDATION.includes(slot)) l = l.filter((s) => s.monthly <= least + AFFORDABLE);
  return l;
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
const contrast = (s?: { from: Technology }) => (s ? `It suits this project about as well as ${s.from.name}, which the free stack uses, so you have a real alternative.` : "");

/** Says why a tool should not be put forward as another option for this project. */
function unsuited(s: Scored, slot: Slot, ctx: Context): string | null {
  const miss = s.missed.find((n) => ctx.must.has(n.tag) || (slot === "database" && n.tag === "relational" && n.weight >= 3));
  if (miss) return `${cap(miss.because)}, but it ${s.tech.weak[miss.tag]}`;
  // What a free plan forbids does not matter to someone looking at other options, so the paid rules apply.
  return eligible(s, slot, { ...ctx, tier: "paid" }) ? null : `It does not suit ${slot === "database" ? "the way this project stores its records" : "this kind of project"}`;
}

const people = (n: number) => n.toLocaleString("en-GB");
/** Says why a part of the free stack still has a bill. */
function whyNotFree(tech: Technology, parts: Part[], ctx: Context): string | null {
  const own = parts.filter((p) => p.tech.id === tech.id), slot = own[0]!.slot, { r, mau } = ctx;
  const line = costStack(parts, mau, "free", r).lines.find((l) => l.techId === tech.id);
  if (!line || line.total === 0) return null;
  if (isStrict(r) && ["baas", "database", "server"].includes(tech.category)) return `${r.compliance.includes("health") ? "Health" : "Financial"} records should not sit on a free plan, which has no backups or can switch off, so this is the lowest paid plan`;
  if (slot === "sms") return "Phone networks charge for every text message, so no provider is free";
  const until = freeUntil(own, "free", r);
  return `Nothing that suits this project is free at ${people(mau)} users a month. This is the best low-cost match${until ? `, and it is free up to about ${people(until)}` : ""}`;
}

export interface Selection { picks: Pick[]; compatibility: CompatCheck[]; techs: Technology[] }

export function selectStack(r: Requirements, catalog: Catalog, tier: Tier, overrides: Overrides = {}, other?: Selection): Selection {
  const base = deriveNeeds(r), needs = needsForTier(base, tier);
  const byId = new Map(catalog.map((t) => [t.id, t]));
  const mau = SCENARIOS.find((s) => s.key === SCENARIO_FOR_SCALE[r.scale])!.mau;
  const ctx: Context = { r, tier, needs, must: new Set(base.filter((n) => n.weight >= MUST).map((n) => n.tag)), catalog, chosen: new Map(), mau };
  const required = new Map<Slot, Component>(requiredComponents(r).map((c) => [c.slot, c]));

  // User choices go in first so that every automatic choice adapts to them.
  const used = new Map(other?.picks.map((p) => [p.slot, p.techId]));
  const same = new Map<Slot, string>();
  const swapped = new Map<Slot, { from: Technology }>();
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
    const ranked = shortlist(slot, ctx);
    const platform = ctx.chosen.get("backend");
    const own = platform?.category === "baas" ? ranked.find((s) => s.tech.id === platform.id) : undefined;
    let best = own && ["database", "auth", "storage", "realtime", "search", "jobs"].includes(slot) ? (ranked[0]!.score - own.score > 12 && slot !== "database" ? ranked[0] : own) : ranked[0];
    if (!best) { required.delete(slot); return; }
    const before = used.get(slot), kept = ranked.find((s) => s.tech.id === before);
    if (tier === "affordable" && kept && best.score - kept.score <= KEEP_WITHIN) best = kept;
    ctx.chosen.set(slot, best.tech);
    if (before !== best.tech.id) return;
    if (MAY_SHARE.includes(slot)) { same.set(slot, "Changing it would cost effort and improve nothing for your users"); return; }
    if (best === own) { same.set(slot, `It is part of ${best.tech.name}, so it needs no other account`); return; }
    if (tier === "affordable") {
      const usage = usageFor(mau, r), was = costOf(best.tech, usage, "free", r).plan, is = costOf(best.tech, usage, tier, r).plan;
      same.set(slot, was !== is ? `It is the best match, and paying for its ${is} plan removes the free plan's limits` : FOUNDATION.includes(slot) ? "It is the best match, and keeping it means you can move up without rebuilding" : sells(best.tech) && !best.tech.cost.transactionFee ? "Its free plan is large enough at your size, so there is nothing to pay for yet" : "It is the best match at any price");
      return;
    }
    // Offer a different tool only when it suits the project about as well. A weaker tool is never suggested just to be different.
    const knows = (t: Technology) => t.languages.some((l) => r.skills.includes(l));
    const rivals = ranked.filter((s) => s.tech.id !== best.tech.id);
    // Being different is not worth a second backend platform beside the first, or a language nobody on the team knows.
    const inUse = new Set([...ctx.chosen.values()].map((t) => t.id));
    // Tables and documents are different ways to store data, so one is not an alternative to the other.
    const fair = rivals.filter((s) => !(slot === "database" && (s.tech.id === "mongodb") !== (best!.tech.id === "mongodb")) && !(CODE_SLOTS.includes(slot) && knows(best.tech) && !knows(s.tech)) && !(s.tech.category === "baas" && slot !== "backend" && slot !== "database" && !inUse.has(s.tech.id)) && !(sells(best.tech) && !sells(s.tech)));
    const next = fair.find((s) => best.score - s.score <= (CODE_SLOTS.includes(slot) ? KEEP_WITHIN : DIFFER_WITHIN) && !s.missed.some((n) => n.weight >= 2 && !best!.missed.includes(n)) && s.monthly <= best.monthly * 3 + 60);
    if (next) { ctx.chosen.set(slot, next.tech); swapped.set(slot, { from: best.tech }); }
    else if (!rivals.length) same.set(slot, `It is the only established option that suits this project${r.region !== "global" && slot === "payments" ? ` in ${REGIONS[r.region]}` : ""}`);
    else if (!fair.length && CODE_SLOTS.includes(slot) && knows(best.tech)) same.set(slot, "It is the best match for the language you already know");
    else same.set(slot, "It suits this project clearly better than the other options");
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
  const all: Part[] = [...ctx.chosen].map(([slot, tech]) => ({ slot, tech }));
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
    const alternatives: Alternative[] = ranked.filter((s) => s.tech.id !== tech.id).map((s) => ({ techId: s.tech.id, score: s.score, monthly: s.monthly, betterWhen: s.tech.betterWhen, blocked: s.blocked, unsuited: s.blocked ? null : unsuited(s, slot, ctx), trusted: isTrusted(s.tech), alsoChanges: tied && !s.blocked ? `The backend changes too, because ${tied.name} works only with its own database` : null }))
      .sort((a, b) => Number(!!a.blocked) - Number(!!b.blocked) || Number(!!a.unsuited) - Number(!!b.unsuited) || Number(b.trusted) - Number(a.trusted));
    picks.push({
      slot, techId: tech.id, bundledWith: bundled ? backend.id : null, chosenByUser: userChosen.has(slot), because: comp.because,
      score: self.score, breakdown: self.breakdown, explanation: [explain(self, slot, ctx, userChosen.has(slot), bundled), contrast(swapped.get(slot))].filter(Boolean).join(" "),
      reasons: self.met.slice(0, 4).map((n) => `${cap(n.because)}: it ${tech.strong[n.tag]}.`),
      tradeoffs: self.missed.length ? self.missed.slice(0, 2).map((n) => `${cap(n.because)}, but it ${tech.weak[n.tag]}.`) : tech.limitations.slice(0, 1).map((l) => `${l}.`),
      notFree: tier === "free" && !bundled ? whyNotFree(tech, all, ctx) : null,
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
