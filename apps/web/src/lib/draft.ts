import { zBlueprintInput, type BlueprintInput } from "@stackwise/core";

/** A visitor's plan lives only in their own browser until they save it to an account. */
const KEY = "stackwise.draft.v1", TEXT = "stackwise.text.v1";

export function readDraft(): BlueprintInput | null {
  try { const r = zBlueprintInput.safeParse(JSON.parse(localStorage.getItem(KEY) ?? "null")); return r.success ? r.data : null; } catch { return null; }
}
export function writeDraft(d: BlueprintInput | null) {
  try { if (d) localStorage.setItem(KEY, JSON.stringify(d)); else localStorage.removeItem(KEY); } catch { /* Private browsing can refuse storage. The page still works. */ }
}
export const passText = { set: (t: string) => { try { sessionStorage.setItem(TEXT, t); } catch { /* as above */ } }, take: () => { try { const t = sessionStorage.getItem(TEXT); sessionStorage.removeItem(TEXT); return t; } catch { return null; } } };
