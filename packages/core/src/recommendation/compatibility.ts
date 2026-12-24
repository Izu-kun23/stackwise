import { SLOTS, type CompatCheck, type Slot, type Technology } from "../schema";

type Rule = [string, string, CompatCheck["level"], string];

/** Facts about particular pairs that the general rules below cannot work out. Order within a pair does not matter. */
const PAIRS: Rule[] = [
  ["nextjs", "vercel", "native", "Built by the same company; every Next.js feature works without setup"],
  ["nextjs", "cloudflare", "works", "Runs through the OpenNext adapter; test image handling and caching before launch"],
  ["nextjs-api", "cloudflare", "works", "Server functions run in a restricted environment, so check that each library supports it"],
  ["nextjs", "netlify", "good", "Supported through Netlify's own adapter"],
  ["react-native", "expo-push", "native", "Part of the same toolkit"],
  ["flutter", "firebase", "native", "Both are Google products with official plugins"],
  ["flutter", "expo-push", "blocked", "Expo Notifications only works in Expo and React Native apps"],
  ["native", "expo-push", "blocked", "Expo Notifications only works in Expo and React Native apps"],
  ["supabase", "clerk", "good", "Supabase accepts Clerk sign-ins as a third-party provider; permissions rules must read Clerk's user id"],
  ["supabase", "auth0", "good", "Supabase accepts Auth0 sign-ins as a third-party provider"],
  ["convex", "clerk", "native", "Officially documented pairing"],
  ["convex", "auth0", "good", "Officially documented pairing"],
  ["convex", "better-auth", "good", "Works through a maintained component"],
  ["appwrite", "clerk", "caution", "Appwrite's permissions expect Appwrite accounts, so every check must be written by hand"],
  ["appwrite", "auth0", "caution", "Appwrite's permissions expect Appwrite accounts; use its OpenID sign-in or write each check by hand"],
  ["appwrite", "better-auth", "blocked", "Better Auth needs a database it can connect to directly, which Appwrite's own database is not"],
  ["firebase", "better-auth", "caution", "There is no maintained adapter you should rely on for Firestore; use Firebase's own accounts"],
  ["firebase", "clerk", "caution", "Possible with custom tokens, but Firebase's security rules expect its own accounts"],
  ["firebase", "auth0", "works", "Needs custom tokens or the paid identity upgrade"],
  ["laravel", "clerk", "caution", "No official Laravel library; you would verify tokens yourself"],
  ["django", "clerk", "works", "Tokens are verified in middleware; the admin panel keeps separate accounts"],
  ["laravel", "stripe", "native", "Laravel Cashier covers subscriptions and invoices"],
  ["laravel", "paddle", "native", "Laravel Cashier has a Paddle version"],
  ["laravel", "pusher", "native", "Laravel's broadcasting supports it directly"],
  ["laravel", "meilisearch", "native", "Laravel Scout supports it directly"],
  ["laravel", "algolia", "native", "Laravel Scout supports it directly"],
  ["laravel", "mongodb", "works", "Uses MongoDB's own package; some Laravel features assume a relational database"],
  ["django", "mongodb", "caution", "Django's admin and ORM expect a relational database"],
  ["aws", "rds", "native", "Same private network"],
  ["aws", "s3", "native", "Access is granted by role, so there are no keys to store"],
  ["aws", "ses", "native", "Access is granted by role, so there are no keys to store"],
  ["aws", "neon", "good", "Choose the same region for both to keep queries fast"],
  ["hetzner", "rds", "caution", "Every query would cross the public internet between two providers"],
  ["render", "rds", "works", "Queries leave one provider's network for another; choose matching regions"],
  ["railway", "rds", "works", "Queries leave one provider's network for another; choose matching regions"],
  ["cloudflare", "r2", "native", "Same platform, no download charges"],
  ["astro", "markdown", "native", "Astro reads Markdown folders directly"],
  ["react", "markdown", "works", "Needs an extra library to turn files into pages"],
  ["nextjs", "payload", "native", "Installs inside the Next.js project"],
  ["nextjs-api", "inngest", "native", "Runs as an ordinary route in the project"],
  ["nextjs-api", "ably", "good", "Live connections go to Ably, so the serverless host is not a limit"],
  ["nextjs-api", "pusher", "good", "Live connections go to Pusher, so the serverless host is not a limit"],
];
const index = new Map(PAIRS.map(([a, b, level, note]) => [[a, b].sort().join("|"), { level, note }]));

