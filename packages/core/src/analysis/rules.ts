import { FEATURES, type Analysis, type Feature, type Platform, type ProjectType, type Requirements, type Skill } from "../schema";

/** Reads a project description with word patterns. It needs no AI service and gives the same answer every time. */

const TYPE_PATTERNS: [ProjectType, RegExp][] = [
  ["api", /\b((rest|public|graphql|json|web) api|apis? (that|for|to|which)\b)/i],
  // Software for one company's own people is an internal tool, whatever it manages.
  ["dashboard", /\b(internal (tool|app|system|crm|data|dashboard|admin|portal)|for (our|my) (own )?(sales |support |operations )?(team|staff|analysts|employees|warehouse|office)|erp|school (management|system|portal)|inventory (system|app|management|tracker)|stock (control|management|system)|(attendance|payroll|hr|library|fleet|logistics|warehouse|student records?|voting) (\w+ )?(system|software)|point of sale|pos (system|app)|(library|fleet|warehouse) management)\b/i],
  ["fintech", /\b(banking|bank (app|application|platform|system)|fintech|digital wallet|e-?wallet|mobile wallet|wallet app|money transfer|remittance|lending|loan (app|platform|management)|trading platform|insurance platform|payment gateway|neobank|savings app)\b/i],
  ["health", /\b(health ?care|hospital|clinic|patients?|telemedicine|medical records?|pharmacy)\b/i],
  ["marketplace", /\b(market ?place|multi-?vendor|vendors? can|sellers? (can|register|upload)|buyers and sellers|peer.to.peer (rental|selling)|gig platform|freelanc\w+ platform|ride.?(hailing|sharing)|(food|grocery|parcel) delivery|delivery app|like (uber|bolt|airbnb|etsy|jumia|amazon|fiverr))\b/i],
  ["listings", /\b(real estate|property (listings?|site|website|portal)|(job|classifieds?) (board|site|website|portal)|job listings?|classifieds|listings? (site|website|platform)|directory)\b/i],
  ["social", /\b(social (network|media|app|platform)|followers|news ?feed|dating app|(short )?video (sharing )?app|like (instagram|twitter|tiktok|facebook|tinder|snapchat))\b/i],
  ["education", /\b(e-?learning|learning (platform|management)|\blms\b|online courses?|courses? (platform|site|website)|online school|students? (can|and teachers)|tutoring|quiz app)\b/i],
  ["booking", /\b(booking|appointments?|reservations?|scheduling (app|system|platform)|salon|hotel|gym|(car|equipment|room|hall|dress|bike) (rental|hire)|book (a |their )?(cars?|classes|class|rooms?|tables?|sessions?|slots?|trips?))\b/i],
  ["ai", /\b(ai (\w+ )?(app|assistant|tool|writer|generator|chatbot|platform|agent)|chatbot|gpt|llm|generate (images|text|content) (with|using) ai|ai.powered)\b/i],
  ["ecommerce", /\b(e-?commerce|online (store|shop)|web ?shop|sell(s|ing)? (my|our|products|clothes|shoes|handmade)|shopping cart|storefront|ticketing|(buy|sell) tickets)\b/i],
  ["saas", /\b(saas|software as a service|multi-?tenant|subscription (software|platform)|crm|invoicing|project management|companies can (sign|register)|b2b)\b/i],
  ["chat", /\b(chat app|messaging app|messenger|like whatsapp|like slack)\b/i],
  ["community", /\b(community|forum|discussion board|membership site|events? platform|(where|for) (people|users|members|anyone|everyone) (to |can )?(post|share)|sharing (site|website|platform|app))\b/i],
  ["dashboard", /\b(dashboard|internal tool|admin (tool|system)|inventory|reporting tool|back ?office|management system)\b/i],
  ["portfolio", /\b(portfolio|personal (web)?site|cv site|resume site)\b/i],
  ["blog", /\b(blog|magazine|news (site|website)|documentation site|content site|(website|site) for (my|our|a|the) (local )?(church|mosque|charity|school|club|ngo|non-?profit))\b/i],
  ["landing", /\b(landing page|one.page site|brochure site|company website|business website|(website|site) for (my|our|a) ([\w-]+ ){0,2}(firm|company|business|agency|practice|studio|restaurant|caf[eé]|bakery|shop|hotel|salon|barber\w*|wedding)(?! where| that)|(wedding|event|party) (\w+ )?(website|site|page)|marketing site|coming soon)\b/i],
  ["dashboard", /\bmanagement (system|software|platform)\b/i],
  ["crud", /\b(to-?do|calculator|converter|game|puzzle|notes? app|tracker|crud|simple app|record keeping|recipe app|expense|donation platform|surveys?|management app)\b/i],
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
  ["roles", /\b(roles?|permissions?|admins?|moderators?|staff|managers?|editors|access control|sellers?|vendors?|teachers?)\b/i],
  ["catalog", /\b(products?|catalogu?e?|listings?|inventory|stock|menu items?|properties|post (houses|jobs|properties|cars))\b/i],
  ["orders", /\b(orders?|cart|checkout|purchas\w+|buy)\b/i],
  ["tracking", /\b(track (their |my |the )?(orders?|deliver\w+|shipments?|packages?|drivers?|riders?)|(orders?|riders?|drivers?|couriers?|deliver\w+) (are )?track(ed|ing)|(trucks?|vehicles?|drivers?|shipments?|fleet)[^.]{0,40}(gps|track\w*)|delivered|deliver(y|ies)|couriers?|shipping)\b/i],
  ["payments", /\b(pay(ing|ments?|s)?|checkout|purchas(e|es|ing)|buy|tickets?|(credit|debit|bank) cards?|collect (rent|fees?|dues)|billing|stripe|paystack|flutterwave|razorpay|mobile money|donat(e|ions?)|sell(s|ing)?)\b/i],
  ["payouts", /\b(payouts?|receive payments?|pay (the )?(sellers?|vendors?|drivers?|hosts?|instructors?)|commission|withdraw\w*|split payments?)\b/i],
  ["subscriptions", /\b(subscriptions?|monthly (plans?|membership|fee)|(pay|charged?|billed) (every month|monthly)|subscribe|recurring|membership fees?|pricing plans?)\b/i],
  ["booking", /\b(book(ing|ings)?|appointments?|reserv\w+|availability|time ?slots?)\b/i],
  ["reviews", /\b(reviews?|ratings?|testimonials?)\b/i],
  ["uploads", /\b(upload\w*|prescriptions?|photos?|images?|pictures?|attachments?|documents?|files?|cvs?|r[eé]sum[eé]s?)\b/i],
  ["video-calls", /\b(video (calls?|chat|consultations?|conferenc\w+)|voice calls?|live (video |online )?(classes|lessons|sessions|tutoring)|telemedicine)\b/i],
  ["video", /\b((?<!live )videos?|streaming|live ?streams?|reels)\b/i],
  ["messaging", /\b(chat(?!bot)|messag(e|es|ing)|inbox|direct messages?|dms?)\b/i],
  ["realtime", /\b(real.?time|multiplayer|live (updates?|tracking|location|scores?|dashboard|data|results|chat|collaborat\w+|\w+ readings?)|track(ed|ing)? live|instant(ly)? (updat|notif)\w*|updat\w+ instantly|collaborat(e|ion|ive) (editing|live))\b/i],
  ["push", /\b(push notifications?|notif(y|ied|ications?)|alerts?|reminders?)\b/i],
  ["email", /\b(e-?mails?|newsletter|confirmation messages?|contact form|rsvp)\b/i],
  ["sms", /\b(sms|text messages?|otp|phone (verification|number))\b/i],
  ["search", /\b(search\w*|filter\w*|browse|discover)\b/i],
  ["maps", /\b(maps?|gps|locations?|nearby|directions)\b/i],
  ["ai", /\b(ai|artificial intelligence|machine learning|chatbot|gpt|llm|recommendation engine|summari[sz]e)\b/i],
  ["admin", /\b(admins?( panel| dashboard)?|back ?office|moderat(e|ors?|ion)|manage (users|content|orders|products))\b/i],
  ["analytics", /\b(analytics|user behaviou?r|track usage|metrics)\b/i],
  ["reports", /\b(reports?|charts?|graphs?|statistics|dashboards?|export|(see|view) (their )?results|grades)\b/i],
  ["posts", /\b((news|activity|social) ?feeds?|feeds|follow(ers|ing| each other)|follow (people|users|friends|other)|likes and|comments?|forum|(create|write|share|publish|user) posts?|posts and (comments|likes|photos|videos))\b/i],
  ["courses", /\b(courses?|lessons?|certificates?|curriculum|online classes)\b/i],
  ["content", /\b(blog|articles?|cms|content|news|sermons?|events page|pages? (i|we|they) can edit)\b/i],
  ["offline", /\b(offline|(without|no) (an )?internet|poor (internet|connect\w+)|low connectivity)\b/i],
  ["jobs", /\b(scheduled (jobs?|tasks?|reports?|emails?|messages?)|background (jobs?|tasks?|work)|cron|(send|generate|update|import|sync|run|charge)\w* [^.,]{0,30}(every|each) (hour|day|night|week|month)|automat(ed|ically)|import (data|csv))\b/i],
  ["tenancy", /\b(multi-?tenant|organi[sz]ations?|workspaces?|each (company|business|client|school)|companies can|(with|for|their|multiple|invite) teams?)\b/i],
  ["audit", /\b(audit\w*|compliance|activity logs?|traceab\w+)\b/i],
  ["ledger", /\b(wallets?|balances?|ledger|transfers?|transactions?|deposits?|loans?|savings|accounting|bookkeeping)\b/i],
  ["integrations", /\b(integrat\w+|third.?party|connect to|api of|webhooks?|sync with|quickbooks|zapier|salesforce)\b/i],
];

