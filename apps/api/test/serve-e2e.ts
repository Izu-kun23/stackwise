/** Starts the API on an empty database of its own, for the browser tests. */
process.env.TEST_DATABASE_URL ??= "postgresql://stackwise:stackwise@localhost:5435/stackwise_e2e_test";
Object.assign(process.env, { DATABASE_URL: process.env.TEST_DATABASE_URL, NODE_ENV: "test", API_PORT: "4010", WEB_URL: "http://localhost:3110", AI_PROVIDER: "none", SMTP_URL: "" });
await (await import("./setup")).default();
await (await import("../src/db/seed")).seed();
await import("../src/server");
export {};
