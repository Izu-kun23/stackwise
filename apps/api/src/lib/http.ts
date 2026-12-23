import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { z } from "zod";

export class ApiError extends Error {
  constructor(public status: ContentfulStatusCode, public code: string, message: string, public details?: unknown) { super(message); }
}
export const notFound = (what: string) => new ApiError(404, "not_found", `${what} was not found.`);
export const forbidden = (message = "You do not have permission to do that.") => new ApiError(403, "forbidden", message);

/** Reads and checks a JSON body. */
export async function body<S extends z.ZodType>(c: Context, schema: S): Promise<z.output<S>> {
  const raw = await c.req.json().catch(() => { throw new ApiError(400, "invalid_json", "The request body is not valid JSON."); });
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new ApiError(422, "invalid_input", "Some of the information is missing or not valid.", parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })));
  return parsed.data;
}

const uuid = z.uuid();
/** Reads an id from the path. A malformed id is simply something that does not exist. */
export function idParam(c: Context, name: string, what: string): string {
  const v = uuid.safeParse(c.req.param(name));
  if (!v.success) throw notFound(what);
  return v.data;
}
