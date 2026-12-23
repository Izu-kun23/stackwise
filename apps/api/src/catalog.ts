import type { Catalog } from "@stackwise/core";
import { asc } from "drizzle-orm";
import { db, schema } from "./db";
import { ApiError } from "./lib/http";

let cached: { at: number; list: Catalog } | null = null;

/** The knowledge base, kept in memory for a minute because every blueprint reads all of it. */
export async function catalog(): Promise<Catalog> {
  if (cached && Date.now() - cached.at < 60_000) return cached.list;
  const rows = await db.select({ data: schema.technology.data }).from(schema.technology).orderBy(asc(schema.technology.id));
  if (!rows.length) throw new ApiError(503, "catalogue_empty", "The technology knowledge base is empty. Run pnpm db:seed.");
  cached = { at: Date.now(), list: rows.map((r) => r.data) };
  return cached.list;
}
export const forgetCatalog = () => { cached = null; };
