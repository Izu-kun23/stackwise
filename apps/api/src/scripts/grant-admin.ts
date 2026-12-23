import { eq } from "drizzle-orm";
import { db, pool, schema } from "../db";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) { console.error("Usage: pnpm admin:grant person@example.com"); process.exit(1); }
const [row] = await db.update(schema.user).set({ role: "admin" }).where(eq(schema.user.email, email)).returning({ name: schema.user.name });
console.log(row ? `${row.name} can now edit the knowledge base.` : "No account uses that email address. Create the account first.");
await pool.end();
process.exitCode = row ? 0 : 1;
