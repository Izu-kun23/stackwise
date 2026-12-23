import { serve } from "@hono/node-server";
import { ai } from "./ai/provider";
import { app } from "./app";
import { pool } from "./db";
import { env } from "./env";

const server = serve({ fetch: app.fetch, port: env.API_PORT, hostname: env.API_HOST }, (i) => {
  console.log(`Stackwise API on http://${env.API_HOST}:${i.port}. Analysis: ${ai ? `${ai.name} (${ai.model}), with rules as a fallback` : "built-in rules"}.`);
});

const stop = () => { server.close(() => void pool.end().then(() => process.exit(0))); setTimeout(() => process.exit(0), 5000).unref(); };
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
