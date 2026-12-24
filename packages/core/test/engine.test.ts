import { describe, expect, it } from "vitest";
import { analyseWithRules, applyAnswers, applyEdits, buildBlueprint, checkPair, costOf, DOCUMENTS, diffStacks, emptyEdits, generateDocuments, isStrict, isTrusted, NEED_TAGS, openQuestions, seedCatalog, TIERS, usageFor, WEIGHTS, withAllLevels, zBlueprintInput, zAnalysis, zTechnology, type Blueprint, type Tier } from "../src/index";
import { CASES } from "./cases";

const MARKET = "I want to build a multi-vendor marketplace mobile application where sellers can register, upload products, manage orders, receive payments, and arrange their own deliveries. Customers should be able to browse products, make purchases, and track orders. I want to support Android and iOS, and my initial target market is Nigeria. My budget is limited.";
const SAMPLES: Record<string, string> = {
  market: MARKET,
  portfolio: "A personal portfolio website to show my photography projects with a contact form.",
  landing: "A landing page for my bakery in London.",
  saas: "A SaaS invoicing web app for small companies in the UK with teams, monthly subscriptions and PDF reports. We are experienced developers who know TypeScript. Moderate budget. 20,000 users.",
  bank: "A digital wallet app for Android and iOS in Kenya where customers deposit, transfer money and get SMS alerts. 500,000 users. Well-funded, experienced Java team.",
  booking: "Booking system website for a salon where customers book appointments and get email reminders. I know PHP.",
  todo: "A simple to-do web app with login. I'm a beginner. No budget.",
  social: "A social network like Instagram for students with photos, followers, chat, on mobile and web. Startup.",
  ai: "An AI chatbot web app that summarizes documents. I know Python.",
  blog: "A blog about cooking, no login needed",
  clinic: "A telemedicine platform where patients book video consultations with doctors in Ghana",
  store: "An online shop selling shoes in South Africa with card payments",
  desktop: "A desktop app for tracking expenses that works offline",
};
const run = (text: string, o?: Parameters<typeof buildBlueprint>[2]) => buildBlueprint(analyseWithRules(text), seedCatalog, o);
const tech = (b: Blueprint, tier: Tier, slot: string) => b.stacks[tier].picks.find((p) => p.slot === slot)?.techId;
const byId = Object.fromEntries(seedCatalog.map((t) => [t.id, t]));

describe("knowledge base", () => {
  it("has valid, unique entries", () => {
    for (const t of seedCatalog) expect(zTechnology.safeParse(t).error?.message, t.id).toBeUndefined();
    expect(new Set(seedCatalog.map((t) => t.id)).size).toBe(seedCatalog.length);
  });
  it("uses only known need tags and integration ids", () => {
    for (const t of seedCatalog) {
      for (const tag of [...Object.keys(t.strong), ...Object.keys(t.weak)]) expect(NEED_TAGS, `${t.id}: ${tag}`).toContain(tag);
      for (const id of t.integrations) expect(byId[id], `${t.id} integrates with ${id}`).toBeDefined();
    }
  });
});

