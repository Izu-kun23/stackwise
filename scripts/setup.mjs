import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const run = (cmd, args) => {
  console.log(`\n> ${cmd} ${args.join(" ")}`);
  const r = spawnSync(cmd, args, { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
  if (r.status !== 0) { console.error(`\nStopped, because "${cmd} ${args.join(" ")}" failed.`); process.exit(1); }
};

if (!existsSync(`${root}.env`)) {
  writeFileSync(`${root}.env`, readFileSync(`${root}.env.example`, "utf8").replace(/^AUTH_SECRET=$/m, `AUTH_SECRET=${randomBytes(32).toString("base64url")}`), { mode: 0o600 });
  console.log("Created .env with a new secret.");
} else console.log("Keeping your existing .env.");

run("pnpm", ["install"]);
// Start the bundled database unless .env points somewhere else.
const url = readFileSync(`${root}.env`, "utf8").match(/^DATABASE_URL=(.*)$/m)?.[1] ?? "";
if (/@(localhost|127\.0\.0\.1):5435\//.test(url)) run("docker", ["compose", "up", "-d", "--wait", "db"]);
run("pnpm", ["db:migrate"]);
run("pnpm", ["db:seed"]);
console.log("\nReady. Start it with: pnpm dev\nThen open http://localhost:3100");
