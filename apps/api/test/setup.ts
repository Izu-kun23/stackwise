import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

/** Builds an empty test database for every run. It refuses any database whose name does not end in _test. */
export default async function setup() {
  const url = new URL(process.env.TEST_DATABASE_URL ?? "postgresql://stackwise:stackwise@localhost:5435/stackwise_test");
  const name = url.pathname.slice(1);
  if (!/^\w+_test$/.test(name)) throw new Error("The test database name must end in _test.");
  const admin = new URL(url); admin.pathname = "/postgres";
  const a = new pg.Client({ connectionString: admin.href });
  await a.connect();
  await a.query(`drop database if exists ${name} with (force)`);
  await a.query(`create database ${name}`);
  await a.end();
  const pool = new pg.Pool({ connectionString: url.href });
  await migrate(drizzle(pool), { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)) });
  await pool.end();
}
