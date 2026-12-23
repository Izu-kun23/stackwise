import type { Technology } from "@stackwise/core";
import "server-only";

const base = process.env.API_URL ?? "http://127.0.0.1:4000";

/** Reads the knowledge base while a page is being built on the server. */
export async function getTechnologies(): Promise<Technology[]> {
  const res = await fetch(`${base}/api/v1/technologies`, { cache: "no-store" });
  if (!res.ok) throw new Error(`The API answered with status ${res.status}`);
  return res.json();
}
