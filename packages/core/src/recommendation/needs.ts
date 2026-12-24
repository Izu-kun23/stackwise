import type { NeedTag } from "../knowledge/needs";
import { REGIONS, type Component, type Need, type Requirements, type Tier } from "../schema";

const CONTENT = ["portfolio", "landing", "blog"];

/** An offline app for one person or one computer needs no server at all: its records stay on the device. */
export const isLocal = (r: Requirements) => r.features.includes("offline") && !r.platforms.includes("web")
  && !r.features.some((f) => ["auth", "payments", "orders", "messaging", "realtime", "email", "sms", "push", "ai", "tenancy", "integrations"].includes(f));

/** Turns requirements into weighted needs, each with the reason it exists. Technologies are matched against these. */
export function deriveNeeds(r: Requirements): Need[] {
  const needs: Need[] = [];
  const add = (tag: NeedTag, weight: number, because: string) => needs.push({ tag, weight, because });
  const has = (...f: Requirements["features"]) => f.some((x) => r.features.includes(x));
  const phone = r.platforms.includes("android") || r.platforms.includes("ios");
  const web = r.platforms.includes("web");
  const content = CONTENT.includes(r.projectType);
  const african = ["NG", "GH", "KE", "ZA", "AF"].includes(r.region);

  if (web && content) { add("content-site", 3, "the project is mostly content"); if (!has("auth")) add("static", 3, "nobody signs in, so pages can be prepared in advance"); }
  if (web && (content || has("catalog", "content", "posts", "courses"))) add("seo", content ? 2 : 3, "people need to find its pages through search and shared links");
  if (web && !content) add("interactive-app", 2, "people sign in and work with live screens");
  else if (!web && has("admin")) add("interactive-app", 2, "staff work with live screens in the admin panel");
  if (web && !phone && !content) add("bundled-backend", 1, "there is only a web client to serve");
  if (r.platforms.includes("android") && r.platforms.includes("ios")) add("cross-platform-mobile", 4, "it must run on both Android and iOS");
  else if (phone) add("native-mobile", 1, "it targets a single phone platform");
  if (web && content && has("email")) add("forms", 4, "visitors send messages through a contact form");
  if (phone && (web || has("admin"))) add("shared-code", 2, "there is a phone app and a website to keep in step");
  if (has("offline")) add("offline", 3, "it has to keep working without a connection");

  if (has("orders", "booking", "tenancy", "courses", "ledger", "payouts", "reports", "posts")) add("relational", 3, "its records are closely linked to each other");
  else if (has("auth")) add("relational", 1, "it stores accounts and the records that belong to them");
  if (has("ledger")) add("transactions", 5, "money must never be lost or counted twice");
  else if (has("orders", "payouts", "booking")) add("transactions", 2, "orders, stock and payments have to change together");
  if (has("realtime", "messaging")) add("realtime", 3, "people expect updates without refreshing");

  const ruleCount = ["orders", "payments", "payouts", "roles", "tenancy", "ledger", "subscriptions", "tracking", "audit", "booking"].filter((f) => r.features.includes(f as never)).length;
  if (ruleCount >= 4) add("business-logic", ruleCount >= 6 || has("ledger") ? 4 : 3, "it has many rules around orders, money and permissions");
  else if (ruleCount) add("simple-server", 2, "its server rules are modest");
  if (r.projectType === "api") add("api", 4, "other developers call it from their own software");
  if (has("roles", "admin")) add("roles", 2, "different people may do different things");
  if (has("tenancy")) add("tenancy", 3, "each customer organisation must be kept separate");
  if (has("tenancy") && r.scale === "large" || r.projectType === "fintech" || r.projectType === "health") add("enterprise-auth", 2, "larger organisations will ask for company sign-on");
  if (has("admin")) add("admin", 1, "staff need to manage records");

  if (has("uploads")) add("uploads", 2, "people upload files");
  if (has("catalog", "posts")) add("image-delivery", 2, "photos are a large part of each screen");
  if (has("video")) add("large-files", 3, "it stores and streams video");
  if (has("ai")) add("ai", 3, "it includes AI features");
  if (has("jobs", "ledger", "subscriptions")) add("background-jobs", 2, "some work runs on a schedule or after the response");
  if (has("search")) add("full-text", 2, "people search and filter");
  if (has("maps")) add("maps", 2, "it shows places");
  if (has("subscriptions")) add("recurring-billing", 3, "it charges customers regularly");
  if (has("payouts")) add("payouts", 4, "sellers or partners are paid through it");
  if (has("analytics")) add("product-usage", 2, "you want to see how people use it");
  if (african) add("africa", 4, `most customers are in ${r.region === "AF" ? "Africa" : REGIONS[r.region]}`);
  if (["UK", "EU", "US", "CA"].includes(r.region)) add("europe-us", 3, `most customers are in ${r.region === "UK" || r.region === "US" || r.region === "EU" ? "the " : ""}${REGIONS[r.region]}`);
  else if (r.region === "global") add("europe-us", 1, "customers may come from many countries");

  if (r.region === "IN") add("india", 4, "most customers are in India");
  if (has("video-calls")) add("video-calls", 5, "people talk to each other live");
  if (has("content") && has("roles")) add("editors", 4, "several people write and publish");

  if (r.hosting === "selfhost") add("self-host", 4, "you are happy to run your own server");
  else add("low-ops", r.hosting === "managed" ? 3 : 2, r.experience === "beginner" ? "you should not have to look after servers while learning" : "time is better spent on the product than on servers");
  if (r.experience === "beginner" || r.scale === "prototype") add("quick-start", 3, r.experience === "beginner" ? "you are early in your experience" : "the first goal is a working version");
  else if (r.scale === "small") add("quick-start", 1, "an early working version matters");
  if (r.scale === "growing") add("scale", 1, "traffic is expected to grow");
  if (r.scale === "large") add("scale", 4, "it must serve a large audience");
  if (r.compliance.includes("finance") || r.compliance.includes("health")) add("compliance", 5, r.compliance.includes("finance") ? "financial rules require strict controls and records" : "health records require strict controls");
  if (r.experience === "experienced") add("team", 1, "a team will be reviewing changes");
  return needs;
}

