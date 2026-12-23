import type { Analysis, Blueprint, BlueprintInput, DocumentKey, Technology, Tier } from "@stackwise/core";

export class ApiFailure extends Error {
  constructor(public status: number, public code: string, message: string, public details?: { path: string; message: string }[]) { super(message); }
}

export async function call<T>(method: string, path: string, data?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, { method, credentials: "same-origin", ...(data !== undefined ? { headers: { "content-type": "application/json" }, body: JSON.stringify(data) } : {}) });
  } catch { throw new ApiFailure(0, "offline", "The server could not be reached. Check your connection and try again."); }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) {
    const e = json?.error;
    const detail = Array.isArray(e?.details) && e.details[0]?.message ? ` ${e.details[0].message}` : "";
    throw new ApiFailure(res.status, e?.code ?? "server_error", e?.code === "invalid_input" && detail ? detail.trim() : (e?.message ?? "The server is not answering properly. Try again shortly."), e?.details);
  }
  return json as T;
}
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");

export type Role = "owner" | "editor" | "viewer";
export interface Meta { engineVersion: string; ai: { name: string; model: string } | null; email: boolean }
export interface Workspace { id: string; name: string; role: Role; projects: number; members: number }
export interface WorkspaceDetail { id: string; name: string; role: Role; members: { userId: string; name: string; email: string; role: Role; joinedAt: string }[]; invites: { id: string; role: Role; expiresAt: string }[] }
export interface ProjectCard { id: string; name: string; workspaceId: string; updatedAt: string; createdAt: string; summary: string; projectType: string; scale: string; level: number; free: string[]; paid: string[]; freeCosts: number[]; paidCosts: number[]; versions: number }
export interface Project { id: string; workspaceId: string; name: string; input: BlueprintInput; blueprint: Blueprint; revision: number; updatedAt: string; outdated: string[]; role?: Role }
export interface Version { id: string; number: number; label: string; createdAt: string; by: string | null; freeCosts: number[]; paidCosts: number[] }
export interface Comment { id: string; slot: string | null; body: string; createdAt: string; userId: string | null; by: string | null }
export interface Documents { titles: Record<DocumentKey, string>; documents: Record<DocumentKey, string>; combined: string }

export const api = {
  meta: () => call<Meta>("GET", "/meta"),
  analyze: (description: string) => call<Analysis>("POST", "/analyze", { description }),
  blueprint: (input: BlueprintInput) => call<Blueprint>("POST", "/blueprint", input),
  documents: (input: BlueprintInput, tier: Tier) => call<Documents>("POST", "/documents", { input, tier }),
  ask: (input: BlueprintInput, tier: Tier, question: string) => call<{ answer: string; model: string }>("POST", "/ask", { input, tier, question }),
  technologies: () => call<Technology[]>("GET", "/technologies"),
};