/** Features a kind of project nearly always needs even when the description leaves them out. */
export const TYPE_FEATURES: Record<ProjectType, Feature[]> = {
  portfolio: [], landing: [], blog: ["content"], crud: [], api: [],
  booking: ["auth", "booking", "email", "push", "admin"],
  listings: ["auth", "roles", "catalog", "uploads", "search", "email", "admin"],
  dashboard: ["auth", "roles", "reports"],
  ecommerce: ["auth", "catalog", "orders", "payments", "uploads", "email", "search", "admin"],
  community: ["auth", "posts", "uploads", "email", "admin"],
  education: ["auth", "roles", "courses", "uploads", "email", "admin"],
  marketplace: ["auth", "roles", "catalog", "orders", "payments", "payouts", "uploads", "push", "email", "search", "admin"],
  social: ["auth", "posts", "uploads", "messaging", "realtime", "push", "search", "admin"],
  chat: ["auth", "messaging", "realtime", "push", "uploads"],
  saas: ["auth", "roles", "tenancy", "subscriptions", "payments", "email", "admin", "analytics"],
  ai: ["auth", "ai"],
  health: ["auth", "roles", "uploads", "audit", "email", "admin"],
  fintech: ["auth", "roles", "ledger", "payments", "audit", "sms", "email", "push", "jobs", "admin"],
};

