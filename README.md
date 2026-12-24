# Stackwise

Describe a software idea in plain words. Stackwise works out what it needs and recommends tools at three levels: free first, then affordable, then paid. Each comes with reasons, costs, an architecture diagram, a build plan and documentation.

## Start it

You need Node.js 22 or newer, pnpm and Docker.

```bash
pnpm install
pnpm run setup
pnpm dev
```

Open http://localhost:3100. The setup command creates `.env` with a random secret, starts PostgreSQL on port 5435, creates the tables and loads the knowledge base. It is safe to run again. The API runs on port 4000.

To edit prices and technologies, create an account in the app and then run:

```bash
pnpm admin:grant you@example.com
```

The **Knowledge base** page then lets that account edit entries, record what changed and mark prices as checked.

## How it is built

| Part | Folder | Job |
| --- | --- | --- |
| Website | `apps/web` | Next.js. The browser only talks to this, and it passes `/api` on to the API |
| API | `apps/api` | Hono, Drizzle, PostgreSQL and Better Auth. Accounts, projects, versions, teams and the knowledge base |
| Engine | `packages/core` | Plain TypeScript with no network or database |

The engine is split by job:

- `analysis` turns words into requirements, questions and a complexity level.
- `recommendation` scores technologies, checks that they work together and compares the three levels.
- `pricing` works out costs at each size.
- `architecture` lays out the diagram.
- `documents` writes the documentation and roadmap.
- `knowledge` holds the starting facts about 84 technologies.

A plan is always worked out from three things: the requirements, the knowledge base and the user's own choices. The same input gives the same plan. AI never picks the technologies.

Each plan has three levels. **Free** uses free software and free plans that are large enough for the expected number of users, and says why when a part cannot be free. **Affordable** pays only for the parts that keep the product online and hold its data, and keeps the main tools of the free stack so nobody has to rebuild. **Paid** uses paid plans wherever they exist.

A tool is only suggested when it suits the project. Tools that are weak at something the project depends on, that miss as much as they match, that need a language the team does not know, or that have a maturity rating below 4 are left out. The paid level uses a different tool only when it suits the project about as well. These rules are in `packages/core/src/recommendation/engine.ts`. `packages/core/test/cases.ts` holds 60 descriptions with the facts that must be read from each and the free tools that are acceptable for it.

The interface follows Netlify's look: warm off-white pages, large white cards and cyan pill buttons. The artwork is Stackwise's own. Every page has a bar at the top. Only the docs have a sidebar. The docs are written in `apps/web/src/lib/docs.ts`, and a page added there appears in the sidebar by itself. The product pictures on the website are in `apps/web/src/shots`. Run `pnpm --filter @stackwise/web shots` with the site running to take them again. The colours and shared styles are in `apps/web/src/app/globals.css`.

## AI is optional

Without AI, built-in rules read the description. They handle ordinary wording well but can miss unusual phrasing, so the user checks the result before the plan is built. With AI on, a model reads the description and a question box appears on the Roadmap tab. If the model fails, the rules take over and the page says so.

For Claude, set `AI_PROVIDER=anthropic` in `.env`, then sign in:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

The default model, Claude Opus 5.6, needs 30-day data retention. Set `AI_MODEL` to use another one. For any service with an OpenAI-style API, set `AI_PROVIDER=openai-compatible` with `AI_BASE_URL`, `AI_MODEL` and `AI_API_KEY`.

## Prices

Every technology records when its price was last checked and where. Prices older than 90 days, or never checked, are marked in the app. Each plan's `note` in `packages/core/src/knowledge` says where a figure is an estimate. `pnpm kb:check-links` finds dead links.

`pnpm db:seed` refreshes entries nobody has edited. It never overwrites an administrator's edit. Saved projects keep the prices they were made with until someone presses **Update the plan**.

## Tests

```bash
pnpm typecheck
pnpm test
pnpm test:e2e --trace off
```

`pnpm test` covers the engine and the API. `pnpm test:e2e` builds the site and drives it in a browser, including WCAG AA checks and phone width. Both use their own databases, so your data is not touched. If Playwright has no browser, run `pnpm --filter @stackwise/web exec playwright install chromium`, or put `PW_CHANNEL=chrome` in front to use your own Chrome.

## Before you put it online

- Set `NODE_ENV=production`, a private `AUTH_SECRET` of at least 32 characters and `WEB_URL` to the public address.
- Set `API_URL` **before** `pnpm build`. The website stores the API address when it is built.
- Set `SMTP_URL` and `MAIL_FROM`, or people cannot reset a forgotten password. The reset link is hidden until this is set.
- Set `TRUSTED_PROXY_HOPS` to the number of proxies in front of the API, counting the website as one. Rate limits depend on it.
- Rate limits are kept in memory, so run one API process or move them to a shared store.
- Change the database password in `docker-compose.yml`, or use a managed PostgreSQL.
- Back up the database.
