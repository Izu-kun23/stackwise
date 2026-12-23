import { FEATURES, type Analysis, type Feature, type Platform, type ProjectType, type Requirements, type Skill } from "../schema";

/** Reads a project description with word patterns. It needs no AI service and gives the same answer every time. */

const TYPE_PATTERNS: [ProjectType, RegExp][] = [
  ["fintech", /\b(bank(ing)?( app| application| platform| system)?|fintech|digital wallet|e-?wallet|money transfer|remittance|lending|loan (app|platform|management)|trading platform|insurance platform|payment gateway|neobank|accounting system)\b/i],
  ["health", /\b(health ?care|hospital|clinic|patients?|telemedicine|medical records?|pharmacy)\b/i],
  ["marketplace", /\b(market ?place|multi-?vendor|vendors? can|sellers? (can|register|upload)|buyers and sellers|peer.to.peer (rental|selling)|gig platform|freelanc\w+ platform|ride.?(hailing|sharing)|food delivery)\b/i],
  ["social", /\b(social (network|media|app|platform)|followers|news ?feed|dating app|like instagram|like twitter|like tiktok)\b/i],
  ["education", /\b(e-?learning|learning (platform|management)|\blms\b|online courses?|course platform|students? (can|and teachers)|tutoring|quiz app)\b/i],
  ["booking", /\b(booking|appointments?|reservations?|scheduling (app|system|platform)|salon|hotel)\b/i],
  ["ai", /\b(ai (app|assistant|tool|chatbot|platform|agent)|chatbot|gpt|llm|generate (images|text|content) (with|using) ai|ai.powered)\b/i],
  ["ecommerce", /\b(e-?commerce|online (store|shop)|web ?shop|sell (my|our|products|clothes|shoes)|shopping cart|storefront)\b/i],
  ["saas", /\b(saas|software as a service|multi-?tenant|subscription (software|platform)|crm|erp|invoicing|project management|companies can (sign|register)|b2b)\b/i],
  ["chat", /\b(chat app|messaging app|messenger|like whatsapp|like slack)\b/i],
  ["community", /\b(community|forum|discussion board|membership site|events? platform|directory)\b/i],
  ["dashboard", /\b(dashboard|internal tool|admin (tool|system)|inventory|reporting tool|back ?office|management system)\b/i],
  ["portfolio", /\b(portfolio|personal (web)?site|cv site|resume site)\b/i],
  ["blog", /\b(blog|magazine|news site|documentation site|content site)\b/i],
  ["landing", /\b(landing page|one.page site|brochure site|company website|business website|marketing site|coming soon)\b/i],
  ["crud", /\b(to-?do|notes? app|tracker|crud|simple app|record keeping|recipe app|expense)\b/i],
];

const PLATFORM_PATTERNS: [Platform[], RegExp][] = [
  [["android", "ios"], /\b(mobile (app|application)s?|phone app|react native|flutter|app stores?|on mobile|mobile and web|web and mobile|both (mobile )?platforms)\b/i],
  [["android"], /\bandroid\b|\bplay store\b/i],
  [["ios"], /\b(ios|iphone|ipad)\b/i],
  [["desktop"], /\b(desktop (app|application|software)|windows app|mac app|electron)\b/i],
  [["web"], /\b(web ?(site|app|application|platform|page|based)|browser|landing page|blog|portfolio|online (store|shop)|dashboard|web)\b/i],
];

