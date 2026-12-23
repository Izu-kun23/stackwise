import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import { auth } from "./auth";
import { env } from "./env";
import { ApiError } from "./lib/http";
import { publicRoutes } from "./routes/public";
import { projectRoutes } from "./routes/projects";
import { technologyRoutes } from "./routes/technologies";
import { inviteRoutes, workspaceRoutes } from "./routes/workspaces";

export const app = new Hono().basePath("/api");

app.use(secureHeaders());
app.use(cors({ origin: env.WEB_URL, credentials: true }));
app.use(csrf({ origin: env.WEB_URL }));
app.use(bodyLimit({ maxSize: 512 * 1024, onError: () => { throw new ApiError(413, "too_large", "That is more information than can be sent at once."); } }));

app.on(["GET", "POST"], "/auth/*", (c) => auth.handler(c.req.raw));
app.route("/v1", publicRoutes);
app.route("/v1/technologies", technologyRoutes);
app.route("/v1/workspaces", workspaceRoutes);
app.route("/v1/invites", inviteRoutes);
app.route("/v1/projects", projectRoutes);

app.notFound((c) => c.json({ error: { code: "not_found", message: "There is nothing at this address." } }, 404));
app.onError((e, c) => {
  if (e instanceof ApiError) return c.json({ error: { code: e.code, message: e.message, details: e.details } }, e.status);
  if (e instanceof HTTPException) return c.json({ error: { code: "refused", message: "The request was refused." } }, e.status);
  console.error(e);
  return c.json({ error: { code: "server_error", message: "Something went wrong on our side. Try again." } }, 500);
});
