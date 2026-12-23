import { buildBlueprint, DOCUMENTS, ENGINE_VERSION, generateDocuments, joinDocuments, zBlueprintInput } from "@stackwise/core";
import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { ai } from "../ai/provider";
import { analyse } from "../ai/analyse";
import { ask } from "../ai/ask";
import { catalog } from "../catalog";
import { db } from "../db";
import { body } from "../lib/http";
import { limit } from "../lib/limit";
import { mailEnabled } from "../lib/mail";
import { rates } from "../rates";

const zTier = z.enum(["free", "paid"]);

/** Everything a visitor can do without an account. Nothing here is stored. */
export const publicRoutes = new Hono()
  .get("/health", async (c) => { await db.execute(sql`select 1`); return c.json({ ok: true }); })
  .get("/meta", (c) => c.json({ engineVersion: ENGINE_VERSION, ai: ai ? { name: ai.name, model: ai.model } : null, email: mailEnabled }))
  .get("/rates", async (c) => c.json(await rates()))
  .post("/analyze", limit("project analysis", 20, 60), async (c) => {
    const { description } = await body(c, z.object({ description: z.string().trim().min(12, "Write at least one full sentence.").max(6000) }));
    return c.json(await analyse(description));
  })
  .post("/blueprint", limit("blueprints", 120, 60), async (c) => {
    const input = await body(c, zBlueprintInput);
    return c.json(buildBlueprint(input.analysis, await catalog(), input.overrides));
  })
  .post("/documents", limit("documents", 60, 60), async (c) => {
    const { input, tier } = await body(c, z.object({ input: zBlueprintInput, tier: zTier }));
    const docs = generateDocuments(buildBlueprint(input.analysis, await catalog(), input.overrides), tier, input.edits[tier]);
    return c.json({ titles: DOCUMENTS, documents: docs, combined: joinDocuments(docs) });
  })
  .post("/ask", limit("questions", 20, 3600), async (c) => {
    const { input, tier, question } = await body(c, z.object({ input: zBlueprintInput, tier: zTier, question: z.string().trim().min(3).max(1000) }));
    return c.json(await ask(buildBlueprint(input.analysis, await catalog(), input.overrides), tier, question));
  });
