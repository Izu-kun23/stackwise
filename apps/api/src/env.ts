import { z } from "zod";

const blank = (v: unknown) => (v === "" ? undefined : v);
const text = z.preprocess(blank, z.string().optional());

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().default(4000),
  API_HOST: z.string().default("127.0.0.1"),
  WEB_URL: z.url().default("http://localhost:3100").transform((u) => u.replace(/\/$/, "")),
  DATABASE_URL: z.string().default("postgresql://stackwise:stackwise@localhost:5435/stackwise"),
  AUTH_SECRET: text,
  /** Proxies in front of the API that add to X-Forwarded-For. The Next.js app is one. */
  TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).default(1),
  AI_PROVIDER: z.preprocess(blank, z.enum(["none", "anthropic", "openai-compatible"]).default("none")),
  AI_MODEL: text,
  AI_BASE_URL: text,
  AI_API_KEY: text,
  SMTP_URL: text,
  MAIL_FROM: z.string().default("Stackwise <no-reply@localhost>"),
});

export const env = schema.parse(process.env);
if (env.NODE_ENV === "production" && (env.AUTH_SECRET?.length ?? 0) < 32) throw new Error("Set AUTH_SECRET to at least 32 random characters before running in production.");
export const authSecret = env.AUTH_SECRET ?? "development-only-secret-do-not-use-in-production";
