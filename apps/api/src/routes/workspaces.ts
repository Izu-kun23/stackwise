import { createHash, randomBytes } from "node:crypto";
import { and, asc, count, eq, gt, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { signedIn, type Env } from "../auth";
import { db, schema, type Tx } from "../db";
import { env } from "../env";
import { needRole } from "../lib/access";
import { ApiError, body, idParam, notFound } from "../lib/http";
import { limit } from "../lib/limit";

const { workspace: w, workspaceMember: m, workspaceInvite: inv, user: u, project: p } = schema;
const zName = z.object({ name: z.string().trim().min(1, "Enter a name.").max(60) });
const zRole = z.enum(["owner", "editor", "viewer"]);
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** A workspace must always keep an owner. The rows are locked so that two owners cannot leave at the same moment. */
async function keepAnOwner(tx: Tx, workspaceId: string, userId: string) {
  const owners = await tx.select({ id: m.userId }).from(m).where(and(eq(m.workspaceId, workspaceId), eq(m.role, "owner"))).for("update");
  if (owners.length === 1 && owners[0]!.id === userId) throw new ApiError(409, "last_owner", "This is the only owner. Make someone else an owner first.");
}

export const workspaceRoutes = new Hono<Env>()
  .use(signedIn)
  .get("/", async (c) => {
    const rows = await db.select({ id: w.id, name: w.name, role: m.role, createdAt: w.createdAt,
      projects: sql<number>`(select count(*)::int from ${p} where ${p.workspaceId} = ${w.id})`,
      members: sql<number>`(select count(*)::int from workspace_member x where x.workspace_id = ${w.id})`,
    }).from(m).innerJoin(w, eq(w.id, m.workspaceId)).where(eq(m.userId, c.get("user").id)).orderBy(asc(w.createdAt));
    return c.json(rows);
  })
  .post("/", async (c) => {
    const { name } = await body(c, zName);
    const row = await db.transaction(async (tx) => {
      const [x] = await tx.insert(w).values({ name }).returning();
      await tx.insert(m).values({ workspaceId: x!.id, userId: c.get("user").id, role: "owner" });
      return x!;
    });
    return c.json({ ...row, role: "owner", projects: 0, members: 1 }, 201);
  })
  .get("/:id", async (c) => {
    const id = idParam(c, "id", "That workspace"), role = await needRole(id, c.get("user").id, "viewer");
    const [row] = await db.select().from(w).where(eq(w.id, id));
    const members = await db.select({ userId: m.userId, name: u.name, email: u.email, role: m.role, joinedAt: m.joinedAt }).from(m).innerJoin(u, eq(u.id, m.userId)).where(eq(m.workspaceId, id)).orderBy(asc(m.joinedAt));
    const invites = role === "owner" ? await db.select({ id: inv.id, role: inv.role, expiresAt: inv.expiresAt }).from(inv).where(and(eq(inv.workspaceId, id), gt(inv.expiresAt, new Date()))).orderBy(asc(inv.createdAt)) : [];
    return c.json({ ...row!, role, members, invites });
  })
  .patch("/:id", async (c) => {
    const id = idParam(c, "id", "That workspace");
    await needRole(id, c.get("user").id, "owner");
    const [row] = await db.update(w).set(await body(c, zName)).where(eq(w.id, id)).returning();
    return c.json(row);
  })
  .delete("/:id", async (c) => {
    const id = idParam(c, "id", "That workspace");
    await needRole(id, c.get("user").id, "owner");
    const [n] = await db.select({ n: count() }).from(p).where(eq(p.workspaceId, id));
    if (n!.n) throw new ApiError(409, "not_empty", "Move or delete the projects in this workspace first.");
    await db.delete(w).where(eq(w.id, id));
    return c.body(null, 204);
  })
  .patch("/:id/members/:userId", async (c) => {
    const id = idParam(c, "id", "That workspace"), userId = c.req.param("userId");
    await needRole(id, c.get("user").id, "owner");
    const { role } = await body(c, z.object({ role: zRole }));
    await db.transaction(async (tx) => {
      if (role !== "owner") await keepAnOwner(tx, id, userId);
      const [row] = await tx.update(m).set({ role }).where(and(eq(m.workspaceId, id), eq(m.userId, userId))).returning();
      if (!row) throw notFound("That member");
    });
    return c.json({ userId, role });
  })
  /** Removes someone, or lets a person leave. */
  .delete("/:id/members/:userId", async (c) => {
    const id = idParam(c, "id", "That workspace"), userId = c.req.param("userId");
    await needRole(id, c.get("user").id, userId === c.get("user").id ? "viewer" : "owner");
    await db.transaction(async (tx) => {
      await keepAnOwner(tx, id, userId);
      const [row] = await tx.delete(m).where(and(eq(m.workspaceId, id), eq(m.userId, userId))).returning();
      if (!row) throw notFound("That member");
    });
    return c.body(null, 204);
  })
  .post("/:id/invites", async (c) => {
    const id = idParam(c, "id", "That workspace");
    await needRole(id, c.get("user").id, "owner");
    const { role } = await body(c, z.object({ role: zRole.exclude(["owner"]) }));
    const token = randomBytes(24).toString("base64url");
    const [row] = await db.insert(inv).values({ workspaceId: id, role, tokenHash: hash(token), createdBy: c.get("user").id, expiresAt: new Date(Date.now() + 7 * 86_400_000) }).returning();
    return c.json({ id: row!.id, role, expiresAt: row!.expiresAt, url: `${env.WEB_URL}/invite/${token}` }, 201);
  })
  .delete("/:id/invites/:inviteId", async (c) => {
    const id = idParam(c, "id", "That workspace");
    await needRole(id, c.get("user").id, "owner");
    await db.delete(inv).where(and(eq(inv.workspaceId, id), eq(inv.id, idParam(c, "inviteId", "That invitation"))));
    return c.body(null, 204);
  });

async function openInvite(token: string) {
  const [row] = await db.select({ id: inv.id, role: inv.role, workspaceId: inv.workspaceId, workspace: w.name, by: u.name }).from(inv)
    .innerJoin(w, eq(w.id, inv.workspaceId)).leftJoin(u, eq(u.id, inv.createdBy)).where(and(eq(inv.tokenHash, hash(token)), gt(inv.expiresAt, new Date())));
  if (!row) throw new ApiError(404, "invite_invalid", "This invitation has expired or has already been used. Ask for a new link.");
  return row;
}

export const inviteRoutes = new Hono<Env>()
  .use(limit("invitations", 30, 60))
  .get("/:token", async (c) => { const { workspace, role, by } = await openInvite(c.req.param("token")); return c.json({ workspace, role, by }); })
  .post("/:token", signedIn, async (c) => {
    const i = await openInvite(c.req.param("token"));
    await db.transaction(async (tx) => {
      const added = await tx.insert(m).values({ workspaceId: i.workspaceId, userId: c.get("user").id, role: i.role }).onConflictDoNothing().returning();
      if (!added.length) return; // Already a member, so leave the link for the person it was meant for.
      const used = await tx.delete(inv).where(eq(inv.id, i.id)).returning();
      if (!used.length) throw new ApiError(404, "invite_invalid", "This invitation has just been used by someone else.");
    });
    return c.json({ workspaceId: i.workspaceId });
  });
