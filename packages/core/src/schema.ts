import { z } from "zod";

/* ---------- Requirements: what the platform understands about a project ---------- */

export const PROJECT_TYPES = {
  portfolio: "Personal portfolio",
  landing: "Landing page",
  blog: "Blog or content site",
  crud: "Simple data application",
  booking: "Booking system",
  dashboard: "Dashboard or internal tool",
  ecommerce: "Online store",
  community: "Community platform",
  education: "Learning platform",
  marketplace: "E-commerce / Marketplace",
  social: "Social network",
  chat: "Messaging application",
  saas: "SaaS platform",
  ai: "AI application",
  listings: "Listings or directory site",
  api: "API for developers",
  health: "Healthcare application",
  fintech: "Financial platform",
} as const;

export const PLATFORMS = { web: "Web", android: "Android", ios: "iOS", desktop: "Desktop" } as const;

export const FEATURES = {
  auth: "User accounts",
  "social-login": "Social sign-in",
  roles: "Roles and permissions",
  catalog: "Product or listing catalogue",
  orders: "Orders",
  tracking: "Order or delivery tracking",
  payments: "Payment processing",
  payouts: "Payouts to sellers or partners",
  subscriptions: "Recurring subscriptions",
  booking: "Bookings and availability",
  reviews: "Reviews and ratings",
  uploads: "File and image uploads",
  video: "Video streaming",
  "video-calls": "Voice or video calls",
  messaging: "In-app messaging",
  realtime: "Live updates",
  push: "Push notifications",
  email: "Transactional email",
  sms: "SMS messages",
  search: "Search and filtering",
  maps: "Maps and location",
  ai: "AI features",
  admin: "Admin panel",
  analytics: "Product analytics",
  reports: "Reports and charts",
  posts: "Posts, feeds and follows",
  courses: "Courses and progress",
  content: "Managed content",
  offline: "Offline use",
  jobs: "Scheduled or background work",
  tenancy: "Separate customer organisations",
  audit: "Audit trail",
  ledger: "Balances and money movement",
  integrations: "Third-party integrations",
} as const;

export const SCALES = {
  prototype: "Prototype or personal use",
  small: "Up to about 1,000 monthly users",
  growing: "Up to about 20,000 monthly users",
  large: "200,000 monthly users or more",
} as const;

export const BUDGETS = {
  zero: "Nothing at all",
  limited: "Limited / cost-conscious",
  moderate: "Moderate",
  flexible: "Flexible",
} as const;

export const EXPERIENCE = {
  beginner: "Beginner",
  intermediate: "Comfortable with one stack",
  experienced: "Experienced",
} as const;

export const SKILLS = {
  javascript: "JavaScript / TypeScript",
  python: "Python",
  php: "PHP",
  go: "Go",
  java: "Java",
  csharp: "C#",
  dart: "Dart",
  native: "Swift or Kotlin",
} as const;

export const REGIONS = {
  global: "Worldwide",
  NG: "Nigeria",
  GH: "Ghana",
  KE: "Kenya",
  ZA: "South Africa",
  AF: "Elsewhere in Africa",
  UK: "United Kingdom",
  EU: "European Union",
  US: "United States",
  CA: "Canada",
  IN: "India",
  APAC: "Asia Pacific",
  LATAM: "Latin America",
} as const;

export const COMPLIANCE = {
  personal: "Personal data protection",
  payments: "Card data (PCI DSS)",
  finance: "Financial regulation",
  health: "Health records",
} as const;

export const HOSTING_PREFS = {
  managed: "Fully managed, no servers to look after",
  either: "No preference",
  selfhost: "Happy to run my own server",
} as const;

type Keys<T> = [keyof T & string, ...(keyof T & string)[]];
const keys = <T extends object>(o: T) => Object.keys(o) as Keys<T>;

export const zProjectType = z.enum(keys(PROJECT_TYPES));
export const zPlatform = z.enum(keys(PLATFORMS));
export const zFeature = z.enum(keys(FEATURES));
export const zScale = z.enum(keys(SCALES));
export const zBudget = z.enum(keys(BUDGETS));
export const zSkill = z.enum(keys(SKILLS));
export const zRegion = z.enum(keys(REGIONS));