const FEATURE_PATTERNS: [Feature, RegExp][] = [
  ["social-login", /\b(social (login|sign.?in)|(google|apple|facebook) (login|sign.?in)|(log|sign) in with (google|apple|facebook))\b/i],
  ["auth", /\b(log ?in|sign ?(in|up)|regist(er|ration)|accounts?|users? can|members?|profiles?|authenticat\w+|passwords?)\b/i],
  ["roles", /\b(roles?|permissions?|admins?|moderators?|staff|managers?|access control|sellers?|vendors?|teachers?)\b/i],
  ["catalog", /\b(products?|catalogu?e?|listings?|inventory|browse|menu items?|properties)\b/i],
  ["orders", /\b(orders?|cart|checkout|purchas\w+|buy)\b/i],
  ["tracking", /\b(track (their |my |the )?(orders?|deliver\w+|shipments?|packages?|drivers?)|order tracking|deliver(y|ies)|couriers?|shipping)\b/i],
  ["payments", /\b(pay(ing|ments?)?|checkout|purchas\w+|cards?|billing|stripe|paystack|flutterwave|donations?|sell)\b/i],
  ["payouts", /\b(payouts?|receive payments?|pay (the )?(sellers?|vendors?|drivers?|hosts?|instructors?)|commission|withdraw\w*|split payments?)\b/i],
  ["subscriptions", /\b(subscriptions?|monthly plans?|recurring|membership fees?|pricing plans?)\b/i],
  ["booking", /\b(book(ing|ings)?|appointments?|reserv\w+|availability|time ?slots?)\b/i],
  ["reviews", /\b(reviews?|ratings?|testimonials?)\b/i],
  ["uploads", /\b(upload\w*|photos?|images?|pictures?|attachments?|documents?|files?)\b/i],
  ["video-calls", /\b(video (calls?|chat|consultations?|conferenc\w+)|voice calls?|live classes|telemedicine)\b/i],
  ["video", /\b(videos?|streaming|live ?streams?|reels)\b/i],
  ["messaging", /\b(chat|messag(e|es|ing)|inbox|direct messages?|dms?)\b/i],
  ["realtime", /\b(real.?time|live (updates?|tracking|location|scores?|dashboard|collaborat\w+)|instant(ly)? (update|notif)\w*|collaborat(e|ion|ive) (editing|live))\b/i],
  ["push", /\b(push notifications?|notif(y|ied|ications?)|alerts?|reminders?)\b/i],
  ["email", /\b(e-?mails?|newsletter|receipts?|confirmation messages?|contact form)\b/i],
  ["sms", /\b(sms|text messages?|otp|phone (verification|number))\b/i],
  ["search", /\b(search\w*|filter\w*|browse|discover)\b/i],
  ["maps", /\b(maps?|gps|locations?|nearby|directions|geo\w*)\b/i],
  ["ai", /\b(ai|artificial intelligence|machine learning|chatbot|gpt|llm|recommendation engine|summari[sz]e)\b/i],
  ["admin", /\b(admins?( panel| dashboard)?|back ?office|moderat\w+|manage (users|content|orders|products))\b/i],
  ["analytics", /\b(analytics|user behaviou?r|track usage|metrics)\b/i],
  ["reports", /\b(reports?|charts?|graphs?|statistics|dashboards?|export)\b/i],
  ["posts", /\b(posts?|feeds?|follow(ers|ing)?|likes?|comments?|forum)\b/i],
  ["courses", /\b(courses?|lessons?|quizz?(es)?|certificates?|curriculum|classes)\b/i],
  ["content", /\b(blog|articles?|cms|content|news|pages? (i|we|they) can edit)\b/i],
  ["offline", /\b(offline|without (an )?internet|poor (internet|connect\w+)|low connectivity)\b/i],
  ["jobs", /\b(scheduled|background|every (day|night|week|month)|cron|automat(ed|ically)|import (data|csv))\b/i],
  ["tenancy", /\b(multi-?tenant|organi[sz]ations?|workspaces?|each (company|business|client|school)|companies can|(with|for|their|multiple|invite) teams?)\b/i],
  ["audit", /\b(audit\w*|compliance|activity logs?|traceab\w+)\b/i],
  ["ledger", /\b(wallets?|balances?|ledger|transfers?|transactions?|deposits?|loans?|savings)\b/i],
  ["integrations", /\b(integrat\w+|third.?party|connect to|api of|webhooks?|sync with|quickbooks|zapier|salesforce)\b/i],
];

/** Features a kind of project nearly always needs even when the description leaves them out. */
const TYPE_FEATURES: Record<ProjectType, Feature[]> = {
  portfolio: [], landing: [], blog: ["content"], crud: ["auth"],
  booking: ["auth", "booking", "email", "push", "admin"],
  dashboard: ["auth", "roles", "reports"],
  ecommerce: ["auth", "catalog", "orders", "payments", "uploads", "email", "search", "admin"],
  community: ["auth", "posts", "uploads", "email", "admin"],
  education: ["auth", "roles", "courses", "uploads", "email", "admin"],
  marketplace: ["auth", "roles", "catalog", "orders", "payments", "payouts", "uploads", "push", "email", "search", "admin"],
  social: ["auth", "posts", "uploads", "messaging", "realtime", "push", "search", "admin"],
  chat: ["auth", "messaging", "realtime", "push", "uploads"],
  saas: ["auth", "roles", "tenancy", "subscriptions", "payments", "email", "admin", "analytics"],
  ai: ["auth", "ai"],
  health: ["auth", "roles", "booking", "uploads", "audit", "email", "admin"],
  fintech: ["auth", "roles", "ledger", "payments", "audit", "sms", "email", "push", "jobs", "admin"],
};

