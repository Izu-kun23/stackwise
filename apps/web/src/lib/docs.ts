export interface DocPage { slug: string; title: string; intro: string; body: string }

/** The documentation, in reading order. An empty slug is the first page. */
export const DOCS: { group: string; pages: DocPage[] }[] = [
  { group: "Start here", pages: [
    { slug: "", title: "Introduction", intro: "Stackwise turns a plain description of a software idea into a plan you can build from.", body: `
You describe what you want to build. Stackwise works out what it needs, then recommends tools at three levels: free first, then affordable, then paid.

## What a plan contains

| Part | What it tells you |
| --- | --- |
| Overview | Which stack to start with, and how complex the project is |
| Stacks | Every technology, why it was chosen, its weak point and other trusted options |
| Compare levels | The three stacks compared on cost, limits, performance and more |
| Architecture | A diagram of how the parts connect, which you can edit |
| Costs | The monthly bill at different numbers of users |
| Roadmap | What to build first, and what comes after |
| Documents | Written documentation you can download |

## Do you need an account?

No. You can make a plan, change it and download its documents without one. An account lets you save projects, keep versions and work with other people.

## Where to go next

- [Make your first plan](/docs/first-plan)
- [Learn how to describe an idea well](/docs/describe)
- [See how technologies are chosen](/docs/choosing)
` },
    { slug: "first-plan", title: "Your first plan", intro: "From an idea to a full plan in four steps.", body: `
## 1. Describe the idea

Open [New plan](/new) and write what you want to build in ordinary words. If you are not sure what to write, pick one of the examples and edit it.

## 2. Check what was understood

Stackwise lists the features, user roles, platforms and market it found. Open **What was understood** to correct anything that is wrong or missing. Point at a detail to see the words behind it.

## 3. Answer a few questions

You are only asked about things your description left out, such as how many people you expect or which languages you know. Skip any you are unsure about. The plan lists what it had to assume.

## 4. Build the plan

Select **Build my plan**. Start on **Overview**, then open **Stacks** to see why each part was chosen.

## Change a part

1. Open **Stacks** and find the part.
2. Select **Details and swaps**.
3. Choose another technology.

The costs, diagram, roadmap and documents all follow the change. You can undo it.
` },
    { slug: "describe", title: "Describe your idea", intro: "The more your description says, the less the plan has to assume.", body: `
## What to include

- **Who uses it.** Customers, sellers, staff, administrators.
- **What they do.** Book, pay, upload, chat, track, report.
- **Where it runs.** Website, Android, iOS or desktop.
- **Where the users are.** This changes payments, messaging and hosting.
- **What you can spend.** A limited budget changes the recommendation.
- **What you already know.** A familiar language usually beats a slightly better tool.

## An example

> A website for my salon in Manchester where customers book appointments and get email reminders. I am a beginner and have no budget.

This says who uses it, what they do, where they are, how experienced the builder is and what they can spend.

## If something is missed

Without AI turned on, descriptions are read by built-in rules. They handle ordinary wording well but can miss unusual phrasing. Correct the details before you build the plan, or later from the plan itself.
` },
  ] },
  { group: "Understand your plan", pages: [
    { slug: "levels", title: "Free, affordable and paid", intro: "Three levels for the same project, so you can start for nothing and see what paying more would get you.", body: `
## Free

This comes first. It uses free software and free plans that are large enough for the number of people you expect. The Overview says how many users it can serve before there is a bill.

Some parts can never be free. Phone networks charge for every text message, for example, and health or financial records should not sit on a free plan with no backups. When a part has a cost, the plan says why.

## Affordable

This pays only for the parts that keep your product online and hold its data: the database, the backend and the hosting. Everything else stays on a free plan while that plan is large enough.

It keeps the main tools from the free stack, so you can move up without rebuilding.

## Paid

This uses a paid plan wherever one exists, for higher limits, support and less upkeep. It may use a different tool, but only one that suits your project about as well.

## When a part stays the same

The same tool is kept at every level when nothing else fits as well. A weaker tool is never suggested only to be different. The plan says why.

## Which one to start with

Start with free unless the Overview says otherwise. It suggests paying from the first day when:

- you keep health or financial records
- you expect more people than free plans are made for
- you said there is money to spend

You can also mix them. Start with the free stack and move one part at a time when you reach its limit.
` },
    { slug: "choosing", title: "How technologies are chosen", intro: "Every option is scored for your project. Popularity is not one of the scores.", body: `
## What is scored

| Question | Free | Affordable | Paid |
| --- | --- | --- | --- |
| Does it do what the project needs? | 40 | 40 | 40 |
| What does it cost at your size? | 22 | 16 | 6 |
| Is it easy to learn and run? | 14 | 14 | 14 |
| Does it use what you know? | 12 | 12 | 11 |
| Is it mature and well documented? | 7 | 9 | 11 |
| Does it perform and leave room to grow? | 5 | 9 | 18 |

The points add up to 100. Open **Details and swaps** on any part to see its scores.

## Only trusted technologies

Each technology has a maturity rating out of five. Only those rated four or five are suggested. Newer ones stay in the [technology list](/technologies), and you can still pick them yourself.

## Parts have to work together

Choices are made in order, and each one narrows the next. If you swap in something that does not work with the rest, the plan warns you and suggests a replacement.

## Nothing you do not need

A part is only added when the project gives a reason for it. A portfolio site does not get a database.

## Where AI fits

AI never picks the technologies. When it is turned on, it only reads descriptions and answers questions. The same requirements always give the same plan.
` },
    { slug: "costs", title: "How costs are worked out", intro: "Estimates for planning, based on each provider's published prices.", body: `
## Four sizes

| Size | Monthly users |
| --- | --- |
| Development and testing | 50 |
| Small application | 1,000 |
| Growing application | 20,000 |
| Larger application | 200,000 |

Move the slider on the **Costs** tab to see any size in between.

## What is counted

Stackwise estimates the traffic, storage, emails and other use that many people would create, then applies each provider's plans. It shows fixed charges and charges by use separately.

Payment providers take a fee from each payment. That fee depends on what you sell, so it is shown on the part and not added to the monthly total.

## How fresh the prices are

Each price has the date it was last checked. A price that has never been checked, or was checked more than 90 days ago, is marked. Always confirm on the provider's own page before you commit.

## Other currencies

You can view costs in US dollars, pounds, euros, naira, cedi, Kenyan shillings, rand or rupees. Providers may still charge you in US dollars.
` },
    { slug: "architecture", title: "The architecture diagram", intro: "A picture of how the parts connect, which you can edit and export.", body: `
## Read the diagram

Parts are grouped by job: what people use, delivery and sign-in, backend services, data, and outside services. A dashed border with a lock marks an area only your own services can reach.

## Change it

- Drag a part to move it.
- Drag from the dots on a part's edge to connect it to another.
- Select **Add to the diagram** to add something of your own.
- Select a part to see what it does, its price and its documentation.

Each stack keeps its own edits.

## Export it

Use **PNG** for documents and slides, or **SVG** when you need it to stay sharp at any size.

The diagram shows how parts relate. It is not a complete production setup.
` },
    { slug: "documents", title: "Roadmap and documents", intro: "What to build first, and the written plan to share.", body: `
## Roadmap

The roadmap puts the work in order for your project, from setup to launch and after. It follows the stack you are looking at.

## Documents

There is a set for each stack:

- Requirements and complexity
- System architecture
- Technology selection
- Database design
- API architecture
- Infrastructure and costs
- Development roadmap
- Deployment strategy

You can copy one, download it as Markdown, download everything in one file, or print it to PDF. They are written from the current plan, so they follow every change you make.
` },
  ] },
  { group: "Save and share", pages: [
    { slug: "projects", title: "Projects and versions", intro: "Keep your plans, go back to an earlier one, and compare two ideas.", body: `
## Save a plan

[Create an account](/signup), open your plan and select **Save project**. Until then the plan stays only in the browser you made it in.

## Versions

Every save adds a version. Open **History** in a project to see what changed and to restore an earlier version.

## When prices change

A saved project keeps the prices it was made with. If they have changed since, the project says so. Select **Update the plan** to use the current ones.

## Compare projects

On [Projects](/dashboard), tick **Compare** on two or more projects, then select **Compare them**.
` },
    { slug: "teams", title: "Work with other people", intro: "Share projects through a workspace.", body: `
Everyone in a workspace can see every project in it.

## Roles

| Role | Can do |
| --- | --- |
| Owner | Everything, including managing people |
| Editor | Change projects |
| Viewer | Read projects and comment |

## Invite someone

1. Open the workspace.
2. Choose whether they will be an editor or a viewer.
3. Select **Make a link** and send it to them yourself.

A link works once and expires after seven days. It is shown only once, so copy it straight away. An owner can cancel an unused link.

## If two people save at once

The second person is told that the project has changed and can load the newer version. Nothing is overwritten silently.
` },
  ] },
  { group: "Run it yourself", pages: [
    { slug: "install", title: "Run Stackwise on your computer", intro: "Set up the website, API and database locally.", body: `
## You need

- Node.js 22 or newer
- pnpm
- Docker

## Install and start

Run these in the project folder:

\`\`\`bash
pnpm install
pnpm run setup
pnpm dev
\`\`\`

Then open \`http://localhost:3100\`. Setup creates the settings file, starts PostgreSQL, creates the tables and loads the technologies. It is safe to run again.

## Edit prices and technologies

Create an account in the app, then give it administrator rights:

\`\`\`bash
pnpm admin:grant you@example.com
\`\`\`

**Knowledge base** then appears in that account's menu.

## Turn on AI

AI is optional. Set \`AI_PROVIDER\` in the \`.env\` file to use Claude or any service with an OpenAI-style API. If the model fails, the built-in rules take over and the page says so.
` },
    { slug: "deploy", title: "Put it online", intro: "What to set before other people use it.", body: `
## Settings

| Setting | Value |
| --- | --- |
| \`NODE_ENV\` | \`production\` |
| \`AUTH_SECRET\` | A private value of at least 32 characters |
| \`WEB_URL\` | The public address of the website |
| \`API_URL\` | The address of the API. Set it before you build |
| \`SMTP_URL\` and \`MAIL_FROM\` | Needed for password reset emails |
| \`TRUSTED_PROXY_HOPS\` | The number of proxies in front of the API, counting the website as one |

## Before launch

- Use a managed PostgreSQL, or change the database password in \`docker-compose.yml\`.
- Set up database backups.
- Run one API process. Rate limits are kept in memory, so several processes need a shared store.
` },
  ] },
];

export const DOC_PAGES = DOCS.flatMap((g) => g.pages.map((p) => ({ ...p, group: g.group })));
export const docHref = (slug: string) => (slug ? `/docs/${slug}` : "/docs");
export const headingId = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
