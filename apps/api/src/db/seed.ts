import { pathToFileURL } from "node:url";
import { seedCatalog } from "@stackwise/core";
import { sql } from "drizzle-orm";
import { db, pool, schema } from "./index";

/** Adds new technologies and refreshes the ones nobody has edited. Safe to run again. */
export async function seed(): Promise<number> {
  const t = schema.technology;
  const rows = await db.insert(t).values(seedCatalog.map((data) => ({ id: data.id, data }))).onConflictDoUpdate({
    target: t.id, set: { data: sql`excluded.data`, updatedAt: sql`now()` },
    setWhere: sql`${t.edited} = false and ${t.data} is distinct from excluded.data`,
  }).returning({ id: t.id });
  return rows.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`Knowledge base: ${await seed()} entries added or refreshed.`);
  await pool.end();
}