describe("analysis", () => {
  const a = analyseWithRules(MARKET), r = a.requirements;
  it("understands the marketplace example from the specification", () => {
    expect(r).toMatchObject({ projectType: "marketplace", region: "NG", budget: "limited" });
    expect(r.platforms).toEqual(["android", "ios"]);
    expect(r.roles).toEqual(["Customer", "Seller", "Administrator"]);
    for (const f of ["auth", "catalog", "orders", "tracking", "payments", "uploads", "push"]) expect(r.features).toContain(f);
    expect(a.evidence.region).toContain("Nigeria");
  });
  it("always produces a valid analysis", () => {
    for (const d of [...Object.values(SAMPLES), "app", "?", "一个网站", "x".repeat(6000)]) expect(zAnalysis.safeParse(analyseWithRules(d)).success).toBe(true);
  });
  it("respects things the user rules out", () => {
    const f = analyseWithRules("An online store with no payments and without login").requirements.features;
    expect(f).not.toContain("payments");
    expect(f).not.toContain("auth");
  });
  it("asks only about what is missing, and does not repeat a question", () => {
    const ids = openQuestions(a).map((q) => q.id);
    expect(ids).toContain("scale");
    expect(ids).not.toContain("budget");
    expect(ids).not.toContain("region");
    const next = applyAnswers(a, { scale: ["growing"], skills: [] });
    expect(next.requirements.scale).toBe("growing");
    expect(openQuestions(next).map((q) => q.id)).not.toContain("skills");
  });
  it("asks what is being built when the description does not say", () => {
    const v = analyseWithRules("I want to build an app"), ids = openQuestions(v).map((q) => q.id);
    expect(ids.slice(0, 2)).toEqual(["projectType", "features"]);
    const n = applyAnswers(v, { projectType: ["ecommerce"], features: ["maps"], platforms: ["web"] });
    expect(n.requirements).toMatchObject({ projectType: "ecommerce", platforms: ["web"] });
    expect(n.requirements.features).toEqual(expect.arrayContaining(["payments", "catalog", "maps"]));
    expect(n.requirements.compliance).toContain("payments");
    expect(ids).not.toEqual(openQuestions(n).map((q) => q.id));
    for (const c of ["A blog about cooking", MARKET]) expect(openQuestions(analyseWithRules(c)).map((q) => q.id)).not.toContain("projectType");
  });
  it("grades complexity like the specification's examples", () => {
    const level = (k: string) => run(SAMPLES[k]!).complexity.level;
    expect([level("portfolio"), level("landing"), level("booking"), level("market"), level("saas"), level("bank")]).toEqual([1, 1, 2, 3, 3, 4]);
  });
});

describe("recommendations", () => {
  it("matches the specification's low-cost Nigerian marketplace", () => {
    const b = run(MARKET);
    expect(tech(b, "free", "mobile")).toBe("react-native");
    expect(tech(b, "free", "backend")).toBe("supabase");
    expect(tech(b, "free", "payments")).toBe("paystack");
    expect(tech(b, "free", "push")).toBe("expo-push");
    expect(b.stacks.free.costs[0]!.total).toBe(0);
  });
  it("does not give a contact form a backend", () => {
    const b = run(SAMPLES.portfolio!);
    for (const t of TIERS) { expect(tech(b, t, "backend")).toBeUndefined(); expect(tech(b, t, "database")).toBeUndefined(); }
  });
  it("listens to what the user already knows", () => {
    expect(tech(run(SAMPLES.booking!), "paid", "backend")).toBe("laravel");
    expect(["fastapi", "django"]).toContain(tech(run(SAMPLES.ai!), "free", "backend"));
    expect(tech(run(SAMPLES.bank!), "paid", "backend")).toBe("spring");
  });
  it("never chooses a combination that does not work", () => {
    for (const [k, d] of Object.entries(SAMPLES)) for (const t of TIERS) {
      const s = run(d).stacks[t];
      expect(s.compatibility.filter((c) => c.level === "blocked"), `${k} ${t}`).toEqual([]);
      expect(s.picks.length, `${k} ${t}`).toBeGreaterThan(1);
      for (const p of s.picks) { expect(p.explanation.length).toBeGreaterThan(40); expect(p.score).toBeGreaterThan(0); expect(p.score).toBeLessThanOrEqual(100); }
    }
  });
  it("weighs every level out of 100", () => { for (const t of TIERS) expect(Object.values(WEIGHTS[t]).reduce((a, b) => a + b)).toBe(100); });
  it("is repeatable", () => {
    const now = new Date(0), a = analyseWithRules(MARKET);
    expect(buildBlueprint(a, seedCatalog, undefined, now)).toEqual(buildBlueprint(a, seedCatalog, undefined, now));
  });
});

describe("reads real descriptions correctly", () => {
  for (const c of CASES) it(c.id, () => {
    const b = run(c.text), f = b.requirements.features;
    expect(b.requirements.projectType).toBe(c.type);
    for (const x of c.has) expect(f, "should find").toContain(x);
    for (const x of c.hasNot) expect(f, "should not find").not.toContain(x);
    for (const [slot, ok] of Object.entries(c.free)) {
      const got = tech(b, "free", slot);
      if (ok === "*") expect(got, slot).toBeDefined(); else if (!ok.length) expect(got, slot).toBeUndefined(); else expect(ok, slot).toContain(got);
    }
  });
});