export const zRequirements = z.object({
  name: z.string().trim().min(1).max(80),
  summary: z.string().max(600),
  projectType: zProjectType,
  platforms: z.array(zPlatform).min(1),
  roles: z.array(z.string().trim().min(1).max(40)).max(12),
  features: z.array(zFeature),
  scale: zScale,
  budget: zBudget,
  region: zRegion,
  experience: z.enum(keys(EXPERIENCE)),
  skills: z.array(zSkill),
  compliance: z.array(z.enum(keys(COMPLIANCE))),
  hosting: z.enum(keys(HOSTING_PREFS)),
});
export type Requirements = z.infer<typeof zRequirements>;
export type ProjectType = Requirements["projectType"];
export type Feature = z.infer<typeof zFeature>;
export type Platform = z.infer<typeof zPlatform>;
export type Scale = z.infer<typeof zScale>;
export type Skill = z.infer<typeof zSkill>;
export type RequirementField = keyof Requirements;

export const zAnalysis = z.object({
  requirements: zRequirements,
  /** Fields the user stated or answered. Anything absent is an assumption. */
  known: z.array(z.string()),
  /** Field or feature key to the words in the description that led to it. */
  evidence: z.record(z.string(), z.string()),
  source: z.enum(["rules", "ai"]),
  notice: z.string().optional(),
});
export type Analysis = z.infer<typeof zAnalysis>;

export interface Question {
  id: string;
  field: RequirementField | "payouts";
  prompt: string;
  why: string;
  multiple: boolean;
  options: { value: string; label: string }[];
}

/* ---------- Knowledge base ---------- */

export const SLOTS = {
  web: "Web frontend",
  mobile: "Mobile app",
  desktop: "Desktop app",
  backend: "Backend",
  database: "Database",
  auth: "Authentication",
  storage: "File storage",
  payments: "Payments",
  push: "Push notifications",
  email: "Transactional email",
  sms: "SMS",
  realtime: "Realtime",
  search: "Search",
  maps: "Maps",
  ai: "AI integration",
  video: "Video",
  jobs: "Background jobs",
  cms: "Content management",
  hosting: "Web hosting",
  server: "Backend hosting",
  monitoring: "Monitoring",
  analytics: "Product analytics",
  vcs: "Version control",
} as const;
export const zSlot = z.enum(keys(SLOTS));
export type Slot = z.infer<typeof zSlot>;
export const SLOT_ORDER = Object.keys(SLOTS) as Slot[];

export const CATEGORIES = { ...SLOTS, baas: "Backend as a Service" } as const;
export const zCategory = z.enum(keys(CATEGORIES));
export type Category = z.infer<typeof zCategory>;

/** The five pricing situations the specification asks the platform to tell apart. */
export const PRICING_CLASSES = {
  "open-source": "Completely free and open source",
  "free-software-paid-infra": "Free software that needs paid infrastructure",
  "free-tier": "Commercial product with a free tier",
  trial: "Paid product with a trial or starter credit",
  "pay-as-you-go": "Pay as you go",
} as const;

export const COST_KINDS = {
  tool: "Development tools",
  hosting: "Hosting",
  infrastructure: "Infrastructure",
  subscription: "Subscriptions",
  api: "Third-party APIs",
} as const;

export const METRICS = {
  mau: "monthly active users",
  serverUnits: "server units (1 vCPU, 2 GB)",
  dbGb: "GB of database storage",
  dbReads: "million database reads",
  dbWrites: "million database writes",
  storageGb: "GB of files",
  bandwidthGb: "GB of traffic",
  requests: "million requests",
  emails: "emails",
  sms: "SMS messages",
  mapLoads: "map loads",
  aiInput: "million AI input tokens",
  aiOutput: "million AI output tokens",
  errors: "error events",
  events: "analytics events",
  searches: "search requests",
  jobs: "job runs",
  connections: "peak live connections",
  videoMinutes: "video minutes watched",
  seats: "developer seats",
} as const;
export const zMetric = z.enum(keys(METRICS));
export type Metric = z.infer<typeof zMetric>;
export type Usage = Record<Metric, number>;

const quota = z.partialRecord(zMetric, z.number().nonnegative());

