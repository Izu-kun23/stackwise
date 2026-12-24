import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const password = "correct-horse-battery";
const newEmail = () => `e2e-${crypto.randomUUID().slice(0, 12)}@example.com`;

async function plan(page: Page, example = "Marketplace app") {
  await page.goto("/");
  await page.locator("form").getByRole("button", { name: example }).click();
  await page.getByRole("button", { name: "Read my idea" }).click();
  await page.getByRole("button", { name: "Build my plan" }).click();
  await expect(page.getByRole("navigation", { name: "Parts of the plan" })).toBeVisible();
}
const tab = (page: Page, name: string) => page.getByRole("navigation", { name: "Parts of the plan" }).getByRole("button", { name, exact: true }).click();
async function signUp(page: Page, name: string, email = newEmail(), next = "") {
  await page.goto(`/signup${next}`);
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL((u) => u.pathname !== "/signup");
  return email;
}
async function accessible(page: Page, where: string) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect.soft(r.violations.map((v) => `${where}: ${v.id} ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test("the homepage examples show free tools first, then affordable, then paid", async ({ page }) => {
  await page.goto("/");
  const examples = page.getByRole("group", { name: "Example project" });
  for (const name of ["Marketplace app", "Salon bookings", "Invoicing SaaS", "Portfolio"]) {
    await examples.getByRole("button", { name }).click();
    const heads = await page.getByRole("region", { name: `Stacks for ${name}` }).getByRole("columnheader").allInnerTexts();
    expect(heads.slice(1, 4)).toEqual(["Free stack", "Affordable stack", "Paid stack"]);
    const costs = (await page.getByRole("row", { name: /^Monthly, 1,000 users/ }).getByRole("cell").allInnerTexts()).slice(0, 3).map((x) => Number(x.replace(/[$,]/g, "")));
    expect(costs[0], name).toBe(0);
    expect(costs[1]!, name).toBeGreaterThan(0);
    expect(costs[2]!, name).toBeGreaterThanOrEqual(costs[1]!);
  }
});

test("an unclear description is asked about before anything is suggested", async ({ page }) => {
  await page.goto("/");
  await page.locator("form").getByRole("textbox").fill("I want to build an app");
  await page.getByRole("button", { name: "Read my idea" }).click();
  await expect(page.getByText("Which of these is closest to what you are building?")).toBeVisible();
  await expect(page.getByText("What will people do in it?")).toBeVisible();
});

test("the top bar reaches every page, and only the docs have a sidebar", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("navigation", { name: "Main" }), side = page.getByRole("navigation", { name: "Docs", exact: true });
  for (const [name, path] of [["How to use", "/how-to-use"], ["Technologies", "/technologies"], ["About", "/about"], ["Home", "/"]] as const) {
    await main.getByRole("link", { name, exact: true }).click();
    await page.waitForURL((u) => u.pathname === path);
    await expect(main.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
    await expect(side).toHaveCount(0);
  }
  await main.getByRole("link", { name: "Docs", exact: true }).click();
  await expect(side).toBeVisible();

  // Every page in the sidebar opens, and every link inside the docs leads somewhere.
  const pages = await side.getByRole("link").evaluateAll((l) => l.map((a) => a.getAttribute("href")!)), links = new Set<string>();
  expect(pages.length).toBeGreaterThan(8);
  for (const p of pages) { expect((await page.goto(p))!.status(), p).toBe(200); for (const h of await page.locator("article a").evaluateAll((l) => l.map((a) => a.getAttribute("href")!))) links.add(h); }
  for (const h of links) expect((await page.request.get(h)).status(), h).toBe(200);
  expect((await page.request.get("/docs/nothing-here")).status()).toBe(404);

  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/docs");
  await page.getByRole("button", { name: "Docs: Introduction" }).click();
  await side.getByRole("link", { name: "Your first plan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your first plan" })).toBeVisible();
  await expect(side).toBeHidden();
});

test("a guest goes from an idea to a changed plan and its documents", async ({ page }) => {
  await plan(page);
  await expect(page.getByRole("heading", { name: "Start with the free stack" })).toBeVisible();

  await tab(page, "Stacks");
  const row = (l: Page) => l.getByRole("listitem", { name: "Backend", exact: true });
  const backend = row(page);
  await backend.getByRole("button", { name: "Details and swaps" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Use Firebase", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(backend).toContainText("Firebase");
  await expect(backend).toContainText("Your choice");

  await tab(page, "Architecture");
  await expect(page.locator(".react-flow__node-part").filter({ hasText: "Firebase" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Paid stack" }).click();
  await expect(page.locator(".react-flow__node-part").filter({ hasText: "Supabase" }).first()).toBeVisible();
  const png = page.waitForEvent("download");
  await page.getByRole("button", { name: "PNG" }).click();
  expect((await readFile((await (await png).path())!)).length).toBeGreaterThan(20_000);

  await tab(page, "Documents");
  await page.getByRole("button", { name: "System architecture" }).click();
  await expect(page.getByRole("img", { name: /^Architecture diagram/ }).locator(".react-flow__node-part").first()).toBeVisible();
  await page.getByRole("button", { name: "Database design" }).click();
  await expect(page.getByRole("img", { name: "Diagram", exact: true }).locator("svg")).toBeVisible();
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download everything" }).click();
  const text = await readFile((await (await file).path())!, "utf8");
  for (const h of ["Database design", "API architecture", "Development roadmap", "Deployment"]) expect(text).toContain(h);

  // The draft is still there after a reload.
  await page.goto("/plan?tab=stacks&stack=free");
  await expect(row(page)).toContainText("Your choice");
});

test("costs follow the number of users and the currency", async ({ page }) => {
  await plan(page);
  await tab(page, "Costs");
  const total = page.getByRole("row", { name: /Total each month/ });
  const before = await total.innerText();
  await page.getByRole("button", { name: "Larger application" }).click();
  await expect(total).not.toHaveText(before);
  await page.getByRole("combobox").first().selectOption("NGN");
  await expect(total).toContainText("₦");
});

test("saving, versions, copying, comparing and deleting", async ({ page }) => {
  await plan(page);
  await page.getByRole("link", { name: "Create an account to save" }).click();
  await page.getByLabel("Name").fill("Ada");
  await page.getByLabel("Email").fill(newEmail());
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("button", { name: "Save project" }).click();
  await page.waitForURL(/\/projects\//);

  await tab(page, "Stacks");
  const email = page.getByRole("listitem", { name: "Transactional email", exact: true });
  await email.getByRole("button", { name: "Details and swaps" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Use / }).first().click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
  await tab(page, "History");
  await page.getByRole("button", { name: "Restore version 1" }).click();
  await tab(page, "Stacks");
  await expect(email).toContainText("Resend");

  await page.goto("/dashboard");
  await page.getByRole("button", { name: /^Copy / }).click();
  const picks = page.getByRole("checkbox", { name: /^Compare/ });
  await expect(picks).toHaveCount(2);
  await picks.nth(0).check(); await picks.nth(1).check();
  await page.getByRole("link", { name: "Compare them" }).click();
  await expect(page.getByRole("columnheader")).toHaveCount(3);
  await page.getByRole("combobox", { name: /^Stack for/ }).first().selectOption("affordable");
  await expect(page).toHaveURL(/affordable/);
  await expect(page.getByRole("cell", { name: /Supabase/ }).first()).toBeVisible();
  await accessible(page, "compare");

  await page.goto("/dashboard");
  await accessible(page, "dashboard");
  await page.getByRole("button", { name: /^Delete / }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(picks).toHaveCount(1);
});

test("an invited viewer can read and comment but not change", async ({ page, browser }) => {
  await signUp(page, "Owner");
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "New workspace" }).click();
  await page.getByLabel("Workspace name").fill("Studio");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await page.waitForURL(/\/workspaces\//);
  await page.getByLabel("They will be a").selectOption("viewer");
  await page.getByRole("button", { name: "Make a link" }).click();
  const link = new URL(await page.getByLabel(/Copy it now/).inputValue()).pathname;
  await accessible(page, "workspace");

  await plan(page, "Portfolio");
  await page.getByLabel("Workspace to save in").selectOption({ label: "Studio" });
  await page.getByRole("button", { name: "Save project" }).click();
  await page.waitForURL(/\/projects\//);
  const project = new URL(page.url()).pathname;

  const other = await (await browser.newContext()).newPage();
  await other.goto(link);
  await other.getByRole("link", { name: "Create an account to join" }).click();
  await other.getByLabel("Name").fill("Guest");
  await other.getByLabel("Email").fill(newEmail());
  await other.getByLabel("Password").fill(password);
  await other.getByRole("button", { name: "Create account" }).click();
  await other.getByRole("button", { name: "Join as Guest" }).click();
  await other.waitForURL(/\/dashboard/);
  await other.goto(project);
  await expect(other.getByRole("navigation", { name: "Parts of the plan" })).toBeVisible();
  await expect(other.getByRole("button", { name: /^Save/ })).toHaveCount(0);
  await tab(other, "Discussion");
  await other.getByLabel("Add a comment").fill("Looks right to me");
  await other.getByRole("button", { name: /comment/i }).last().click();
  await page.reload();
  await tab(page, "Discussion");
  await expect(page.getByText("Looks right to me")).toBeVisible();
  await other.context().close();

  // Somebody outside the workspace is told nothing about the project.
  const outsider = await (await browser.newContext()).newPage();
  await signUp(outsider, "Outsider");
  await outsider.goto(project);
  await expect(outsider.getByRole("navigation", { name: "Parts of the plan" })).toHaveCount(0);
  await outsider.context().close();
});

test("an administrator updates a price", async ({ page }) => {
  const email = await signUp(page, "Admin");
  await page.goto("/admin/knowledge");
  await expect(page.getByText("Only administrators can edit")).toBeVisible();
  execFileSync("pnpm", ["--filter", "@stackwise/api", "exec", "tsx", "src/scripts/grant-admin.ts", email], { env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://stackwise:stackwise@localhost:5435/stackwise_e2e_test" } });
  await page.reload();
  await page.getByRole("searchbox").fill("Termii");
  await page.getByRole("button", { name: "Edit Termii" }).click();
  await page.getByRole("dialog").getByLabel("What is free").fill("A changed allowance");
  await page.getByRole("dialog").getByLabel("What changed").fill("Checked the price page");
  await page.getByRole("button", { name: "Save and mark as checked today" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await accessible(page, "knowledge");
  await page.goto("/technologies/termii");
  await expect(page.getByText("A changed allowance").first()).toBeVisible();
});

test("public pages and every part of a plan meet WCAG AA", async ({ page }) => {
  for (const u of ["/", "/how-to-use", "/about", "/docs", "/docs/choosing", "/docs/install", "/new", "/technologies", "/technologies/paystack", "/login", "/signup"]) { await page.goto(u); await accessible(page, u); }
  await plan(page);
  for (const t of ["Overview", "Stacks", "Compare levels", "Architecture", "Costs", "Roadmap", "Documents"]) { await tab(page, t); await page.waitForTimeout(400); await accessible(page, t); }
  await tab(page, "Stacks");
  await page.getByRole("button", { name: "Details and swaps" }).first().click();
  await accessible(page, "part details");
});

test("nothing spills sideways on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await plan(page);
  for (const u of ["/", "/how-to-use", "/about", "/docs", "/docs/choosing", "/docs/install", "/docs/deploy", "/new", "/technologies", "/technologies/supabase", "/login", ...["overview", "stacks", "compare", "architecture", "costs", "roadmap", "documents"].map((t) => `/plan?tab=${t}`)]) {
    await page.goto(u); await page.waitForTimeout(400);
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), u).toBeLessThanOrEqual(0);
  }
});