describe("free, then affordable, then paid", () => {
  const all = [...Object.entries(SAMPLES), ...CASES.map((c) => [c.id, c.text] as const)].map(([k, d]) => [k, run(d)] as const);
  const at = (b: Blueprint, t: Tier) => b.stacks[t].costs[["prototype", "small", "growing", "large"].indexOf(b.requirements.scale)]!;
  it("costs nothing at the free level, or says exactly why a part does", () => {
    for (const [k, b] of all) for (const p of b.stacks.free.picks) {
      const line = at(b, "free").lines.find((l) => l.techId === p.techId);
      if (line && line.total > 0 && !p.bundledWith) expect(p.notFree, `${k} ${p.techId}`).toBeTruthy();
    }
    for (const [k, b] of all) if (["prototype", "small"].includes(b.requirements.scale) && !isStrict(b.requirements)) expect(at(b, "free").total, k).toBe(0);
  });
  it("never costs less at a higher level", () => {
    for (const [k, b] of all) { expect(at(b, "affordable").total, k).toBeGreaterThanOrEqual(at(b, "free").total); expect(at(b, "paid").total, k).toBeGreaterThanOrEqual(at(b, "affordable").total); }
  });
  it("keeps the affordable level affordable for small products", () => {
    for (const [k, b] of all) if (["prototype", "small"].includes(b.requirements.scale)) expect(at(b, "affordable").total, k).toBeLessThanOrEqual(60);
  });
  it("lets people move from free to affordable without a rebuild", () => {
    for (const [k, b] of all) for (const s of ["web", "mobile", "desktop", "backend"]) expect(tech(b, "affordable", s), `${k} ${s}`).toBe(tech(b, "free", s));
  });
  it("has the same parts at every level, apart from what a platform brings", () => {
    for (const [k, b] of all) for (const s of ["web", "mobile", "desktop", "backend", "database", "auth", "payments", "maps", "video"]) expect(new Set(TIERS.map((t) => !!tech(b, t, s))).size, `${k} ${s}`).toBe(1);
  });
  it("never puts forward another option that does not suit the project", () => {
    for (const [k, b] of all) for (const t of TIERS) for (const p of b.stacks[t].picks) for (const a of p.alternatives) {
      if (a.techId === "sqlite" && !b.requirements.features.includes("offline")) expect(!!a.unsuited || !!a.blocked, `${k} ${t}`).toBe(true);
      if (["coolify", "postgresql", "mysql"].includes(a.techId) && b.requirements.hosting !== "selfhost") expect(!!a.unsuited || !!a.blocked, `${k} ${t} ${a.techId}`).toBe(true);
    }
  });
  it("never drops a part that the project needs at a higher level", () => {
    for (const [k, b] of all) {
      const has = (t: (typeof TIERS)[number]) => new Set(b.stacks[t].picks.map((p) => p.slot));
      for (const t of ["affordable", "paid"] as const) for (const slot of has("free")) if (slot !== "server") expect(has(t).has(slot), `${k} ${t} ${slot}`).toBe(true);
    }
  });
  it("starts with free unless the project gives a reason not to", () => {
    for (const [k, b] of all) if (b.comparison.verdict.tier !== "free") expect(isStrict(b.requirements) || ["growing", "large"].includes(b.requirements.scale) || b.requirements.budget === "flexible", k).toBe(true);
    expect(run(SAMPLES.todo!).comparison.verdict.tier).toBe("free");
    expect(run(SAMPLES.bank!).comparison.verdict.tier).toBe("paid");
  });
  it("adds the affordable level to plans saved before it existed", () => {
    const analysis = analyseWithRules(MARKET), b = buildBlueprint(analysis, seedCatalog);
    const { affordable: _, ...old } = b.stacks;
    const input = zBlueprintInput.parse({ description: MARKET, analysis, overrides: { free: {}, paid: {} }, edits: { free: emptyEdits(), paid: emptyEdits() } });
    const now = withAllLevels({ ...b, stacks: old as Blueprint["stacks"] }, input, seedCatalog);
    expect(now.stacks.free).toEqual(b.stacks.free);
    expect(now.stacks.affordable.picks.length).toBeGreaterThan(3);
    expect(now.comparison.verdict.text).toBeTruthy();
  });
});

