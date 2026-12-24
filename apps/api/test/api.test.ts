import { analyseWithRules, type Analysis, type Blueprint, type Technology } from "@stackwise/core";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { analyse } from "../src/ai/analyse";
import { ask, planFacts } from "../src/ai/ask";
import type { AiProvider } from "../src/ai/provider";
import { app } from "../src/app";
import { db, pool, schema } from "../src/db";
import { seed } from "../src/db/seed";

const TEXT = "I want a multi-vendor marketplace mobile app for Android and iOS in Nigeria where sellers upload products and get paid. My budget is limited.";
const ORIGIN = "http://localhost:3100";

class Person {
  cookie = ""; id = "";
  constructor(public name: string) {}
  async call(method: string, path: string, data?: unknown) {
    const res = await app.request(`/api${path}`, { method, headers: { origin: ORIGIN, ...(this.cookie ? { cookie: this.cookie } : {}), ...(data !== undefined ? { "content-type": "application/json" } : {}) }, ...(data !== undefined ? { body: JSON.stringify(data) } : {}) });
    const text = await res.text();
    return { status: res.status, data: text ? JSON.parse(text) : null, headers: res.headers };
  }
  async join() {
    const r = await this.call("POST", "/auth/sign-up/email", { name: this.name, email: `${this.name.toLowerCase()}@example.test`, password: "a-long-test-password", role: "admin" });
    if (r.status !== 200) throw new Error(JSON.stringify(r));
    this.cookie = r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    this.id = r.data.user.id;
    return this;
  }
}
const guest = new Person("Guest"), ada = new Person("Ada"), ben = new Person("Ben"), eve = new Person("Eve");
const input = (analysis: Analysis = analyseWithRules(TEXT), overrides: object = {}) => ({ description: TEXT, analysis, overrides: { free: {}, paid: {}, ...overrides } });
let space = "", project = "";

beforeAll(async () => { await seed(); await ada.join(); await ben.join(); await eve.join(); });
afterAll(async () => { await pool.end(); });

describe("without an account", () => {
  it("goes from a description to a blueprint and documents", async () => {
    const a = await guest.call("POST", "/v1/analyze", { description: TEXT });
    expect(a.status).toBe(200);
    expect(a.data).toMatchObject({ source: "rules", requirements: { projectType: "marketplace", region: "NG" } });
    const b = await guest.call("POST", "/v1/blueprint", input(a.data));
    expect(b.status).toBe(200);
    expect((b.data as Blueprint).stacks.free.picks.length).toBeGreaterThan(8);
    const d = await guest.call("POST", "/v1/documents", { input: input(a.data), tier: "free" });
    expect(d.data.combined).toContain("# System architecture");
  });
  it("explains what is wrong with bad input", async () => {
    const r = await guest.call("POST", "/v1/analyze", { description: "app" });
    expect(r.status).toBe(422);
    expect(r.data.error.details[0]).toMatchObject({ path: "description" });
    expect((await guest.call("POST", "/v1/blueprint", { analysis: {} })).status).toBe(422);
  });
  it("lists technologies but keeps projects private", async () => {
    expect((await guest.call("GET", "/v1/technologies")).data.length).toBeGreaterThan(70);
    expect((await guest.call("GET", "/v1/technologies/nothing")).status).toBe(404);
    expect((await guest.call("GET", "/v1/projects")).status).toBe(401);
  });
  it("says so when no AI service is set up", async () => {
    expect((await guest.call("GET", "/v1/meta")).data.ai).toBeNull();
    expect((await guest.call("POST", "/v1/ask", { input: input(), tier: "free", question: "Where do I start?" })).status).toBe(503);
  });
  it("refuses forms posted from another site", async () => {
    const res = await app.request("/api/v1/workspaces", { method: "POST", headers: { origin: "https://evil.example", "content-type": "text/plain", cookie: ada.cookie }, body: JSON.stringify({ name: "x" }) });
    expect(res.status).toBe(403);
  });
});