const BAAS_DB = new Set(["appwrite", "firebase", "convex"]);
const SQL_DB = new Set(["postgresql", "neon", "rds", "supabase", "mysql", "turso"]);
const PG = new Set(["postgresql", "neon", "rds", "supabase"]);
const label: Record<string, string> = { next: "Next.js", "ssr-js": "server-rendered JavaScript", static: "static files", node: "Node.js", python: "Python", php: "PHP", go: "Go", jvm: "Java", dotnet: ".NET", "web-host": "server functions" };

type Placed = { slot: Slot; tech: Technology };

/** Checks one pair in the roles they play. Returns null when the two never talk to each other. */
export function checkPair(x: Placed, y: Placed): CompatCheck | null {
  const [a, b] = [x.tech, y.tech];
  const result = (level: CompatCheck["level"], note: string): CompatCheck => ({ a: a.id, b: b.id, level, note });
  const roles = new Map([[x.slot, a], [y.slot, b]]);
  const pair = (p: Slot, q: Slot): [Technology, Technology] | null => (x.slot === p && y.slot === q ? [a, b] : x.slot === q && y.slot === p ? [b, a] : null);

  if (a.id === b.id) return null;

  // Hosts must be able to run what is placed on them. This comes before the pair list because nothing can override it.
  const web = pair("web", "hosting");
  if (web && web[0].runtime && !web[1].hosts.includes(web[0].runtime)) return result("blocked", `${web[1].name} cannot host ${label[web[0].runtime] ?? web[0].runtime}`);
  const srv = pair("backend", "server");
  if (srv && srv[0].runtime && !srv[1].hosts.includes(srv[0].runtime)) return result("blocked", `${srv[1].name} cannot run ${label[srv[0].runtime] ?? srv[0].name}`);

  const known = index.get([a.id, b.id].sort().join("|"));
  if (known) return result(known.level, known.note);

  if (web) return result("good", `${web[1].name} publishes ${web[0].name} from your repository`);
  if (srv) return result("good", `${srv[1].name} runs ${srv[0].name} from your repository or a container`);

  const wb = pair("web", "backend");
  if (wb) {
    if (wb[1].id === "nextjs-api") return wb[0].id === "nextjs" ? result("native", "The same project") : result("blocked", "Next.js server functions only exist inside a Next.js project");
    if (wb[1].category === "baas") return wb[1].integrations.includes(wb[0].id) ? result("native", `${wb[1].name} has an official library for ${wb[0].name}`) : result("good", `${wb[1].name}'s JavaScript library works in ${wb[0].name}`);
    return result("good", "They talk over an ordinary HTTPS API");
  }
  const mb = pair("mobile", "backend");
  if (mb) {
    if (mb[1].category !== "baas") return mb[1].id === "nextjs-api" ? result("works", "The app can call routes in the web project, but both then have to be released with care") : result("good", "The app calls an ordinary HTTPS API");
    return mb[1].integrations.includes(mb[0].id) ? result("native", `${mb[1].name} has an official library for ${mb[0].name}`) : mb[0].id === "native" ? result("works", `${mb[1].name} has Swift and Kotlin libraries of its own or from the community; check their state`) : result("caution", `${mb[1].name} has no official library for ${mb[0].name}`);
  }

  const bd = pair("backend", "database");
  if (bd) {
    const [be, db] = bd;
    if (be.category === "baas") return result("blocked", `${be.name} works with its own database`);
    if (db.runtime === "local-db") return result("caution", `${db.name} keeps data in one file, so a shared backend is better served by a database server`);
    if (BAAS_DB.has(db.id)) return result("caution", `${db.name}'s database is reached through its server library rather than a normal database connection`);
    if (["django", "laravel", "spring"].includes(be.id) && db.id === "turso") return result("caution", `No official ${be.name} driver`);
    if (be.id === "nextjs-api" && db.runtime === "server-db") return result("caution", "Server functions open many connections; a self-run database needs a connection pool and a server of its own");
    if (be.id === "spring" && PG.has(db.id)) return result("good", "Standard JDBC connection");
    return db.integrations.includes(be.id) || be.integrations.includes(db.id) ? result("good", "Well-supported, documented combination") : result("works", "A standard driver exists");
  }
  const ba = pair("backend", "auth");
  if (ba) {
    const [be, au] = ba;
    if (au.id === "better-auth" && be.runtime !== "node" && be.runtime !== "web-host") return result("blocked", `Better Auth is a TypeScript library and cannot run in ${be.name}`);
    if (au.id === "django-auth" && be.id !== "django") return result("blocked", "Only available inside Django");
    if (au.id === "laravel-auth" && be.id !== "laravel") return result("blocked", "Only available inside Laravel");
    if (au.id === "aspnet-identity" && be.id !== "aspnet") return result("blocked", "Only available inside ASP.NET Core");
    if (au.category === "baas") return result(be.category === "baas" ? "blocked" : "works", be.category === "baas" ? "Two backend platforms would both manage accounts" : `The backend must verify ${au.name}'s tokens on each request`);
    if ((au.id === "django-auth" && be.id === "django") || (au.id === "laravel-auth" && be.id === "laravel") || au.id === "aspnet-identity") return result("native", "Part of the framework");
    return au.integrations.includes(be.id) || be.integrations.includes(au.id) ? result("good", "Official library available") : result("works", "The backend verifies standard tokens");
  }
  const da = pair("database", "auth");
  if (da) {
    const [db, au] = da;
    if (au.id === "better-auth") return SQL_DB.has(db.id) || db.id === "mongodb" ? result("good", "Accounts are stored in this database") : result("blocked", `Better Auth has no adapter for ${db.name}`);
    if (["django-auth", "laravel-auth", "aspnet-identity"].includes(au.id)) return SQL_DB.has(db.id) ? result("good", "Accounts are stored in this database") : result("caution", "The framework's accounts expect a relational database");
    return null;
  }
  const bh = pair("database", "server");
  if (bh) return bh[0].runtime === "server-db" ? result("good", `${bh[0].name} runs beside the backend`) : result("good", "Connects over an encrypted link; choose nearby regions");
  const dh = pair("database", "hosting");
  if (dh && dh[0].runtime === "server-db" && dh[1].slots.includes("server")) return result("good", `${dh[1].name} runs ${dh[0].name} on the same server`);
  if (dh && dh[0].runtime === "server-db") return result("caution", `${dh[1].name} does not run databases, so ${dh[0].name} needs a server elsewhere`);

  const mp = pair("mobile", "push");
  if (mp) return mp[1].integrations.includes(mp[0].id) ? result("good", "Official library available") : result("works", "Supported through a community library");
  const bs = pair("backend", "search");
  const ds = pair("database", "search");
  if (ds?.[1].id === "pg-search") return PG.has(ds[0].id) ? result("native", "Built into this database") : result("blocked", "Needs PostgreSQL");
  if (ds?.[1].category === "baas") return result("blocked", `Searches only data stored in ${ds[1].name}`);
  if (ds) return result("works", "Records must be copied to the search service when they change");
  if (bs) return bs[1].id === "pg-search" ? null : result("good", "The backend sends records to be indexed");
  const br = pair("backend", "realtime");
  if (br) {
    if (br[1].runtime === "needs-node-server" && br[0].runtime !== "node") return result("blocked", `${br[1].name} needs an always-on Node.js server`);
    if (br[1].category === "baas") return result("caution", `${br[1].name}'s live updates only cover data stored in ${br[1].name}`);
  }
  const bj = pair("backend", "jobs");
  if (bj) {
    if (bj[1].runtime === "needs-node-server" && bj[0].runtime !== "node") return result("blocked", `${bj[1].name} needs an always-on Node.js server`);
    if (bj[1].id === "laravel-queues" && bj[0].id !== "laravel") return result("blocked", "Only available inside Laravel");
    if (bj[1].id === "hangfire" && bj[0].runtime !== "dotnet") return result("blocked", "Hangfire is for .NET backends");
    if (bj[1].id === "celery" && bj[0].runtime !== "python") return result("blocked", "Celery is for Python backends");
    if (bj[1].category === "baas") return result("blocked", `Runs only with ${bj[1].name} as the backend`);
  }
  const dj = pair("database", "jobs");
  if (dj?.[1].id === "pg-boss" && !PG.has(dj[0].id)) return result("blocked", "pg-boss needs PostgreSQL");
  const wc = pair("web", "cms");
  if (wc) {
    if (wc[1].runtime === "needs-next" && wc[0].id !== "nextjs") return result("blocked", `${wc[1].name} installs inside a Next.js project`);
    return wc[1].integrations.includes(wc[0].id) ? result("good", "Documented integration") : result("works", "Content is read over its API");
  }
  const bst = pair("backend", "storage");
  if (bst?.[1].category === "baas") return result(bst[0].category === "baas" ? "caution" : "works", bst[0].category === "baas" ? "Two platforms, two sets of permissions" : "Used through its server library");

  if (roles.has("backend")) {
    const be = roles.get("backend")!;
    const other = be === a ? b : a;
    const slot = be === a ? y.slot : x.slot;
    if (!["payments", "email", "sms", "storage", "ai", "video", "realtime", "jobs", "monitoring", "push"].includes(slot)) return null;
    return be.integrations.includes(other.id) || other.integrations.includes(be.id) ? result("good", "Official or well-documented integration") : result("works", `Called over its ${SLOTS[slot].toLowerCase()} API`);
  }
  return null;
}
