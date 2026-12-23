import { getConnInfo } from "@hono/node-server/conninfo";
import type { Context, MiddlewareHandler } from "hono";
import { env } from "../env";
import { ApiError } from "./http";

export function clientIp(c: Context): string {
  const chain = (c.req.header("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  // Only the last entries were written by proxies we run. Anything before them could be made up by the caller.
  const hop = env.TRUSTED_PROXY_HOPS && chain.at(-env.TRUSTED_PROXY_HOPS);
  if (hop) return hop;
  try { return getConnInfo(c).remote.address ?? "unknown"; } catch { return "unknown"; }
}

/** Counts requests in memory. With more than one API process, move this to a shared store. */
export function limit(name: string, max: number, seconds: number): MiddlewareHandler {
  const hits = new Map<string, { count: number; reset: number }>();
  return async (c, next) => {
    const now = Date.now();
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    const key = clientIp(c);
    let h = hits.get(key);
    if (!h || h.reset < now) hits.set(key, (h = { count: 0, reset: now + seconds * 1000 }));
    if (++h.count > max && env.NODE_ENV !== "test") {
      const wait = Math.ceil((h.reset - now) / 1000);
      c.header("Retry-After", String(wait));
      throw new ApiError(429, "too_many_requests", `Too many requests (${name}). Try again in ${wait > 90 ? `${Math.ceil(wait / 60)} minutes` : `${wait} seconds`}.`);
    }
    await next();
  };
}