describe("accounts and projects", () => {
  it("gives each new person a workspace and ignores a role they ask for", async () => {
    const w = await ada.call("GET", "/v1/workspaces");
    expect(w.data).toMatchObject([{ name: "Personal", role: "owner", members: 1, projects: 0 }]);
    space = w.data[0].id;
    const [row] = await db.select().from(schema.user).where(eq(schema.user.id, ada.id));
    expect(row!.role).toBe("user");
  });
  it("saves a project with its first version", async () => {
    const r = await ada.call("POST", "/v1/projects", { workspaceId: space, input: input() });
    expect(r.status).toBe(201);
    project = r.data.id;
    const list = (await ada.call("GET", "/v1/projects")).data;
    expect(list[0]).toMatchObject({ id: project, projectType: "marketplace", level: 3, versions: 1 });
    expect(list[0].techs.free).toContain("paystack");
    expect(list[0].costs.affordable).toHaveLength(4);
  });
  it("records a stack change, refuses a stale save and restores", async () => {
    const saved = await ada.call("PUT", `/v1/projects/${project}`, { revision: 1, input: input(undefined, { free: { backend: "firebase" } }) });
    expect(saved.status).toBe(200);
    expect(saved.data.revision).toBe(2);
    expect((await ada.call("PUT", `/v1/projects/${project}`, { revision: 1, input: input() })).status).toBe(409);
    const versions = (await ada.call("GET", `/v1/projects/${project}/versions`)).data;
    expect(versions.map((x: { label: string }) => x.label)).toEqual(["Free stack: Backend set to Firebase", "First version"]);
    const back = await ada.call("POST", `/v1/projects/${project}/versions/${versions[1].id}/restore`, { revision: 2 });
    expect(back.data.blueprint.stacks.free.picks.find((p: { slot: string }) => p.slot === "backend").techId).toBe("supabase");
    expect(back.data.revision).toBe(3);
  });
  it("saves diagram edits without adding to the history", async () => {
    const edits = { free: { positions: { backend: { x: 5, y: 6 } } }, paid: {} };
    const r = await ada.call("PUT", `/v1/projects/${project}`, { revision: 3, input: { ...input(), edits } });
    expect(r.status).toBe(200);
    expect(r.data.input.edits.free.positions.backend).toEqual({ x: 5, y: 6 });
    expect((await ada.call("GET", `/v1/projects/${project}/versions`)).data).toHaveLength(3);
  });
  it("copies a project", async () => {
    const r = await ada.call("POST", `/v1/projects/${project}/duplicate`, {});
    expect((await ada.call("GET", `/v1/projects/${r.data.id}`)).data.name).toMatch(/\(copy\)$/);
    expect((await ada.call("DELETE", `/v1/projects/${r.data.id}`)).status).toBe(204);
  });
  it("hides a project from everyone else", async () => {
    for (const [method, path, data] of [["GET", "", undefined], ["PUT", "", { revision: 4, input: input() }], ["DELETE", "", undefined], ["GET", "/versions", undefined], ["GET", "/comments", undefined], ["POST", "/comments", { body: "hi" }], ["POST", "/duplicate", {}]] as const)
      expect((await eve.call(method, `/v1/projects/${project}${path}`, data)).status, `${method} ${path}`).toBe(404);
    expect((await eve.call("POST", "/v1/projects", { workspaceId: space, input: input() })).status).toBe(404);
    expect((await ada.call("GET", "/v1/projects/not-a-uuid")).status).toBe(404);
  });
});

describe("working together", () => {
  it("lets a viewer read and comment, but not change", async () => {
    const i = await ada.call("POST", `/v1/workspaces/${space}/invites`, { role: "viewer" });
    const path = `/v1/invites/${i.data.url.split("/").pop()}`;
    expect((await guest.call("GET", path)).data).toEqual({ workspace: "Personal", role: "viewer", by: "Ada" });
    expect((await guest.call("POST", path, {})).status).toBe(401);
    expect((await ada.call("POST", path, {})).status).toBe(200); // Already a member, so the link survives.
    expect((await ben.call("POST", path, {})).data.workspaceId).toBe(space);
    expect((await eve.call("POST", path, {})).status).toBe(404); // Works once.
    expect((await ben.call("GET", `/v1/projects/${project}`)).data.role).toBe("viewer");
    expect((await ben.call("PUT", `/v1/projects/${project}`, { revision: 4, input: input() })).status).toBe(403);
    expect((await ben.call("POST", `/v1/workspaces/${space}/invites`, { role: "editor" })).status).toBe(403);
    const cm = await ben.call("POST", `/v1/projects/${project}/comments`, { body: "Why not Flutter?", slot: "mobile" });
    expect(cm.data).toMatchObject({ by: "Ben", slot: "mobile" });
    expect((await ada.call("GET", `/v1/projects/${project}/comments`)).data).toHaveLength(1);
  });
  it("changes roles but always keeps an owner", async () => {
    expect((await ada.call("PATCH", `/v1/workspaces/${space}/members/${ben.id}`, { role: "editor" })).status).toBe(200);
    expect((await ben.call("PUT", `/v1/projects/${project}`, { revision: 4, input: input(undefined, { paid: { search: null } }) })).status).toBe(200);
    expect((await ada.call("DELETE", `/v1/workspaces/${space}/members/${ada.id}`)).status).toBe(409);
    expect((await ada.call("PATCH", `/v1/workspaces/${space}/members/${ada.id}`, { role: "viewer" })).status).toBe(409);
    expect((await ben.call("DELETE", `/v1/workspaces/${space}/members/${ada.id}`)).status).toBe(403);
    expect((await ben.call("DELETE", `/v1/workspaces/${space}/members/${ben.id}`)).status).toBe(204);
    expect((await ben.call("GET", `/v1/projects/${project}`)).status).toBe(404);
  });
  it("does not delete a workspace that still holds projects", async () => {
    expect((await ada.call("DELETE", `/v1/workspaces/${space}`)).status).toBe(409);
    const w = await ada.call("POST", "/v1/workspaces", { name: "Client work" });
    expect((await ada.call("POST", `/v1/projects/${project}/move`, { workspaceId: w.data.id })).status).toBe(200);
    expect((await ada.call("DELETE", `/v1/workspaces/${space}`)).status).toBe(204);
  });
});

