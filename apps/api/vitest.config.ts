import { defineConfig } from "vitest/config";

const base = process.env.TEST_DATABASE_URL ?? "postgresql://stackwise:stackwise@localhost:5435/stackwise_test";
export default defineConfig({ test: { globalSetup: "./test/setup.ts", fileParallelism: false, env: { NODE_ENV: "test", DATABASE_URL: base, WEB_URL: "http://localhost:3100", AI_PROVIDER: "none" } } });
