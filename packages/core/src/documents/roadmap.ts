import { FEATURES, SLOTS, type Feature, type Pick, type Requirements, type RoadmapPhase, type RoadmapTask, type Slot, type Technology } from "../schema";

/** Working days for one developer who knows the tools. */
const EFFORT: Partial<Record<Feature, [number, number, string]>> = {
  roles: [1, 3, "Write down who may see and change each kind of record, then enforce it on the server and test the refusals"],
  catalog: [3, 6, "Create, edit, list and view items, with drafts and photos"],
  orders: [4, 8, "Cart, checkout and order states. Check stock and price on the server at the moment of purchase"],
  tracking: [2, 4, "Record each status change with a time, and show it as a timeline"],
  payouts: [3, 6, "Seller bank details, commission rules, payout records and a reconciliation report"],
  subscriptions: [3, 5, "Plans, upgrades, cancellations and failed payment handling"],
  booking: [3, 6, "Availability, time zones and protection against double booking"],
  reviews: [1, 2, "Allow a review only after a completed order or visit"],
  messaging: [3, 6, "Conversations, unread counts, blocking and reporting"],
  posts: [3, 6, "Posting, following, feed pages, reporting and moderation"],
  courses: [4, 8, "Lessons, progress, quizzes and certificates"],
  admin: [2, 5, "Search, edit and suspend records, with a log of who did what"],
  reports: [2, 4, "Agree the exact numbers first, then build charts and export"],
  offline: [3, 7, "Store changes on the device, sync later and decide who wins a conflict"],
  tenancy: [3, 6, "Attach every record to an organisation, add invitations and test that nothing leaks across"],
  audit: [1, 3, "Append-only log of sensitive actions that nobody can edit"],
  ledger: [6, 12, "Double-entry records in whole currency units, idempotent transfers and daily reconciliation"],
  integrations: [2, 5, "Wrap each outside service behind your own interface, with timeouts and retries"],
  content: [1, 2, "Page and article types, preview and publishing"],
};
const CONNECT: Partial<Record<Slot, [number, number, string]>> = {
  payments: [2, 4, "Use test mode. Trust only the signed webhook, never the page the customer returns to, and handle the same event arriving twice"],
  push: [1, 2, "Ask for permission at a moment that makes sense, and store one token per device"],
  email: [0.5, 1, "Verify your sending domain with SPF, DKIM and DMARC records before the first message"],
  sms: [0.5, 1, "Limit how often a number can request a code, because fraudsters abuse open SMS forms"],
  realtime: [1, 3, "Check permission before anyone joins a channel, and reload missed changes after a reconnect"],
  search: [1, 2, "Index only what users may see, and update it whenever a record changes"],
  maps: [1, 2, "Restrict the key to your own site and app"],
  ai: [2, 4, "Keep the key on the server, cap usage per person and plan for wrong or slow answers"],
  video: [2, 4, "Upload directly from the device and process in the background"],
  jobs: [1, 2, "Make each job safe to run twice, and alert when one keeps failing"],
  analytics: [0.5, 1, "Name the five or six events that show success before adding any code"],
  cms: [0.5, 2, "Model the content types before writing pages"],
};

/** Some first steps are done on a website, so they read as a sentence. */
export const isCommand = (s: string) => !/^[A-Z][a-z]/.test(s);