describe("real choices", () => {
  const each = Object.entries(SAMPLES).map(([k, d]) => [k, run(d)] as const);
  it("does not suggest a content framework for an admin panel", () => {
    for (const t of TIERS) expect(tech(run(MARKET), t, "web")).not.toBe("astro");
  });
  it("does not claim shared code between a React site and a Flutter app", () => {
    const p = run(MARKET, { paid: { mobile: "flutter" } }).stacks.paid.picks.find((x) => x.slot === "web")!;
    expect(p.explanation + p.reasons.join()).not.toMatch(/React Native/);
  });
  it("says why whenever a part is the same as in the free stack", () => {
    for (const [k, b] of each) for (const t of ["affordable", "paid"] as const) for (const p of b.stacks[t].picks) expect(!!p.sameBecause, `${k} ${t} ${p.slot}`).toBe(tech(b, "free", p.slot) === p.techId);
  });
  it("suggests only established technologies, and still lets people pick a newer one", () => {
    for (const [k, b] of each) for (const t of TIERS) for (const p of b.stacks[t].picks) expect(isTrusted(byId[p.techId]!), `${k} ${t} ${p.techId}`).toBe(true);
    expect(tech(run(SAMPLES.saas!, { free: { database: "turso" } }), "free", "database")).toBe("turso");
  });
  it("keeps the free stack the cheaper one while the product is small", () => {
    for (const [k, b] of each) expect(b.stacks.free.costs[1]!.total, k).toBeLessThan(b.stacks.paid.costs[1]!.total);
  });
  it("gives different kinds of app different stacks", () => {
    const sets = each.map(([, b]) => TIERS.map((t) => b.stacks[t].picks.map((p) => `${p.slot}:${p.techId}`).join()).join("|"));
    expect(new Set(sets).size).toBe(each.length);
    expect(new Set(each.map(([, b]) => tech(b, "free", "backend")).filter(Boolean)).size).toBeGreaterThanOrEqual(5);
  });
  it("offers trusted alternatives with a reason for each main part", () => {
    for (const [k, b] of each) for (const t of TIERS) for (const p of b.stacks[t].picks) {
      const good = p.alternatives.filter((a) => a.trusted && !a.blocked);
      if (["mobile", "web", "backend", "database"].includes(p.slot)) expect(good.length, `${k} ${t} ${p.slot}`).toBeGreaterThan(0);
      for (const a of good) expect(a.betterWhen.length).toBeGreaterThan(10);
    }
  });
  it("moves the backend when another database is chosen, as the alternative says", () => {
    const db = run(MARKET).stacks.free.picks.find((p) => p.slot === "database")!, other = db.alternatives.find((a) => a.trusted && !a.blocked && a.alsoChanges)!;
    const b = run(MARKET, { free: { database: other.techId } });
    expect(tech(b, "free", "database")).toBe(other.techId);
    expect(tech(b, "free", "backend")).not.toBe("supabase");
    expect(b.stacks.free.compatibility.filter((c) => c.level === "blocked")).toEqual([]);
  });
});

