import { TYPE_FEATURES } from "./rules";
import { BUDGETS, EXPERIENCE, FEATURES, HOSTING_PREFS, PLATFORMS, PROJECT_TYPES, REGIONS, SCALES, SKILLS, type Analysis, type Feature, type ProjectType, type Question, type Requirements } from "../schema";

const options = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));

const ASKED: Feature[] = ["auth", "payments", "uploads", "messaging", "booking", "catalog", "maps", "video", "email", "reports", "ai", "offline"];

/** Follow-up questions for what the description left out. Ordered by how much the answer changes the result. */
export function openQuestions(a: Analysis): Question[] {
  const r = a.requirements;
  const missing = (f: string) => !a.known.includes(f);
  const small = ["portfolio", "landing", "blog"].includes(r.projectType);
  const q: Question[] = [];

  // Without these two facts any tool would be a guess, so they come first.
  if (missing("projectType")) q.push({ id: "projectType", field: "projectType", prompt: "Which of these is closest to what you are building?", why: "Your description does not say clearly, and this changes the tools more than anything else.", multiple: false, options: options(PROJECT_TYPES) });
  if (missing("projectType") && r.features.length < 3) q.push({ id: "features", field: "features", prompt: "What will people do in it?", why: "Each part needs a tool, and a part you do not need should not be recommended.", multiple: true, options: options(Object.fromEntries(ASKED.map((f) => [f, FEATURES[f]]))) });
  if (missing("platforms")) q.push({ id: "platforms", field: "platforms", prompt: "Where will people use it?", why: "A phone app needs different tools from a website.", multiple: true, options: options(PLATFORMS) });
  if (missing("budget")) q.push({ id: "budget", field: "budget", prompt: "What can you spend each month on services?", why: "This decides how strongly cost counts against each option.", multiple: false, options: options(BUDGETS) });
  if (missing("scale") && !small) q.push({ id: "scale", field: "scale", prompt: "How many people do you expect in the first year?", why: "Free plans run out at different sizes, and heavy traffic changes what is suitable.", multiple: false, options: options(SCALES) });
  if (missing("region") && r.features.some((f) => ["payments", "sms", "payouts"].includes(f))) q.push({ id: "region", field: "region", prompt: "Where will most customers be?", why: "Payment and SMS providers only work well in certain countries.", multiple: false, options: options(REGIONS) });
  if (r.projectType === "marketplace" && !a.evidence.payouts && missing("payouts")) q.push({ id: "payouts", field: "payouts", prompt: "Will sellers be paid through the platform?", why: "Paying sellers needs a provider that can split payments and check who they are.", multiple: false, options: [{ value: "yes", label: "Yes, the platform pays them" }, { value: "no", label: "No, buyers pay sellers directly" }] });
  if (missing("skills")) q.push({ id: "skills", field: "skills", prompt: "What do you already know?", why: "A familiar language usually beats a slightly better tool. Leave blank if you are open.", multiple: true, options: options(SKILLS) });
  if (missing("experience")) q.push({ id: "experience", field: "experience", prompt: "How experienced are you or your team?", why: "Beginners do better with fewer moving parts.", multiple: false, options: options(EXPERIENCE) });
  if (missing("hosting") && !small && (a.known.includes("experience") ? r.experience !== "beginner" : false)) q.push({ id: "hosting", field: "hosting", prompt: "Would you look after your own server?", why: "Your own server is the cheapest option, but updates and backups become your job.", multiple: false, options: options(HOSTING_PREFS) });
  return q;
}

/** Applies answers. An empty answer counts as "asked, no preference", so the question is not repeated. */
export function applyAnswers(a: Analysis, answers: Record<string, string[]>): Analysis {
  const r: Requirements = { ...a.requirements };
  const known = new Set(a.known);
  for (const [id, values] of Object.entries(answers)) {
    known.add(id);
    const v = values[0];
    if (id === "projectType" && v && v in TYPE_FEATURES) { r.projectType = v as ProjectType; r.features = [...new Set([...r.features, ...TYPE_FEATURES[r.projectType]])]; }
    else if (id === "features" && values.length) r.features = [...new Set([...r.features, ...(values as Feature[])])];
    else if (id === "platforms" && values.length) r.platforms = values as Requirements["platforms"];
    else if (id === "skills") r.skills = values as Requirements["skills"];
    else if (id === "payouts" && v) r.features = v === "no" ? r.features.filter((f) => f !== "payouts") : [...new Set([...r.features, "payouts" as const])];
    else if (v && ["budget", "scale", "region", "experience", "hosting"].includes(id)) Object.assign(r, { [id]: v });
  }
  if (answers.projectType?.length || answers.features?.length) {
    r.features = (Object.keys(FEATURES) as Feature[]).filter((f) => r.features.includes(f));
    const c = new Set(r.compliance);
    if (r.features.includes("auth")) c.add("personal");
    if (r.features.includes("payments")) c.add("payments");
    if (r.projectType === "fintech") c.add("finance");
    if (r.projectType === "health") c.add("health");
    r.compliance = [...c];
  }
  return { ...a, requirements: r, known: [...known] };
}
