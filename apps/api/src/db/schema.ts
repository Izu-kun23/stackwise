import type { Blueprint, BlueprintInput, Technology } from "@stackwise/core";
import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

const at = (name: string) => timestamp(name, { withTimezone: true });
const created = () => at("created_at").notNull().defaultNow();
const updated = () => at("updated_at").notNull().defaultNow();

/* ---------- Accounts (the shape Better Auth expects) ---------- */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("user"),
  createdAt: created(),
  updatedAt: updated(),
});
export const session = pgTable("session", {
  id: text("id").primaryKey(),
  token: text("token").notNull().unique(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  expiresAt: at("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("session_user").on(t.userId)]);
export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: at("access_token_expires_at"),
  refreshTokenExpiresAt: at("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("account_user").on(t.userId)]);
export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: at("expires_at").notNull(),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("verification_identifier").on(t.identifier)]);

/* ---------- Knowledge base ---------- */

export const technology = pgTable("technology", {
  id: text("id").primaryKey(),
  data: jsonb("data").$type<Technology>().notNull(),
  /** Set once someone edits the entry here, so that seeding never overwrites their work. */
  edited: boolean("edited").notNull().default(false),
  updatedAt: updated(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
});
export const technologyRevision = pgTable("technology_revision", {
  id: uuid("id").primaryKey().defaultRandom(),
  technologyId: text("technology_id").notNull().references(() => technology.id, { onDelete: "cascade" }),
  data: jsonb("data").$type<Technology>().notNull(),
  note: text("note").notNull(),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: created(),
}, (t) => [index("technology_revision_technology").on(t.technologyId, t.createdAt)]);

/* ---------- Workspaces ---------- */

export const memberRole = pgEnum("member_role", ["owner", "editor", "viewer"]);

export const workspace = pgTable("workspace", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  createdAt: created(),
});
export const workspaceMember = pgTable("workspace_member", {
  workspaceId: uuid("workspace_id").notNull().references(() => workspace.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  role: memberRole("role").notNull(),
  joinedAt: at("joined_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.workspaceId, t.userId] }), index("workspace_member_user").on(t.userId)]);
export const workspaceInvite = pgTable("workspace_invite", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspace.id, { onDelete: "cascade" }),
  /** Only a hash is kept. The link itself is shown once, to the person who made it. */
  tokenHash: text("token_hash").notNull().unique(),
  role: memberRole("role").notNull(),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  expiresAt: at("expires_at").notNull(),
  createdAt: created(),
}, (t) => [index("workspace_invite_workspace").on(t.workspaceId)]);

/* ---------- Projects ---------- */

export const project = pgTable("project", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspace.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  input: jsonb("input").$type<BlueprintInput>().notNull(),
  blueprint: jsonb("blueprint").$type<Blueprint>().notNull(),
  /** Goes up with every save. A save based on an older number is refused, so two people cannot overwrite each other. */
  revision: integer("revision").notNull().default(1),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("project_workspace").on(t.workspaceId, t.updatedAt)]);
export const projectVersion = pgTable("project_version", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => project.id, { onDelete: "cascade" }),
  number: integer("number").notNull(),
  label: text("label").notNull(),
  input: jsonb("input").$type<BlueprintInput>().notNull(),
  blueprint: jsonb("blueprint").$type<Blueprint>().notNull(),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: created(),
}, (t) => [uniqueIndex("project_version_number").on(t.projectId, t.number)]);
export const projectComment = pgTable("project_comment", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => project.id, { onDelete: "cascade" }),
  /** The part of the stack being discussed, or null for the whole project. */
  slot: text("slot"),
  body: text("body").notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: created(),
}, (t) => [index("project_comment_project").on(t.projectId, t.createdAt)]);

/** Exchange rates and other small values worth keeping between restarts. */
export const cache = pgTable("cache", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull().default(sql`'{}'::jsonb`),
  updatedAt: updated(),
});
