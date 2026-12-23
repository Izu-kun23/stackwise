import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";

export const auth = createAuthClient({ basePath: "/api/auth", plugins: [inferAdditionalFields({ user: { role: { type: "string", input: false } } })] });

/** Only follow addresses inside this site after signing in. */
export const safeNext = (v: string | null | undefined) => (v && /^\/(?![/\\])/.test(v) ? v : "/dashboard");