describe("knowledge base upkeep", () => {
  it("is closed to ordinary people, and an edit marks saved projects as out of date", async () => {
    const tech = (await guest.call("GET", "/v1/technologies/paystack")).data as Technology;
    const edit = { data: { ...tech, cost: { ...tech.cost, note: "Changed for a test" } }, note: "New fee" };
    expect((await eve.call("PUT", "/v1/technologies/paystack", edit)).status).toBe(403);
    await db.update(schema.user).set({ role: "admin" }).where(eq(schema.user.id, eve.id));
    expect((await eve.call("PUT", "/v1/technologies/paystack", edit)).status).toBe(200);
    expect((await eve.call("PUT", "/v1/technologies/paystack", { ...edit, data: { ...edit.data, website: "nope" } })).status).toBe(422);
    const p = (await ada.call("GET", `/v1/projects/${project}`)).data;
    expect(p.outdated).toEqual(["Paystack"]);
    const fresh = await ada.call("POST", `/v1/projects/${project}/refresh`, { revision: p.revision });
    expect(fresh.data.outdated).toEqual([]);
    expect((await ada.call("GET", `/v1/projects/${project}`)).data.outdated).toEqual([]);
    expect(await seed()).toBe(0); // Seeding again leaves the edit alone.
    expect((await guest.call("GET", "/v1/technologies/paystack")).data.cost.note).toBe("Changed for a test");
    expect((await eve.call("POST", "/v1/technologies/paystack/verify", {})).data.verifiedAt).toBe(new Date().toISOString().slice(0, 10));
    expect((await guest.call("GET", "/v1/technologies/paystack/revisions")).data).toHaveLength(3);
  });
});

describe("AI service", () => {
  const fake = (reply: unknown): AiProvider => ({ name: "Fake", model: "fake", structured: async (_s, _p, schema) => schema.parse(reply), text: async (_s, p) => (p.includes("Paystack") ? "Start with Paystack." : "?") });
  const good = { ...analyseWithRules(TEXT).requirements, name: "Oja", budget: "flexible", region: "GH" };
  it("uses a valid answer, keeps stated facts and drops invented quotes", async () => {
    const a = await analyse(TEXT, fake({ requirements: good, stated: ["projectType"], evidence: [{ key: "payouts", quote: "get paid" }, { key: "maps", quote: "shows a map" }] }));
    expect(a.source).toBe("ai");
    expect(a.requirements).toMatchObject({ name: "Oja", budget: "limited", region: "NG" });
    expect(a.evidence.payouts).toBe("get paid");
    expect(a.evidence.maps).toBeUndefined();
  });
  it("falls back to the rules, and says so, when the answer is unusable", async () => {
    const a = await analyse(TEXT, fake({ requirements: { projectType: "spaceship" } }));
    expect(a.source).toBe("rules");
    expect(a.notice).toContain("built-in rules");
  });
  it("answers questions from the plan only", async () => {
    const b = (await guest.call("POST", "/v1/blueprint", input())).data as Blueprint;
    expect(planFacts(b, "free")).toContain("Paystack");
    expect((await ask(b, "free", "Where do I start?", fake(null))).answer).toBe("Start with Paystack.");
  });
});
