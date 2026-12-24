import type { Complexity, ComplexityFactor, ProjectType, Requirements } from "../schema";

const TYPE_BASE: Record<ProjectType, number> = { portfolio: 0, landing: 0, blog: 0, crud: 0, booking: 2, listings: 2, api: 2, dashboard: 2, ecommerce: 2, community: 2, education: 3, chat: 4, ai: 4, marketplace: 6, social: 6, saas: 6, health: 9, fintech: 13 };

const LABELS = { 1: "Low complexity", 2: "Moderate complexity", 3: "High complexity", 4: "Enterprise complexity" } as const;
const GUIDANCE = {
  1: "Keep it to as few services as possible. One project on one host is enough.",
  2: "One application and one database will carry this comfortably. Avoid splitting it up.",
  3: "This has many parts, but it does not need microservices or Kubernetes. One well-organised backend is easier to build, test and pay for. Split a part out only when it has a proven reason.",
  4: "Correctness, audit and recovery matter more than speed of delivery. Start with one well-tested backend, strict access rules and a managed database with a standby. Add separate services only where rules or load demand it.",
} as const;

const step = (n: number, a: number, b: number, c: number) => (n >= c ? 3 : n >= b ? 2 : n >= a ? 1 : 0);
const list = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

export function assessComplexity(r: Requirements): Complexity {
  const has = (...f: Requirements["features"]) => f.filter((x) => r.features.includes(x)).length;
  const linked = has("catalog", "orders", "payouts", "reviews", "booking", "posts", "courses", "messaging", "tenancy", "ledger", "subscriptions", "tracking");
  const external = has("payments", "payouts", "email", "sms", "push", "maps", "ai", "video", "video-calls", "integrations", "social-login");
  const live = has("realtime", "messaging", "video-calls");
  const strict = r.compliance.filter((c) => c === "finance" || c === "health").length;

  const factors: ComplexityFactor[] = [
    { key: "features", label: "Features", score: step(r.features.length, 3, 8, 13), reason: list(r.features.length, "feature") + " identified" },
    { key: "roles", label: "User roles", score: step(r.roles.length, 2, 3, 5), reason: r.roles.length ? list(r.roles.length, "role") + ": " + r.roles.join(", ") : "No signed-in users" },
    { key: "data", label: "Data relationships", score: step(linked, 1, 3, 6), reason: linked ? `${list(linked, "area")} of linked records` : "Little or no stored data" },
    { key: "integrations", label: "External services", score: step(external, 1, 4, 7), reason: external ? list(external, "outside service") + " to connect" : "None" },
    { key: "access", label: "Sign-in and permissions", score: has("tenancy") ? 3 : has("roles") ? 2 : has("auth") ? 1 : 0, reason: has("tenancy") ? "Customers must never see each other's data" : has("roles") ? "Different roles see and do different things" : has("auth") ? "Simple accounts" : "No accounts" },
    { key: "realtime", label: "Live behaviour", score: Math.min(3, live), reason: live ? "Screens must update without a refresh" : "Nothing needs to be live" },
    { key: "traffic", label: "Traffic", score: { prototype: 0, small: 0, growing: 1, large: 3 }[r.scale], reason: { prototype: "A handful of users", small: "Around 1,000 monthly users", growing: "Around 20,000 monthly users", large: "200,000 monthly users or more" }[r.scale] },
    { key: "security", label: "Security and compliance", score: strict ? 3 : r.compliance.includes("payments") ? 1 : 0, reason: strict ? "Regulated data needs audit trails and strict controls" : r.compliance.includes("payments") ? "Card details stay with the payment provider" : "Ordinary web security" },
    { key: "deployment", label: "Deployment", score: Math.min(3, Math.max(0, r.platforms.length - 1) + (has("jobs") ? 1 : 0)), reason: list(r.platforms.length, "platform") + " to release" + (has("jobs") ? ", plus background work" : "") },
  ];
  const total = factors.reduce((s, f) => s + f.score, 0) + TYPE_BASE[r.projectType];
  const level = total >= 28 ? 4 : total >= 16 ? 3 : total >= 7 ? 2 : 1;
  return { level, label: LABELS[level], score: total, factors, guidance: GUIDANCE[level] };
}