const TYPE_ROLES: Partial<Record<ProjectType, string[]>> = {
  listings: ["Visitor", "Poster", "Administrator"], marketplace: ["Customer", "Seller", "Administrator"], ecommerce: ["Customer", "Administrator"], booking: ["Customer", "Staff", "Administrator"],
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
  ["UK", /\b(uk|manchester|birmingham|united kingdom|british|britain|england|london|scotland|wales)\b/i], ["US", /(?<![Ll]atin |[Ss]outh )\b(USA?|U\.S\.A?|[Uu]nited [Ss]tates|[Aa]merican?|usa)\b/], ["CA", /\b(canada|canadian|toronto)\b/i],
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

const NEGATION = /\b(no|not|without|don'?t (need|want|have)|do not (need|want)|doesn'?t (need|have)|does not need|can'?t|cannot|excluding|except|never|skip)\b[^.;!?\n]{0,40}$/i;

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

/** Words that mean something is saved, so there has to be somewhere to save it and someone it belongs to. */
const KEEPS = /\b(users?|people|friends|members?|customers?|clients?|staff|students?|volunteers?|tenants?|farmers|track\w*|manag\w+|sav(e|es|ing)|record\w*|histor(y|ies)|submit|create|to-?do|notes?|lists?|leaderboard|vot(e|es|ing)|favou?rites?|sync)\b/i;
const NO_ACCOUNT = /\b(calculator|converter|countdown|timer)\b/i;

/** Names people recognise, for kinds of project that are more specific than the list of types. */
const TITLES: [string, RegExp][] = [
  ["School system", /\bschool (management|system|portal)\b/i], ["Hospital system", /\bhospital\b/i], ["Inventory system", /\b(inventory|stock (control|management))\b/i], ["Food delivery app", /\bfood delivery\b/i], ["Ride-hailing app", /\bride.?(hailing|sharing)\b/i],
  ["Job board", /\bjob (board|site|portal|listings?)\b/i], ["Property site", /\b(real estate|property (listings?|site|website|portal))\b/i], ["Ticketing site", /\bticketing\b/i], ["Dating app", /\bdating app\b/i], ["Gym app", /\bgym\b/i], ["Church website", /\bchurch\b/i], ["Hotel booking", /\bhotel\b/i],
  ["CRM", /\bcrm\b/i], ["ERP", /\berp\b/i], ["Expense tracker", /\bexpenses?\b/i], ["Fitness tracker", /\bfitness\b/i], ["Survey tool", /\bsurveys?\b/i], ["News site", /\bnews (site|website)\b/i], ["To-do app", /\bto-?do\b/i], ["Telemedicine platform", /\btelemedicine\b/i], ["Sensor dashboard", /\bsensors?\b/i],
  ["Point of sale", /\bpoint of sale\b/i], ["Attendance system", /\battendance system\b/i], ["Library system", /\blibrary (management )?system\b/i], ["Car rental", /\bcar (rental|hire)\b/i], ["Donation platform", /\bdonation platform\b/i], ["Pharmacy app", /\bpharmacy\b/i], ["Estate management", /\bestate management\b/i], ["Wedding site", /\bwedding\b/i], ["Calculator", /\bcalculator\b/i], ["Voting system", /\bvoting system\b/i], ["Tutoring platform", /\btutoring\b/i], ["Fleet system", /\b(fleet|logistics)\b/i],
];

function titleFrom(text: string, type: ProjectType, region: Requirements["region"], platforms: Set<Platform>): string {
  const named = text.match(/\b(?:called|named)\s+["“']?([A-Z][\w-]*(?:\s[A-Z][\w-]*){0,2})/);
  if (named?.[1]) return named[1];
  const kind = TITLES.find(([, re]) => find(text, re)?.negated === false)?.[0];
  const base: Record<ProjectType, string> = { portfolio: "Portfolio site", landing: "Landing page", blog: "Content site", listings: "Listings site", api: "Developer API", crud: "Web app", booking: "Booking system", dashboard: "Internal dashboard", ecommerce: "Online store", community: "Community platform", education: "Learning platform", marketplace: "Marketplace", social: "Social app", chat: "Messaging app", saas: "SaaS platform", ai: "AI app", health: "Healthcare app", fintech: "Financial platform" };
  const place: Partial<Record<Requirements["region"], string>> = { NG: "Nigeria", GH: "Ghana", KE: "Kenya", ZA: "South Africa", UK: "UK", US: "US", CA: "Canada", IN: "India" };
  const title = kind ?? (type !== "crud" || platforms.has("web") ? base[type] : platforms.has("desktop") ? "Desktop app" : "Mobile app");
  return place[region] ? `${place[region]} ${title.charAt(0).toLowerCase()}${title.slice(1)}`.replace(/\baI\b/, "AI").replace(/\bsaaS\b/, "SaaS").replace(/\beRP\b/, "ERP").replace(/\bcRM\b/, "CRM") : title;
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
  // "An app like Uber" means a phone app. The question is still asked, because this is a guess from one word.
  const phoneTypes: ProjectType[] = ["marketplace", "social", "chat", "booking", "crud", "community", "education", "health", "ecommerce", "listings"];
  const app = /(?<!\b(?:web|desktop|internal|simple web)[ -])\bapp\b|\blike (uber|bolt|tiktok|instagram|whatsapp|tinder|snapchat)\b/i.exec(text);
  const offline = find(text, /\b(offline|without (an )?internet|no internet)\b/i);
  if (!platforms.size && app && phoneTypes.includes(projectType)) { platforms.add("android"); platforms.add("ios"); note("platforms", { index: app.index, length: app[0].length }); }
  // A program for a shop counter or an office that must work with no internet has to be installed.
  if (!platforms.size && offline) { platforms.add("desktop"); note("platforms", offline); }
  if (!platforms.size) platforms.add("web");

  const excluded = new Set<Feature>();
  const features = new Set<Feature>();
  const contentOnly = ["portfolio", "landing", "blog"].includes(projectType);
  for (const [f, re] of FEATURE_PATTERNS) {
    const hit = find(text, re);
    if (!hit) continue;
    if (hit.negated) { excluded.add(f); continue; }
    // Words such as "photos" or "projects" on a portfolio describe content, not features that need a server.
    if (contentOnly && f === "roles" && /\b(editors|writers|authors)\b/i.test(text)) { features.add(f); note(f, hit); continue; }
    if (contentOnly && ["uploads", "booking", "orders", "catalog", "posts", "search", "reviews", "tenancy", "roles", "admin", "video", "content", "integrations", "reports"].includes(f) && !/\b(users?|visitors?|members?|customers?) (can|should|to)\b/i.test(text)) { if (f !== "content") continue; }
    features.add(f); note(f, hit);
  }
  // An offline program on one computer needs no accounts unless the description asks for them.
  const alone = !!offline && platforms.size === 1 && platforms.has("desktop") && !features.has("auth");
  for (const f of TYPE_FEATURES[projectType]) if (!excluded.has(f) && !(alone && ["auth", "roles", "admin"].includes(f))) features.add(f);
  // A small tool needs accounts only when it keeps something for each person. A calculator or a converter does not.
  if (projectType === "crud" && !excluded.has("auth") && !alone && (features.size > 0 || KEEPS.test(text)) && !(features.size === 1 && features.has("offline") && !KEEPS.test(text)) && !NO_ACCOUNT.test(text)) features.add("auth");
  // In an internal tool, purchases and sales are records to keep. Money is only taken when someone is said to pay.
  if (projectType === "dashboard" && features.has("payments") && !/\b(pay(ing|ments?|s)? (\w+ )?(online|fees?|by card)|fees? online|checkout|(credit|debit) cards?|stripe|paystack|flutterwave|mobile money)\b/i.test(text)) { features.delete("payments"); delete evidence.payments; }
  if (projectType === "api") for (const f of ["auth", "reports", "content", "catalog"] as const) if (!/\b(log ?in|sign ?(in|up)|accounts?)\b/i.test(text)) features.delete(f);
  if (features.has("payouts") && !["marketplace", "education", "booking", "saas", "social"].includes(projectType)) features.delete("payouts");
  if (!contentOnly && !alone && (features.has("tracking") || features.has("orders"))) features.add("auth");
  if (features.has("subscriptions") && !excluded.has("payments")) features.add("payments");
  if (features.has("tracking") && features.has("maps")) features.add("realtime");
  if (excluded.has("auth")) { features.delete("auth"); features.delete("roles"); }
  if (features.has("messaging")) features.add("realtime");
  // On a website, a reminder or an alert is an email unless the description asks for push notifications.
  if (!platforms.has("android") && !platforms.has("ios") && features.has("push") && !/\b(push|browser) notifications?\b/i.test(text)) {
    features.delete("push");
    if (evidence.push && !alone && !excluded.has("email")) { features.add("email"); evidence.email ??= evidence.push; }
    delete evidence.push;
  }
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
    ["flexible", /\b(budget (is )?(flexible|not (a|an) (problem|issue))|(well.?|venture.?)funded|(large|big|high) budget|money is no|enterprise budget)\b/i],
    ["moderate", /\b((moderate|reasonable|decent|medium|modest) budget|(?<!(self|un|not|crowd)[- ]?)funded (startup|company|project)|raised (money|funding|a round)|seed round|investors)\b/i],
    ["limited", /\b((limited|low|small|tight) budget|budget is (limited|low|small|tight)|cheap(ly)?|affordable|low.?cost|cost.?conscious|bootstrapp\w+|student project)\b/i],
  ];
  for (const [b, re] of budgets) { const m = text.match(re); if (m) { budget = b; note("budget", { index: m.index!, length: m[0].length }); known.add("budget"); break; } }

  let scale: Requirements["scale"] = ["portfolio", "landing"].includes(projectType) ? "prototype" : "small";
  const users = text.match(/\b(\d[\d,.]*)\s*(k|m|thousand|million)?\+?\s*(?:monthly |daily |active |concurrent )*(users?|customers?|people|visitors?|members?|students?|employees|staff|patients|readers|subscribers|players|downloads)\b/i);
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
  const exp = text.match(/\b(beginner|new to (coding|programming|development)|first (app|project|website)|learning to code|(i.?m|i am|as) a (\w+ )?student|student project)\b/i);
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
      name: titleFrom(text, projectType, region, platforms), summary: (first.length > 280 ? first.slice(0, 277) + "..." : first), projectType,
      platforms: [...platforms], roles, features: (Object.keys(FEATURES) as Feature[]).filter((f) => features.has(f)),
      scale, budget, region, experience, skills: [...skills], compliance: [...compliance], hosting,
    },
    known: [...known], evidence, source: "rules",
  };
}
