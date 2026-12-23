import { zTechnology } from "@stackwise/core";
import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { adminOnly, signedIn, type Env } from "../auth";
import { catalog, forgetCatalog } from "../catalog";
import { db, schema } from "../db";
import { ApiError, body, notFound } from "../lib/http";

const t = schema.technology, rev = schema.technologyRevision;
const today = () => new Date().toISOString().slice(0, 10);
const note = z.string().trim().min(3, "Say what changed.").max(300);

export const technologyRoutes = new Hono<Env>()
  .get("/", async (c) => c.json(await catalog()))
  .get("/:id", async (c) => {
    const tech = (await catalog()).find((x) => x.id === c.req.param("id"));
    if (!tech) throw notFound("That technology");
    return c.json(tech);
  })
  .get("/:id/revisions", async (c) => c.json(await db.select({ id: rev.id, note: rev.note, createdAt: rev.createdAt, by: schema.user.name }).from(rev)
    .leftJoin(schema.user, eq(schema.user.id, rev.createdBy)).where(eq(rev.technologyId, c.req.param("id"))).orderBy(desc(rev.createdAt)).limit(50)))
  .post("/", signedIn, adminOnly, async (c) => {
    const input = await body(c, z.object({ data: zTechnology, note }));
    await db.transaction(async (tx) => {
      const [row] = await tx.insert(t).values({ id: input.data.id, data: input.data, edited: true, updatedBy: c.get("user").id }).onConflictDoNothing().returning({ id: t.id });
      if (!row) throw new ApiError(409, "already_exists", "A technology with that id already exists.");
      await tx.insert(rev).values({ technologyId: input.data.id, data: input.data, note: input.note, createdBy: c.get("user").id });
    });
    forgetCatalog();
    return c.json(input.data, 201);
  })
  .put("/:id", signedIn, adminOnly, async (c) => {
    const id = c.req.param("id");
    const input = await body(c, z.object({ data: zTechnology, note }));
    if (input.data.id !== id) throw new ApiError(422, "invalid_input", "The id cannot be changed, because saved projects refer to it.");
    await save(id, () => input.data, input.note, c.get("user").id);
    return c.json(input.data);
  })
  /** Records that someone compared the entry with the provider's site today and found it correct. */
  .post("/:id/verify", signedIn, adminOnly, async (c) => c.json(await save(c.req.param("id"), (old) => ({ ...old, verifiedAt: today(), verifiedFrom: old.verifiedFrom ?? old.pricingUrl ?? old.website }), "Checked against the provider, no change", c.get("user").id)));

async function save(id: string, change: (old: z.infer<typeof zTechnology>) => z.infer<typeof zTechnology>, why: string, by: string) {
  const data = await db.transaction(async (tx) => {
    const [row] = await tx.select().from(t).where(eq(t.id, id)).for("update");
    if (!row) throw notFound("That technology");
    const [first] = await tx.select({ id: rev.id }).from(rev).where(eq(rev.technologyId, id)).limit(1);
    // Keep the original too, so that the first edit can be undone.
    if (!first) await tx.insert(rev).values({ technologyId: id, data: row.data, note: "Original entry", createdAt: row.updatedAt });
    const next = change(row.data);
    await tx.update(t).set({ data: next, edited: true, updatedAt: new Date(), updatedBy: by }).where(eq(t.id, id));
    await tx.insert(rev).values({ technologyId: id, data: next, note: why, createdBy: by });
    return next;
  });
  forgetCatalog();
  return data;
}
