import { describe, expect, it } from "vitest";
import { analyseWithRules, applyAnswers, applyEdits, buildBlueprint, checkPair, costOf, DOCUMENTS, diffStacks, emptyEdits, generateDocuments, isTrusted, NEED_TAGS, openQuestions, seedCatalog, TIERS, usageFor, WEIGHTS, zAnalysis, zTechnology, type Blueprint, type Tier } from "../src/index";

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
  it("grades complexity like the specification's examples", () => {
    const level = (k: string) => run(SAMPLES[k]!).complexity.level;
    expect([level("portfolio"), level("landing"), level("booking"), level("market"), level("saas"), level("bank")]).toEqual([1, 1, 2, 3, 3, 4]);
  });
});

describe("recommendations", () => {
  it("matches the specification's low-cost Nigerian marketplace", () => {
    const b = run(MARKET);
    expect(tech(b, "free", "mobile")).toBe("react-native");
    expect(tech(b, "free", "backend")).toBe("appwrite");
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
  it("weighs both tiers out of 100", () => { for (const t of TIERS) expect(Object.values(WEIGHTS[t]).reduce((a, b) => a + b)).toBe(100); });
  it("is repeatable", () => {
    const now = new Date(0), a = analyseWithRules(MARKET);
    expect(buildBlueprint(a, seedCatalog, undefined, now)).toEqual(buildBlueprint(a, seedCatalog, undefined, now));
  });
});

describe("two real choices", () => {
  const each = Object.entries(SAMPLES).map(([k, d]) => [k, run(d)] as const);
  it("offers clearly different stacks for every kind of app", () => {
    for (const [k, b] of each) {
      const both = b.stacks.free.picks.filter((p) => b.stacks.paid.picks.some((x) => x.slot === p.slot));
      const same = both.filter((p) => tech(b, "paid", p.slot) === p.techId);
      expect(same.length / both.length, `${k}: ${same.map((p) => p.slot)}`).toBeLessThanOrEqual(0.4);
      if (tech(b, "free", "web")) expect(tech(b, "paid", "web"), k).not.toBe(tech(b, "free", "web"));
      if (tech(b, "free", "database")) expect(tech(b, "paid", "database"), k).not.toBe(tech(b, "free", "database"));
    }
  });
  it("gives a mobile app two different mobile technologies", () => {
    for (const k of ["market", "bank", "social"]) { const b = run(SAMPLES[k]!); expect(tech(b, "free", "mobile")).toBe("react-native"); expect(tech(b, "paid", "mobile")).toBe("flutter"); }
  });
  it("does not suggest a content framework for an admin panel", () => {
    for (const t of TIERS) expect(tech(run(MARKET), t, "web")).not.toBe("astro");
  });
  it("does not claim shared code between a React site and a Flutter app", () => {
    const p = run(MARKET).stacks.paid.picks.find((x) => x.slot === "web")!;
    expect(p.explanation + p.reasons.join()).not.toMatch(/React Native/);
  });
  it("says why whenever a part is the same in both", () => {
    for (const [k, b] of each) for (const p of b.stacks.paid.picks) expect(!!p.sameBecause, `${k} ${p.slot}`).toBe(tech(b, "free", p.slot) === p.techId);
  });
  it("suggests only established technologies, and still lets people pick a newer one", () => {
    for (const [k, b] of each) for (const t of TIERS) for (const p of b.stacks[t].picks) expect(isTrusted(byId[p.techId]!), `${k} ${t} ${p.techId}`).toBe(true);
    expect(tech(run(SAMPLES.saas!, { free: { database: "turso" }, paid: {} }), "free", "database")).toBe("turso");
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
    const b = run(MARKET, { free: { database: other.techId }, paid: {} });
    expect(tech(b, "free", "database")).toBe(other.techId);
    expect(tech(b, "free", "backend")).not.toBe("appwrite");
    expect(b.stacks.free.compatibility.filter((c) => c.level === "blocked")).toEqual([]);
  });
});

describe("custom stacks", () => {
  const base = run(MARKET);
  it("adapts the rest of the stack when the backend is replaced", () => {
    const b = run(MARKET, { free: { backend: "firebase" }, paid: {} });
    expect(tech(b, "free", "backend")).toBe("firebase");
    expect(tech(b, "free", "database")).toBe("firebase");
    const d = diffStacks(base.stacks.free, b.stacks.free);
    expect(d.changes).toContainEqual({ slot: "backend", before: "appwrite", after: "firebase" });
    expect(b.stacks.free.diagram.nodes.find((n) => n.id === "backend")!.label).toBe("Firebase");
    expect(b.stacks.paid).toEqual(base.stacks.paid);
  });
  it("adds and removes components", () => {
    const b = run(MARKET, { free: { maps: "mapbox", search: null }, paid: {} });
    expect(tech(b, "free", "maps")).toBe("mapbox");
    expect(tech(b, "free", "search")).toBeUndefined();
  });
  it("keeps an unsuitable choice but warns about it", () => {
    const b = run(MARKET, { free: { backend: "nodejs", hosting: "cloudflare", server: "vercel" }, paid: {} });
    expect(tech(b, "free", "backend")).toBe("nodejs");
    expect(b.stacks.free.picks.find((p) => p.slot === "backend")!.chosenByUser).toBe(true);
  });
  it("ignores unknown technologies and wrong roles", () => {
    expect(tech(run(MARKET, { free: { backend: "nope", payments: "firebase" }, paid: {} }), "free", "payments")).toBe("paystack");
  });
  it("accepts any technology in any role it serves", () => {
    for (const t of seedCatalog) for (const slot of t.slots) {
      const b = run(MARKET, { free: { [slot]: t.id }, paid: {} });
      expect(tech(b, "free", slot), `${t.id} as ${slot}`).toBe(t.id);
      for (const e of b.stacks.free.diagram.edges) for (const end of [e.from, e.to]) expect(b.stacks.free.diagram.nodes.some((n) => n.id === end)).toBe(true);
    }
  });
});

describe("costs", () => {
  const r = analyseWithRules(MARKET).requirements;
  it("rises with use and never goes below zero", () => {
    for (const t of seedCatalog) for (const tier of TIERS) {
      const totals = [50, 1000, 20000, 200000].map((m) => costOf(t, usageFor(m, r), tier, "NG"));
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