export const zPlan = z.object({
  name: z.string().min(1),
  paid: z.boolean(),
  /** US dollars per month. */
  base: z.number().nonnegative(),
  includes: quota.default({}),
  /** Price for each block of `per` units beyond what is included. A capped metric with no price here rules the plan out once exceeded. */
  overage: z.partialRecord(zMetric, z.object({ per: z.number().positive(), price: z.number().nonnegative() })).default({}),
  regions: z.array(zRegion).optional(),
  note: z.string().optional(),
});
export type Plan = z.infer<typeof zPlan>;

const score = z.number().int().min(1).max(5);

export const zTechnology = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(60),
  category: zCategory,
  slots: z.array(zSlot).min(1),
  description: z.string().min(1),
  website: z.url(),
  docs: z.url(),
  pricingUrl: z.url().nullable(),
  /** simple-icons slug, or null when the project has no published icon. */
  icon: z.string().nullable(),
  color: z.string(),
  pricingClass: z.enum(keys(PRICING_CLASSES)),
  pricingModel: z.string(),
  freeTier: z.string(),
  openSource: z.boolean(),
  license: z.string(),
  selfHost: z.boolean(),
  integrations: z.array(z.string()),
  advantages: z.array(z.string()).min(1),
  limitations: z.array(z.string()).min(1),
  ratings: z.object({
    learning: score.describe("1 is easy to learn, 5 is hard"),
    maintenance: score.describe("1 is hands-off, 5 needs constant care"),
    scalability: score,
    performance: score,
    dx: score,
    maturity: score,
    docs: score,
    lockIn: score.describe("1 is easy to leave, 5 is hard to leave"),
  }),
  languages: z.array(zSkill),
  /** What a runtime needs, and what a host can run. */
  runtime: z.string().nullable(),
  hosts: z.array(z.string()),
  /** Need tag to the reason this technology meets, or fails to meet, that need. */
  strong: z.record(z.string(), z.string()),
  weak: z.record(z.string(), z.string()),
  betterWhen: z.string(),
  regions: z.array(zRegion).nullable(),
  cost: z.object({ kind: z.enum(keys(COST_KINDS)), plans: z.array(zPlan).min(1), transactionFee: z.string().optional(), note: z.string().optional() }),
  quickstart: z.array(z.string()),
  /** Date (YYYY-MM-DD) the pricing and facts were last checked against the provider, or null. */
  verifiedAt: z.string().nullable(),
  verifiedFrom: z.string().nullable(),
});
export type Technology = z.infer<typeof zTechnology>;
export type Catalog = Technology[];

/* ---------- Blueprint: what the platform produces ---------- */

/** The three levels, in the order they are recommended. */
export type Tier = "free" | "affordable" | "paid";
export const TIERS = ["free", "affordable", "paid"] as const satisfies readonly Tier[];
export const TIER_NAMES: Record<Tier, string> = { free: "Free", affordable: "Affordable", paid: "Paid" };
export const byTier = <T>(f: (t: Tier) => T): Record<Tier, T> => ({ free: f("free"), affordable: f("affordable"), paid: f("paid") });

export const zOverrides = z.partialRecord(zSlot, z.string().nullable());
/** Slot to technology id the user chose, or null when they removed the component. */
export type Overrides = z.infer<typeof zOverrides>;

export interface ComplexityFactor { key: string; label: string; score: number; reason: string }
export interface Complexity { level: 1 | 2 | 3 | 4; label: string; score: number; factors: ComplexityFactor[]; guidance: string }

export interface Need { tag: string; weight: number; because: string }
export interface Component { slot: Slot; because: string; optional: boolean }

export type ScorePart = "fit" | "cost" | "simplicity" | "skills" | "ecosystem" | "scale";
export interface Alternative { techId: string; score: number; monthly: number; betterWhen: string; blocked: string | null; /** Why it is a poor match here, so it is never put forward. It can still be chosen. */ unsuited?: string | null; trusted: boolean; /** What else has to change if this is used. */ alsoChanges: string | null }
export interface Pick {
  slot: Slot;
  techId: string;
  /** Set when this component comes bundled with the backend platform. */
  bundledWith: string | null;
  chosenByUser: boolean;
  because: string;
  score: number;
  breakdown: Record<ScorePart, number>;
  explanation: string;
  reasons: string[];
  tradeoffs: string[];
  /** On the free level only: why this part still costs something. */
  notFree?: string | null;
  /** On the affordable and paid levels: why this part is the same as in the free one. */
  sameBecause: string | null;
  alternatives: Alternative[];
}

