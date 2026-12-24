import { buildBlueprint, diffStacks, SLOTS, TIER_NAMES, TIERS, withAllLevels, zBlueprintInput, zSlot, type Blueprint, type BlueprintInput, type Catalog, type Tier } from "@stackwise/core";
import { and, asc, desc, eq, inArray, max, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { signedIn, type Env } from "../auth";
import { catalog } from "../catalog";
import { db, schema, type Tx } from "../db";
import { needProject, needRole } from "../lib/access";
import { ApiError, body, forbidden, idParam, notFound } from "../lib/http";

const { project: p, projectVersion: v, projectComment: cm, user: u, workspaceMember: m } = schema;
const zLabel = z.string().trim().min(1).max(120);
const build = (i: BlueprintInput, list: Catalog) => buildBlueprint(i.analysis, list, i.overrides);
/** Compares without regard to key order, which PostgreSQL does not keep. */
const stable = (x: unknown): string => JSON.stringify(x, (_, val) => (val && typeof val === "object" && !Array.isArray(val) ? Object.fromEntries(Object.entries(val).sort(([a], [b]) => (a < b ? -1 : 1))) : val));
const same = (a: unknown, b: unknown) => stable(a) === stable(b);

/** Projects and versions saved when there were two levels gain the third one as they are read. */
function current<T extends { input: BlueprintInput; blueprint: Blueprint }>(row: T, list: Catalog): T {
  const input = zBlueprintInput.parse(row.input);
  return { ...row, input, blueprint: withAllLevels(row.blueprint, input, list) };
}
const totals = (b: typeof p.blueprint | typeof v.blueprint) => sql<Record<Tier, number[]>>`jsonb_build_object('free', jsonb_path_query_array(${b}, '$.stacks.free.costs[*].total'), 'affordable', jsonb_path_query_array(${b}, '$.stacks.affordable.costs[*].total'), 'paid', jsonb_path_query_array(${b}, '$.stacks.paid.costs[*].total'))`;

/** The saved picture is out of date when a technology it uses now has different facts or prices. */
function outdated(b: Blueprint, list: Catalog): string[] {
  const now = new Map(list.map((t) => [t.id, t]));
  const used = new Set(TIERS.flatMap((t) => b.stacks[t].picks.map((x) => x.techId)));
  return [...used].filter((id) => !same(now.get(id)?.cost, b.technologies[id]?.cost)).map((id) => b.technologies[id]?.name ?? id);
}

/** Describes a change in a few words, for the history. */
function describe(before: Blueprint, after: Blueprint, a: BlueprintInput, b: BlueprintInput): string {
  if (!same(a.analysis.requirements, b.analysis.requirements)) return "Requirements changed";
  const parts = TIERS.flatMap((t) => diffStacks(before.stacks[t], after.stacks[t]).changes.map((c) => {
    const name = c.after && after.technologies[c.after]?.name, slot = SLOTS[c.slot as keyof typeof SLOTS];
    return { tier: t, chosen: b.overrides[t][c.slot as keyof typeof SLOTS] !== a.overrides[t][c.slot as keyof typeof SLOTS], text: name ? `${slot} set to ${name}` : `${slot} removed` };
  }));
  const main = parts.filter((x) => x.chosen);
  const list = main.length ? main : parts;
  if (!list.length) return "Choices changed";
  return `${TIER_NAMES[list[0]!.tier]} stack: ${list.slice(0, 2).map((x) => x.text).join(", ")}${list.length > 2 ? ` and ${list.length - 2} more` : ""}`.slice(0, 120);
}

async function addVersion(tx: Tx, projectId: string, label: string, input: BlueprintInput, blueprint: Blueprint, userId: string) {
  const [top] = await tx.select({ n: max(v.number) }).from(v).where(eq(v.projectId, projectId));
  await tx.insert(v).values({ projectId, number: (top?.n ?? 0) + 1, label, input, blueprint, createdBy: userId });
}

/** Saves only if nobody else has saved since the caller last read the project. */
async function save(tx: Tx, id: string, revision: number, set: Partial<typeof p.$inferInsert>) {
  const [row] = await tx.update(p).set({ ...set, revision: sql`${p.revision} + 1`, updatedAt: new Date() }).where(and(eq(p.id, id), eq(p.revision, revision))).returning();
  if (!row) throw new ApiError(409, "changed_elsewhere", "Someone else changed this project. Reload it to see their changes before saving yours.");
  return row;
}

export const projectRoutes = new Hono<Env>()
  .use(signedIn)
  .get("/", async (c) => {
    const mine = db.select({ id: m.workspaceId }).from(m).where(eq(m.userId, c.get("user").id));
    // Only the few values a card shows are read, because each full blueprint is large.
    const b = p.blueprint;
    const rows = await db.select({
      id: p.id, name: p.name, workspaceId: p.workspaceId, updatedAt: p.updatedAt, createdAt: p.createdAt,
      summary: sql<string>`${b}#>>'{requirements,summary}'`, projectType: sql<string>`${b}#>>'{requirements,projectType}'`, scale: sql<string>`${b}#>>'{requirements,scale}'`,
      level: sql<number>`(${b}#>>'{complexity,level}')::int`,
      techs: sql<Record<Tier, string[]>>`jsonb_build_object('free', jsonb_path_query_array(${b}, '$.stacks.free.picks[*].techId'), 'affordable', jsonb_path_query_array(${b}, '$.stacks.affordable.picks[*].techId'), 'paid', jsonb_path_query_array(${b}, '$.stacks.paid.picks[*].techId'))`,
      costs: totals(b),
      versions: sql<number>`(select count(*)::int from project_version x where x.project_id = "project"."id")`,
    }).from(p).where(inArray(p.workspaceId, mine)).orderBy(desc(p.updatedAt)).limit(500);
    return c.json(rows);
  })
  .post("/", async (c) => {
    const { workspaceId, input } = await body(c, z.object({ workspaceId: z.uuid(), input: zBlueprintInput }));
    const userId = c.get("user").id;
    await needRole(workspaceId, userId, "editor");
    const blueprint = build(input, await catalog());
    const row = await db.transaction(async (tx) => {
      const [x] = await tx.insert(p).values({ workspaceId, name: input.analysis.requirements.name, input, blueprint, createdBy: userId }).returning();
      await addVersion(tx, x!.id, "First version", input, blueprint, userId);
      return x!;
    });
    return c.json({ id: row.id }, 201);
  })
  .get("/:id", async (c) => {
    const { project, role } = await needProject(idParam(c, "id", "That project"), c.get("user").id, "viewer");
    const list = await catalog(), now = current(project, list);
    return c.json({ ...now, role, outdated: outdated(now.blueprint, list) });
  })
  .put("/:id", async (c) => {
    const userId = c.get("user").id, id = idParam(c, "id", "That project");
    const list = await catalog(), project = current((await needProject(id, userId, "editor")).project, list);
    const { input, revision } = await body(c, z.object({ input: zBlueprintInput, revision: z.number().int() }));
    const old = project.input;
    const structural = !same(input.analysis, old.analysis) || !same(input.overrides, old.overrides);
    // Moving boxes on the diagram keeps the saved prices and does not fill the history.
    const blueprint = structural ? build(input, list) : project.blueprint;
    const row = await db.transaction(async (tx) => {
      const x = await save(tx, id, revision, { input, blueprint, name: input.analysis.requirements.name });
      if (structural) await addVersion(tx, id, describe(project.blueprint, blueprint, old, input), input, blueprint, userId);
      return x;
    });
    return c.json({ ...row, outdated: outdated(row.blueprint, list) });
  })
  /** Runs the plan again with today's knowledge base. */
  .post("/:id/refresh", async (c) => {
    const userId = c.get("user").id, id = idParam(c, "id", "That project");
    const { project } = await needProject(id, userId, "editor");
    const { revision } = await body(c, z.object({ revision: z.number().int() }));
    const blueprint = build(zBlueprintInput.parse(project.input), await catalog());
    const row = await db.transaction(async (tx) => {
      const x = await save(tx, id, revision, { blueprint });
      await addVersion(tx, id, "Updated to current prices", project.input, blueprint, userId);
      return x;
    });
    return c.json({ ...row, outdated: [] });
  })
  .post("/:id/move", async (c) => {
    const userId = c.get("user").id, id = idParam(c, "id", "That project");
    await needProject(id, userId, "editor");
    const { workspaceId } = await body(c, z.object({ workspaceId: z.uuid() }));
    await needRole(workspaceId, userId, "editor");
    await db.update(p).set({ workspaceId }).where(eq(p.id, id));
    return c.json({ id, workspaceId });
  })
  .post("/:id/duplicate", async (c) => {
    const userId = c.get("user").id;
    const { project } = await needProject(idParam(c, "id", "That project"), userId, "editor");
    const input = structuredClone(project.input);
    const name = `${project.name.slice(0, 73)} (copy)`;
    input.analysis.requirements.name = name;
    const blueprint = { ...project.blueprint, requirements: input.analysis.requirements };
    const row = await db.transaction(async (tx) => {
      const [x] = await tx.insert(p).values({ workspaceId: project.workspaceId, name, input, blueprint, createdBy: userId }).returning();
      await addVersion(tx, x!.id, `Copied from ${project.name}`.slice(0, 120), input, blueprint, userId);
      return x!;
    });
    return c.json({ id: row.id }, 201);
  })
  .delete("/:id", async (c) => {
    const id = idParam(c, "id", "That project");
    await needProject(id, c.get("user").id, "editor");
    await db.delete(p).where(eq(p.id, id));
    return c.body(null, 204);
  })

  .get("/:id/versions", async (c) => {
    const id = idParam(c, "id", "That project");
    await needProject(id, c.get("user").id, "viewer");
    return c.json(await db.select({
      id: v.id, number: v.number, label: v.label, createdAt: v.createdAt, by: u.name,
      costs: totals(v.blueprint),
    }).from(v).leftJoin(u, eq(u.id, v.createdBy)).where(eq(v.projectId, id)).orderBy(desc(v.number)).limit(200));
  })
  /** Marks the current state with a name of the person's choosing. */
  .post("/:id/versions", async (c) => {
    const id = idParam(c, "id", "That project"), userId = c.get("user").id;
    await needProject(id, userId, "editor");
    const { label } = await body(c, z.object({ label: zLabel }));
    await db.transaction(async (tx) => {
      const [now] = await tx.select().from(p).where(eq(p.id, id)).for("update");
      if (!now) throw notFound("That project");
      await addVersion(tx, id, label, now.input, now.blueprint, userId);
    });
    return c.json({ ok: true }, 201);
  })
  .get("/:id/versions/:versionId", async (c) => {
    const id = idParam(c, "id", "That project");
    await needProject(id, c.get("user").id, "viewer");
    return c.json(await version(id, idParam(c, "versionId", "That version")));
  })
  .post("/:id/versions/:versionId/restore", async (c) => {
    const id = idParam(c, "id", "That project"), userId = c.get("user").id;
    await needProject(id, userId, "editor");
    const { revision } = await body(c, z.object({ revision: z.number().int() }));
    const old = await version(id, idParam(c, "versionId", "That version"));
    const row = await db.transaction(async (tx) => {
      const x = await save(tx, id, revision, { input: old.input, blueprint: old.blueprint, name: old.input.analysis.requirements.name });
      await addVersion(tx, id, `Restored version ${old.number}`, old.input, old.blueprint, userId);
      return x;
    });
    return c.json({ ...row, outdated: outdated(row.blueprint, await catalog()) });
  })

  .get("/:id/comments", async (c) => {
    const id = idParam(c, "id", "That project");
    await needProject(id, c.get("user").id, "viewer");
    return c.json(await db.select({ id: cm.id, slot: cm.slot, body: cm.body, createdAt: cm.createdAt, userId: cm.userId, by: u.name }).from(cm).leftJoin(u, eq(u.id, cm.userId)).where(eq(cm.projectId, id)).orderBy(asc(cm.createdAt)).limit(500));
  })
  // Anyone who can see the project can discuss it.
  .post("/:id/comments", async (c) => {
    const id = idParam(c, "id", "That project"), user = c.get("user");
    await needProject(id, user.id, "viewer");
    const input = await body(c, z.object({ body: z.string().trim().min(1, "Write something first.").max(4000), slot: zSlot.nullable().default(null) }));
    const [row] = await db.insert(cm).values({ projectId: id, userId: user.id, ...input }).returning();
    return c.json({ ...row!, by: user.name }, 201);
  })
  .delete("/:id/comments/:commentId", async (c) => {
    const id = idParam(c, "id", "That project"), userId = c.get("user").id;
    const { role } = await needProject(id, userId, "viewer");
    const where = and(eq(cm.projectId, id), eq(cm.id, idParam(c, "commentId", "That comment")));
    const [row] = await db.select().from(cm).where(where);
    if (!row) throw notFound("That comment");
    if (row.userId !== userId && role !== "owner") throw forbidden("You can only delete your own comments.");
    await db.delete(cm).where(where);
    return c.body(null, 204);
  });

async function version(projectId: string, id: string) {
  const [row] = await db.select().from(v).where(and(eq(v.projectId, projectId), eq(v.id, id)));
  if (!row) throw notFound("That version");
  return current(row, await catalog());
}