const TYPE_ROLES: Partial<Record<ProjectType, string[]>> = {
  marketplace: ["Customer", "Seller", "Administrator"], ecommerce: ["Customer", "Administrator"], booking: ["Customer", "Staff", "Administrator"],
  education: ["Student", "Teacher", "Administrator"], health: ["Patient", "Clinician", "Administrator"], fintech: ["Customer", "Support", "Compliance", "Administrator"],
  saas: ["Member", "Organisation owner", "Administrator"], social: ["Member", "Moderator"], community: ["Member", "Moderator"], dashboard: ["Staff", "Administrator"],
};
const ROLE_WORDS: [string, RegExp][] = [
  ["Customer", /\b(customers?|buyers?|shoppers?|clients?)\b/i], ["Seller", /\b(sellers?|vendors?|merchants?)\b/i], ["Driver", /\b(drivers?|riders?|couriers?)\b/i],
  ["Student", /\b(students?|learners?|pupils?)\b/i], ["Teacher", /\b(teachers?|instructors?|tutors?)\b/i], ["Parent", /\bparents?\b/i],
  ["Patient", /\bpatients?\b/i], ["Clinician", /\b(doctors?|nurses?|clinicians?)\b/i], ["Host", /\bhosts?\b/i], ["Guest", /\bguests?\b/i],
  ["Staff", /\b(staff|employees?)\b/i], ["Manager", /\bmanagers?\b/i], ["Moderator", /\bmoderators?\b/i], ["Administrator", /\badmin(istrator)?s?\b/i],
];

const REGION_PATTERNS: [Requirements["region"], RegExp][] = [
  ["NG", /\b(nigerian?|lagos|abuja|naira)\b/i], ["GH", /\b(ghana(ian)?|accra|cedi)\b/i], ["KE", /\b(kenyan?|nairobi|m-?pesa)\b/i], ["ZA", /\b(south africa\w*|johannesburg|cape town)\b/i],
  ["UK", /\b(uk|united kingdom|british|britain|england|london|scotland|wales)\b/i], ["US", /\b(usa?|united states|america)\b/], ["CA", /\b(canada|canadian|toronto)\b/i],
  ["IN", /\b(india|indian|mumbai|delhi|bangalore)\b/i], ["EU", /\b(europe\w*|eu|germany|france|spain|italy|netherlands|ireland|poland|portugal)\b/i],
  ["AF", /\b(africa\w*|uganda|tanzania|rwanda|senegal|cameroon|ivory coast|ethiopia|zambia|egypt|morocco)\b/i],
  ["LATAM", /\b(latin america|brazil|mexico|argentina|colombia|chile)\b/i], ["APAC", /\b(asia|singapore|indonesia|philippines|vietnam|japan|australia|malaysia)\b/i],
  ["global", /\b(world ?wide|global(ly)?|international(ly)?|anywhere in the world)\b/i],
];

