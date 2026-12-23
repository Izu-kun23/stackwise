import { BUDGETS, EXPERIENCE, HOSTING_PREFS, PLATFORMS, REGIONS, SCALES, SKILLS, type Analysis, type Question, type Requirements } from "../schema";

const options = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));

/** Follow-up questions for what the description left out. Ordered by how much the answer changes the result. */
export function openQuestions(a: Analysis): Question[] {
  const r = a.requirements;
  const missing = (f: string) => !a.known.includes(f);
  const small = ["portfolio", "landing", "blog"].includes(r.projectType);
  const q: Question[] = [];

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
    if (id === "platforms" && values.length) r.platforms = values as Requirements["platforms"];
    else if (id === "skills") r.skills = values as Requirements["skills"];
    else if (id === "payouts" && v) r.features = v === "no" ? r.features.filter((f) => f !== "payouts") : [...new Set([...r.features, "payouts" as const])];
    else if (v && ["budget", "scale", "region", "experience", "hosting"].includes(id)) Object.assign(r, { [id]: v });
  }
  return { ...a, requirements: r, known: [...known] };
}