export function buildRoadmap(r: Requirements, picks: Pick[], byId: Record<string, Technology>): RoadmapPhase[] {
  const at = (s: Slot) => { const p = picks.find((x) => x.slot === s); return p ? byId[p.techId] : undefined; };
  const pace = { beginner: 2, intermediate: 1.3, experienced: 1 }[r.experience];
  const platform = at("backend")?.category === "baas";
  const days = (l: [number, number][]): [number, number] => [Math.max(1, Math.round(l.reduce((s, d) => s + d[0], 0) * pace)), Math.max(1, Math.round(l.reduce((s, d) => s + d[1], 0) * pace))];
  // Each command is shown once, at the first task that needs it. Sentences are not commands.
  const seen = new Set<string>();
  const first = (t: Technology) => { const c = t.quickstart[0]; if (!c || seen.has(c) || !isCommand(c)) return undefined; seen.add(c); return c; };
  const start = (s: Slot, title: string, detail: string): RoadmapTask[] => { const t = at(s); return t ? [{ title: `${title} ${t.name}`, detail, command: first(t), docs: t.docs }] : []; };
  const phases: RoadmapPhase[] = [];

  const clients = (["mobile", "web", "desktop"] as Slot[]).filter(at);
  phases.push({ title: "Foundations", goal: "An empty version of the project is online and updates itself.", days: days([[2, 4], ...clients.map((): [number, number] => [1, 2])]), tasks: [
    ...start("vcs", "Create the repository on", "Protect the main branch and keep secrets out of the code from the first commit"),
    ...clients.flatMap((c) => start(c, `Set up the ${SLOTS[c].toLowerCase()} with`, "Add formatting, type checks and one automated test")),
    ...(at("backend") && at("backend")!.id !== "nextjs-api" ? start("backend", "Set up", platform ? "Create one project for development and one for production" : "Add a health check, configuration from the environment and structured logs") : []),
    ...start("hosting", "Connect", "Publish the empty site so that deployment problems show up now"),
    ...start("server", "Deploy the backend to", "Publish the empty backend and confirm the health check"),
    ...start("monitoring", "Add", "Trigger a test error and confirm that you are told about it"),
  ] });

  if (at("database") || at("auth")) phases.push({ title: "Data and access", goal: "People can sign in and only see what they should.", days: days([[at("database") ? 2 : 0, at("database") ? 4 : 0], [at("auth") ? 1 : 0, at("auth") ? (platform ? 2 : 4) : 0], ...(r.features.includes("roles") ? [EFFORT.roles!.slice(0, 2) as [number, number]] : [])]), tasks: [
    ...start("database", "Model the data in", "Create the tables from the database design, with migrations and sample data"),
    ...start("auth", "Add sign-in with", "Cover registration, email confirmation, password reset and sign-out everywhere"),
    ...(r.features.includes("roles") ? [{ title: "Enforce roles", detail: EFFORT.roles![2] }] : []),
    ...start("storage", "Set up uploads with", "Limit file type and size on the server, and keep private files private"),
  ] });

  const feats = r.features.filter((f) => EFFORT[f] && f !== "roles");
  if (feats.length) phases.push({ title: "Core features", goal: `The main journey works from start to finish${r.roles.length > 1 ? ` for each role (${r.roles.join(", ")})` : ""}.`, days: days(feats.map((f) => EFFORT[f]!.slice(0, 2) as [number, number])), tasks: feats.map((f) => ({ title: FEATURES[f], detail: EFFORT[f]![2] })) });
  else if (!at("backend")) phases.push({ title: "Pages", goal: "Every page has its real content.", days: days([[2, 5]]), tasks: [{ title: "Build the pages", detail: "Write the real words first, then design around them" }, { title: "Prepare for sharing", detail: "Page titles, descriptions, preview images and a sitemap" }, ...start("cms", "Organise content in", CONNECT.cms![2]), ...start("analytics", "Add", CONNECT.analytics![2])] });

  const links = picks.filter((p) => CONNECT[p.slot] && (at("backend") || !["cms", "analytics"].includes(p.slot)));
  if (links.length) phases.push({ title: "Connect services", goal: "Each outside service works in test mode, including when it fails.", days: days(links.map((p) => CONNECT[p.slot]!.slice(0, 2) as [number, number])), tasks: links.map((p) => ({ title: `${SLOTS[p.slot]}: ${byId[p.techId]!.name}`, detail: CONNECT[p.slot]![2], command: first(byId[p.techId]!), docs: byId[p.techId]!.docs })) });

  const strict = r.compliance.includes("finance") || r.compliance.includes("health");
  phases.push({ title: "Launch", goal: "Real people use it, and you can recover from a mistake.", days: days([[at("backend") ? 4 : 1, at("backend") ? 8 : 2], ...(at("mobile") ? [[3, 7] as [number, number]] : []), ...(strict ? [[10, 25] as [number, number]] : [])]), tasks: [
    ...(at("backend") ? [{ title: "Test the main journey automatically", detail: "One test per role that follows the most important path" }, { title: "Practise a restore", detail: "Restore a backup into an empty project. A backup you have not restored is only a hope" }] : []),
    { title: "Check on a slow phone", detail: "Use a mid-range Android phone on mobile data, and use the keyboard alone on the web" },
    ...(at("mobile") ? [{ title: "Submit to the app stores", detail: "Prepare privacy answers, screenshots and a test account. Allow a week for the first review" }] : []),
    ...(r.compliance.length ? [{ title: "Publish privacy information", detail: strict ? "Have a specialist review the rules that apply before you take real data. This plan is not legal advice" : "Say what you collect, why, and how to delete an account" }] : []),
    { title: "Set spending limits", detail: "Add a budget alert at every provider that charges by use" },
  ] });
  phases.push({ title: "Grow", goal: "Changes are based on what people do and what it costs.", days: [0, 0], tasks: [
    { title: "Review costs monthly", detail: "Compare the bills with the estimate and update the usage figures in this plan" },
    { title: "Move one part at a time", detail: "Swap a free service for its paid option only when you reach its limit" },
    { title: "Recheck prices", detail: "Providers change plans often. Regenerate this plan before a large commitment" },
  ] });
  return phases;
}

export const totalDays = (p: RoadmapPhase[]): [number, number] => [p.reduce((s, x) => s + x.days[0], 0), p.reduce((s, x) => s + x.days[1], 0)];