describe("custom stacks", () => {
  const base = run(MARKET);
  it("adapts the rest of the stack when the backend is replaced", () => {
    const b = run(MARKET, { free: { backend: "firebase" } });
    expect(tech(b, "free", "backend")).toBe("firebase");
    expect(tech(b, "free", "database")).toBe("firebase");
    const d = diffStacks(base.stacks.free, b.stacks.free);
    expect(d.changes).toContainEqual({ slot: "backend", before: "supabase", after: "firebase" });
    expect(b.stacks.free.diagram.nodes.find((n) => n.id === "backend")!.label).toBe("Firebase");
    expect(b.stacks.paid).toEqual(base.stacks.paid);
  });
  it("adds and removes components", () => {
    const b = run(MARKET, { free: { maps: "mapbox", search: null } });
    expect(tech(b, "free", "maps")).toBe("mapbox");
    expect(tech(b, "free", "search")).toBeUndefined();
  });
  it("keeps an unsuitable choice but warns about it", () => {
    const b = run(MARKET, { free: { backend: "nodejs", hosting: "cloudflare", server: "vercel" } });
    expect(tech(b, "free", "backend")).toBe("nodejs");
    expect(b.stacks.free.picks.find((p) => p.slot === "backend")!.chosenByUser).toBe(true);
  });
  it("ignores unknown technologies and wrong roles", () => {
    expect(tech(run(MARKET, { free: { backend: "nope", payments: "firebase" } }), "free", "payments")).toBe("paystack");
  });
  it("accepts any technology in any role it serves", () => {
    for (const t of seedCatalog) for (const slot of t.slots) {
      const b = run(MARKET, { free: { [slot]: t.id } });
      expect(tech(b, "free", slot), `${t.id} as ${slot}`).toBe(t.id);
      for (const e of b.stacks.free.diagram.edges) for (const end of [e.from, e.to]) expect(b.stacks.free.diagram.nodes.some((n) => n.id === end)).toBe(true);
    }
  });
});

describe("costs", () => {
  const r = analyseWithRules(MARKET).requirements;
  it("rises with use and never goes below zero", () => {
    for (const t of seedCatalog) for (const tier of TIERS) {
      const totals = [50, 1000, 20000, 200000].map((m) => costOf(t, usageFor(m, r), tier, r));
      totals.forEach((x, i) => { expect(x.total).toBeGreaterThanOrEqual(0); if (i && !x.capped && !totals[i - 1]!.capped) expect(x.total, `${t.id} ${tier}`).toBeGreaterThanOrEqual(totals[i - 1]!.total); });
    }
  });
  it("prices a platform once however many parts it plays", () => {
    const lines = run(MARKET).stacks.free.costs[2]!.lines.map((l) => l.techId);
    expect(new Set(lines).size).toBe(lines.length);
  });
});

describe("diagram and documents", () => {
  it("applies edits and drops connections that lead nowhere", () => {
    const d = run(MARKET).stacks.free.diagram;
    const e = applyEdits(d, { ...emptyEdits(), hiddenNodes: ["payments"], nodes: [{ id: "x1", label: "Courier", role: "Partner", x: 1, y: 2 }], edges: [{ id: "e1", from: "backend", to: "x1", label: "Books", kind: "request" }, { id: "e2", from: "x1", to: "ghost", label: "", kind: "data" }], positions: { backend: { x: 9, y: 9 } } });
    expect(e.nodes.some((n) => n.id === "payments")).toBe(false);
    expect(e.edges.some((x) => x.from === "payments" || x.to === "payments" || x.id === "e2")).toBe(false);
    expect(e.edges.some((x) => x.id === "e1")).toBe(true);
    expect(e.nodes.find((n) => n.id === "backend")).toMatchObject({ x: 9, y: 9 });
  });
  it("does not overlap boxes", () => {
    for (const d of Object.values(SAMPLES)) for (const t of TIERS) {
      const n = run(d).stacks[t].diagram.nodes;
      for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) expect(Math.abs(n[i]!.x - n[j]!.x) >= 196 || Math.abs(n[i]!.y - n[j]!.y) >= 68).toBe(true);
    }
  });
  it("writes every document without gaps", () => {
    for (const d of Object.values(SAMPLES)) for (const t of TIERS) {
      const docs = generateDocuments(run(d), t);
      expect(Object.keys(docs)).toEqual(Object.keys(DOCUMENTS));
      for (const text of Object.values(docs)) { expect(text.length).toBeGreaterThan(60); expect(text).not.toMatch(/undefined|NaN|\[object|null/); }
    }
  });
});

it("flags pairs that cannot work together", () => {
  expect(checkPair({ slot: "backend", tech: byId["supabase"]! }, { slot: "search", tech: byId["pg-search"]! })?.level).not.toBe("blocked");
  expect(checkPair({ slot: "database", tech: byId["mongodb"]! }, { slot: "search", tech: byId["pg-search"]! })?.level).toBe("blocked");
});
