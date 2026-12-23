import { and, eq } from "drizzle-orm";
import { db, schema } from "../db";
import { forbidden, notFound } from "./http";

export type Role = "owner" | "editor" | "viewer";
const RANK: Record<Role, number> = { viewer: 0, editor: 1, owner: 2 };

/** Finds the person's role, or answers "not found" so that nobody can learn which ids exist. */
export async function needRole(workspaceId: string, userId: string, least: Role, what = "That workspace"): Promise<Role> {
  const m = schema.workspaceMember;
  const [row] = await db.select({ role: m.role }).from(m).where(and(eq(m.workspaceId, workspaceId), eq(m.userId, userId)));
  if (!row) throw notFound(what);
  if (RANK[row.role] < RANK[least]) throw forbidden(least === "owner" ? "Only an owner of this workspace can do that." : "You can view this workspace but not change it.");
  return row.role;
}

export async function needProject(projectId: string, userId: string, least: Role) {
  const [row] = await db.select().from(schema.project).where(eq(schema.project.id, projectId));
  if (!row) throw notFound("That project");
  return { project: row, role: await needRole(row.workspaceId, userId, least, "That project") };
}