export type CompatLevel = "native" | "good" | "works" | "caution" | "blocked";
export interface CompatCheck { a: string; b: string; level: CompatLevel; note: string }

export interface CostLine {
  techId: string;
  plan: string;
  kind: keyof typeof COST_KINDS;
  base: number;
  usage: number;
  total: number;
  /** Which quotas are used up on the plan before this one, or priced as overage. */
  drivers: string[];
  capped: boolean;
  note?: string;
}
export type ScenarioKey = "development" | "small" | "growing" | "large";
export interface ScenarioCost { key: ScenarioKey; label: string; mau: number; total: number; lines: CostLine[] }
export interface SetupCost { label: string; amount: number; recurrence: "once" | "yearly"; reason: string }

export interface DiagramNode { id: string; layer: LayerKey; slots: Slot[]; techId: string | null; label: string; role: string; x: number; y: number; custom?: boolean }
export interface DiagramEdge { id: string; from: string; to: string; label: string; kind: "request" | "data" | "auth" | "event"; custom?: boolean }
export type LayerKey = "client" | "edge" | "services" | "data" | "external";
export interface DiagramLayer { key: LayerKey; label: string; x: number; y: number; width: number; height: number; secure: boolean }
export interface Diagram { layers: DiagramLayer[]; nodes: DiagramNode[]; edges: DiagramEdge[] }

const pos = z.object({ x: z.number(), y: z.number() });
/** What the user changed on a generated diagram. Kept apart so the diagram can be regenerated underneath. */
export const zDiagramEdits = z.object({
  positions: z.record(z.string(), pos).default({}),
  nodes: z.array(z.object({ id: z.string(), label: z.string().min(1).max(60), role: z.string().max(80), x: z.number(), y: z.number() })).max(40).default([]),
  edges: z.array(z.object({ id: z.string(), from: z.string(), to: z.string(), label: z.string().max(60), kind: z.enum(["request", "data", "auth", "event"]) })).max(80).default([]),
  hiddenNodes: z.array(z.string()).default([]),
  hiddenEdges: z.array(z.string()).default([]),
});
export type DiagramEdits = z.infer<typeof zDiagramEdits>;
export const emptyEdits = (): DiagramEdits => ({ positions: {}, nodes: [], edges: [], hiddenNodes: [], hiddenEdges: [] });

export interface RoadmapTask { title: string; detail: string; command?: string; docs?: string }
export interface RoadmapPhase { title: string; goal: string; days: [number, number]; tasks: RoadmapTask[] }

export interface StackResult {
  tier: Tier;
  /** The most monthly users this stack serves with no bill at all, or 0. */
  freeUntil?: number;
  picks: Pick[];
  compatibility: CompatCheck[];
  costs: ScenarioCost[];
  setup: SetupCost[];
  transactionFees: { techId: string; fee: string }[];
  diagram: Diagram;
  roadmap: RoadmapPhase[];
}

export interface ComparisonRow { key: string; label: string; values: Record<Tier, string>; /** The levels that do best on this point. Empty when they are equal. */ best: Tier[]; note: string }
export interface SlotComparison { slot: Slot; techs: Record<Tier, string | null>; /** What moving up from the level before gets you. */ gain: { affordable: string; paid: string } }

export interface Blueprint {
  engineVersion: string;
  generatedAt: string;
  requirements: Requirements;
  assumptions: { field: string; label: string; value: string }[];
  complexity: Complexity;
  needs: Need[];
  stacks: Record<Tier, StackResult>;
  comparison: { rows: ComparisonRow[]; slots: SlotComparison[]; verdict: { tier: Tier; title: string; text: string } };
  technologies: Record<string, Technology>;
}

export const zBlueprintInput = z.object({
  description: z.string().max(6000).default(""),
  analysis: zAnalysis,
  overrides: z.object({ free: zOverrides.default({}), affordable: zOverrides.default({}), paid: zOverrides.default({}) }).default({ free: {}, affordable: {}, paid: {} }),
  edits: z.object({ free: zDiagramEdits.default(emptyEdits), affordable: zDiagramEdits.default(emptyEdits), paid: zDiagramEdits.default(emptyEdits) }).default(() => byTier(emptyEdits)),
});
export type BlueprintInput = z.infer<typeof zBlueprintInput>;
