import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createMiddleware } from "hono/factory";
import { db, schema } from "./db";
import { authSecret, env } from "./env";
import { ApiError, forbidden } from "./lib/http";
import { mailEnabled, sendMail } from "./lib/mail";

export const auth = betterAuth({
  appName: "Stackwise",
  baseURL: env.WEB_URL,
  basePath: "/api/auth",
  secret: authSecret,
  trustedOrigins: [env.WEB_URL],
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    revokeSessionsOnPasswordReset: true,
    ...(mailEnabled ? {
      sendResetPassword: async ({ user, url }: { user: { email: string }; url: string }) => {
        await sendMail(user.email, "Reset your Stackwise password", `Open this link to choose a new password:\n\n${url}\n\nIt works for one hour. If you did not ask for it, you can ignore this email.`);
      },
    } : {}),
  },
  user: {
    // People cannot set their own role. It is granted from the command line.
    additionalFields: { role: { type: "string", input: false, defaultValue: "user" } },
    deleteUser: { enabled: true },
  },
  rateLimit: { enabled: env.NODE_ENV === "production", window: 60, max: 60 },
  advanced: { ipAddress: { ipAddressHeaders: ["x-forwarded-for"] } },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await db.transaction(async (tx) => {
            const [w] = await tx.insert(schema.workspace).values({ name: "Personal" }).returning();
            await tx.insert(schema.workspaceMember).values({ workspaceId: w!.id, userId: user.id, role: "owner" });
          });
        },
      },
    },
  },
});

export interface SessionUser { id: string; name: string; email: string; role: string }
export type Env = { Variables: { user: SessionUser } };

export async function currentUser(headers: Headers): Promise<SessionUser | null> {
  const s = await auth.api.getSession({ headers });
  return s ? { id: s.user.id, name: s.user.name, email: s.user.email, role: (s.user as { role?: string }).role ?? "user" } : null;
}

export const signedIn = createMiddleware<Env>(async (c, next) => {
  const user = await currentUser(c.req.raw.headers);
  if (!user) throw new ApiError(401, "sign_in_required", "Sign in to continue.");
  c.set("user", user);
  await next();
});
export const adminOnly = createMiddleware<Env>(async (c, next) => {
  if (c.get("user").role !== "admin") throw forbidden("Only administrators can change the knowledge base.");
  await next();
});