const SKILL_PATTERNS: [Skill, RegExp][] = [
  ["javascript", /\b(java ?script|typescript|react( native)?|next\.?js|node(\.?js)?|vue|svelte|angular)\b/i], ["python", /\b(python|django|flask|fastapi)\b/i],
  ["php", /\b(php|laravel|wordpress)\b/i], ["go", /\b(golang|(in|know|use|using|with) go)\b/i], ["java", /\b(java|spring( boot)?)\b(?!\s*script)/i],
  ["csharp", /(\bc#|\.net\b|\basp\.net)/i], ["dart", /\b(dart|flutter)\b/i], ["native", /\b(swift(ui)?|kotlin)\b/i],
];

const NEGATION = /\b(no|not|without|don'?t (need|want|have)|do not (need|want)|doesn'?t (need|have)|does not need|excluding|except|never|skip)\b[^.;!?\n]{0,40}$/i;

/** First match that is not inside a phrase such as "no payments" or "without login". */
function find(text: string, pattern: RegExp): { index: number; length: number; negated: boolean } | null {
  const re = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g");
  let negated: { index: number; length: number; negated: boolean } | null = null;
  for (const m of text.matchAll(re)) {
    const clause = text.slice(Math.max(0, m.index - 60), m.index).split(/[.;!?\n]|,?\s\b(?:but|and also)\b/).pop() ?? "";
    const hit = { index: m.index, length: m[0].length, negated: NEGATION.test(clause) };
    if (!hit.negated) return hit;
    negated ??= hit;
  }
  return negated;
}

function quote(text: string, at: { index: number; length: number }): string {
  const start = Math.max(0, text.lastIndexOf(" ", Math.max(0, at.index - 18)) + 1);
  const next = text.indexOf(" ", Math.min(text.length, at.index + at.length + 16));
  return text.slice(at.index <= 18 ? 0 : start, next === -1 ? text.length : next).replace(/\s+/g, " ").replace(/^[,.;:\s]+|[,.;:\s]+$/g, "");
}

function titleFrom(text: string, type: ProjectType, region: Requirements["region"]): string {
  const named = text.match(/\b(?:called|named)\s+["“']?([A-Z][\w-]*(?:\s[A-Z][\w-]*){0,2})/);
  if (named?.[1]) return named[1];
  const base: Record<ProjectType, string> = { portfolio: "Portfolio site", landing: "Landing page", blog: "Content site", crud: "Data app", booking: "Booking system", dashboard: "Internal dashboard", ecommerce: "Online store", community: "Community platform", education: "Learning platform", marketplace: "Marketplace", social: "Social app", chat: "Messaging app", saas: "SaaS platform", ai: "AI app", health: "Healthcare app", fintech: "Financial platform" };
  const place: Partial<Record<Requirements["region"], string>> = { NG: "Nigeria", GH: "Ghana", KE: "Kenya", ZA: "South Africa", UK: "UK", US: "US", CA: "Canada", IN: "India" };
  return place[region] ? `${place[region]} ${base[type].toLowerCase()}`.replace(/\bai\b/, "AI").replace(/\bsaas\b/, "SaaS") : base[type];
}

export function analyseWithRules(description: string): Analysis {
  const text = description.trim();
  const evidence: Record<string, string> = {};
  const known = new Set<string>();
  const note = (key: string, hit: { index: number; length: number }) => { evidence[key] ??= quote(text, hit); };

  let projectType: ProjectType = "crud";
  for (const [type, re] of TYPE_PATTERNS) {
    const hit = find(text, re);
    if (hit && !hit.negated) { projectType = type; note("projectType", hit); known.add("projectType"); break; }
  }

  const platforms = new Set<Platform>();
  for (const [list, re] of PLATFORM_PATTERNS) {
    const hit = find(text, re);
    if (!hit || hit.negated) continue;
    // "Android mobile app" means Android alone, so the general mobile words only apply when neither platform is named.
    if (list.length === 2 && /\b(android|ios|iphone)\b/i.test(text)) continue;
    list.forEach((p) => platforms.add(p));
    note("platforms", hit); known.add("platforms");
  }
  if (!platforms.size) platforms.add("web");

  const excluded = new Set<Feature>();
  const features = new Set<Feature>();
  const contentOnly = ["portfolio", "landing", "blog"].includes(projectType);
  for (const [f, re] of FEATURE_PATTERNS) {
    const hit = find(text, re);
    if (!hit) continue;
    if (hit.negated) { excluded.add(f); continue; }
    // Words such as "photos" or "projects" on a portfolio describe content, not features that need a server.
    if (contentOnly && ["uploads", "catalog", "posts", "search", "reviews", "tenancy", "roles", "admin", "video", "content", "integrations", "reports"].includes(f) && !/\b(users?|visitors?|members?|customers?) (can|should|to)\b/i.test(text)) { if (f !== "content") continue; }
    features.add(f); note(f, hit);
  }
  for (const f of TYPE_FEATURES[projectType]) if (!excluded.has(f)) features.add(f);
  if (features.has("payouts") && !["marketplace", "education", "booking", "saas", "social"].includes(projectType)) features.delete("payouts");
  if (features.has("tracking") || features.has("orders")) features.add("auth");
  if (excluded.has("auth")) { features.delete("auth"); features.delete("roles"); }
  if (features.has("messaging")) features.add("realtime");
  if (!platforms.has("android") && !platforms.has("ios") && !evidence.push) features.delete("push");
  if (features.has("video-calls") && !/\b(recorded|upload\w* videos?|video (lessons?|library|streaming)|stream)\b/i.test(text)) features.delete("video");
  if (features.size) known.add("features");

  let region: Requirements["region"] = "global";
  for (const [r, re] of REGION_PATTERNS) {
    const hit = find(text, re);
    if (hit && !hit.negated) { region = r; note("region", hit); known.add("region"); break; }
  }

  let budget: Requirements["budget"] = "limited";
  const budgets: [Requirements["budget"], RegExp][] = [
    ["zero", /\b(no budget|zero budget|completely free|can(no|')t (pay|afford)|(don'?t|do not) have (any )?(money|budget)|for free|£0|\$0)\b/i],
    ["flexible", /\b(budget (is )?(flexible|not (a|an) (problem|issue))|well.?funded|(large|big|high) budget|money is no|funding|enterprise budget)\b/i],
    ["moderate", /\b((moderate|reasonable|decent|medium|modest) budget)\b/i],
    ["limited", /\b((limited|low|small|tight) budget|budget is (limited|low|small|tight)|cheap(ly)?|affordable|low.?cost|cost.?conscious|bootstrapp\w+|student project)\b/i],
  ];
  for (const [b, re] of budgets) { const m = text.match(re); if (m) { budget = b; note("budget", { index: m.index!, length: m[0].length }); known.add("budget"); break; } }

  let scale: Requirements["scale"] = contentOnly || projectType === "crud" ? "prototype" : "small";
  const users = text.match(/\b(\d[\d,.]*)\s*(k|m|thousand|million)?\+?\s*(?:monthly |daily |active |concurrent )*(users?|customers?|people|visitors?|members?|students?|downloads)\b/i);
  if (users) {
    const n = parseFloat(users[1]!.replace(/,/g, "")) * (/^(k|thousand)$/i.test(users[2] ?? "") ? 1e3 : /^(m|million)$/i.test(users[2] ?? "") ? 1e6 : 1);
    scale = n <= 100 ? "prototype" : n <= 2000 ? "small" : n <= 50000 ? "growing" : "large";
    note("scale", { index: users.index!, length: users[0].length }); known.add("scale");
  } else {
    const scales: [Requirements["scale"], RegExp][] = [
      ["large", /\b(millions of|hundreds of thousands|high traffic|large.?scale|massive|nation ?wide scale)\b/i],
      ["growing", /\b(thousands of|grow(ing)? (fast|quickly)|scale (up|quickly)|startup)\b/i],
      ["prototype", /\b(prototype|mvp to test|school project|final.?year project|hobby|just for me|personal use|proof of concept)\b/i],
      ["small", /\b(small (business|number|app|team)|local business|few hundred)\b/i],
    ];
    for (const [s, re] of scales) { const m = text.match(re); if (m) { scale = s; note("scale", { index: m.index!, length: m[0].length }); known.add("scale"); break; } }
  }

  const skills = new Set<Skill>();
  for (const [s, re] of SKILL_PATTERNS) { const hit = find(text, re); if (hit && !hit.negated) { skills.add(s); note("skills", hit); known.add("skills"); } }

  let experience: Requirements["experience"] = "intermediate";
  const exp = text.match(/\b(beginner|new to (coding|programming|development)|first (app|project|website)|learning to code|student)\b/i);
  const senior = text.match(/\b(experienced|senior|years of experience|our (engineering|development) team)\b/i);
  if (senior) { experience = "experienced"; note("experience", { index: senior.index!, length: senior[0].length }); known.add("experience"); }
  else if (exp) { experience = "beginner"; note("experience", { index: exp.index!, length: exp[0].length }); known.add("experience"); }

  let hosting: Requirements["hosting"] = "managed";
  const own = text.match(/\b(self.?host\w*|own (server|vps)|on.?premises?|vps)\b/i);
  if (own) { hosting = "selfhost"; note("hosting", { index: own.index!, length: own[0].length }); known.add("hosting"); }

  const compliance = new Set<Requirements["compliance"][number]>();
  if (features.has("auth")) compliance.add("personal");
  if (features.has("payments")) compliance.add("payments");
  if (projectType === "fintech") compliance.add("finance");
  if (projectType === "health") compliance.add("health");

  const roles = ROLE_WORDS.filter(([, re]) => { const h = find(text, re); return h && !h.negated; }).map(([r]) => r);
  for (const r of TYPE_ROLES[projectType] ?? []) if (roles.length < 6 && !roles.includes(r) && !(r === "Customer" && roles.length)) roles.push(r);
  if (!features.has("auth")) roles.length = 0;
  else if (!roles.length) roles.push("User");

  const first = text.split(/(?<=[.!?])\s/)[0] ?? text;
  return {
    requirements: {
      name: titleFrom(text, projectType, region), summary: (first.length > 280 ? first.slice(0, 277) + "..." : first), projectType,
      platforms: [...platforms], roles, features: (Object.keys(FEATURES) as Feature[]).filter((f) => features.has(f)),
      scale, budget, region, experience, skills: [...skills], compliance: [...compliance], hosting,
    },
    known: [...known], evidence, source: "rules",
  };
}