/**
 * Money changes what matters. A paid host looks after servers, so upkeep counts for less at the paid level,
 * and the control that a real backend gives over rules and money counts for more.
 */
export function needsForTier(needs: Need[], tier: Tier): Need[] {
  if (tier !== "paid") return needs;
  const factor: Partial<Record<string, number>> = { "low-ops": 0.5, "quick-start": 0.5, "business-logic": 1.75, transactions: 1.5, compliance: 1.5, scale: 1.5 };
  return needs.map((n) => ({ ...n, weight: n.weight * (factor[n.tag] ?? 1) }));
}

/** The parts this project needs. The backend and its host are decided later, once a backend is chosen. */
export function requiredComponents(r: Requirements): Component[] {
  const out: Component[] = [];
  const has = (...f: Requirements["features"]) => f.some((x) => r.features.includes(x));
  const add = (slot: Component["slot"], because: string, optional = false) => out.push({ slot, because, optional });
  const phone = r.platforms.includes("android") || r.platforms.includes("ios");
  const web = r.platforms.includes("web");
  const local = isLocal(r), content = CONTENT.includes(r.projectType);
  const serverFeatures = r.features.filter((f) => !["content", "analytics", "video", "maps", "search", "offline", ...(content ? ["email", "roles", "admin"] : [])].includes(f));
  // A content site with a contact form does not need a backend: the host or a form service can take the message.
  const server = !local && (r.projectType === "api" || serverFeatures.length > 0);

  if (phone) add("mobile", r.platforms.includes("android") && r.platforms.includes("ios") ? "It runs on Android and iOS" : `It runs on ${r.platforms.includes("ios") ? "iOS" : "Android"}`);
  if (web && r.projectType !== "api") add("web", "People use it in a browser");
  else if (!local && has("admin")) add("web", "Staff need a small web panel to manage the app");
  if (r.platforms.includes("desktop")) add("desktop", "It is installed on a computer");
  if (server) add("backend", "Rules, permissions and integrations must run on a server");
  if (local) add("database", "Records are kept on the device");
  if (server && r.projectType === "api") add("database", "Keys, limits and results have to be stored");
  else if (server && (has("auth", "catalog", "orders", "booking", "posts", "courses", "tenancy", "ledger", "reports") || phone)) add("database", "Records have to be stored and linked");
  if (has("auth")) add("auth", "People sign in");
  if (!local && (has("video") || (has("uploads", "catalog") && r.hosting !== "selfhost"))) add("storage", has("catalog") ? "Photos and documents need a home outside the database" : "Uploaded files need a home outside the database");
  if (has("payments", "subscriptions")) add("payments", "Customers pay through it");
  if (has("push") && phone) add("push", "It alerts people when the app is closed");
  if (has("email") && server) add("email", "It sends confirmations and account messages");
  if (has("sms")) add("sms", "It sends codes or alerts by text message");
  if (has("realtime", "messaging")) add("realtime", "Screens update while people watch");
  if (!local && has("search") && has("catalog", "posts", "courses", "content")) add("search", "People look for items by name and filter");
  if (has("maps")) add("maps", "It shows places or routes");
  if (has("ai")) add("ai", "It includes AI features");
  if (has("video", "video-calls")) add("video", has("video-calls") ? "People talk by voice or video" : "It streams video");
  if (server && has("jobs", "ledger", "subscriptions")) add("jobs", "Some work happens on a schedule or in the background");
  if (has("content") && web) add("cms", "Content changes without touching the code");
  if ((web && r.projectType !== "api") || (!web && !local && has("admin"))) add("hosting", "The website needs an address and a server near visitors");
  if (server) add("monitoring", "You need to hear about errors before customers report them");
  if (has("analytics") || (web && CONTENT.includes(r.projectType))) add("analytics", "You want to see what people use", true);
  add("vcs", "Every change should be recorded and reversible");
  return out;
}
