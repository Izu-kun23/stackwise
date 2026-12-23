// Takes the product pictures in public/shots from a running site. Run it again after a change to the plan pages.
import { chromium } from "@playwright/test";

const site = process.env.SITE_URL ?? "http://localhost:3100";
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL });
const page = await browser.newPage({ viewport: { width: 1200, height: 750 }, deviceScaleFactor: 2, colorScheme: "dark" });
const shot = async (name) => { await page.waitForTimeout(1500); await page.screenshot({ path: new URL(`../public/shots/${name}.png`, import.meta.url).pathname }); };
await page.goto(site);
await page.locator("form").getByRole("button", { name: "Marketplace app" }).click();
await page.getByRole("button", { name: "Read my idea" }).click();
await page.getByRole("button", { name: "Build my plan" }).waitFor();
await shot("questions");
await page.getByRole("button", { name: "Build my plan" }).click();
await page.getByRole("navigation", { name: "Parts of the plan" }).waitFor();
for (const [name, tab] of [["stacks", "stacks"], ["architecture", "architecture"], ["costs", "costs"]]) { await page.goto(`${site}/plan?tab=${tab}&stack=paid`); await shot(name); }
await page.goto(`${site}/plan?tab=stacks&stack=free`);
await page.getByRole("listitem", { name: "Database", exact: true }).getByRole("button", { name: "Details and swaps" }).click();
await shot("swap");
await browser.close();
