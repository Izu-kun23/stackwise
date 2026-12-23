import type { Technology } from "../schema";
import type { NeedTag } from "./needs";

type Tags = Partial<Record<NeedTag, string>>;
type Input = Omit<Technology, "ratings" | "strong" | "weak" | "cost" | "verifiedAt" | "verifiedFrom" | "integrations" | "hosts" | "runtime" | "regions" | "quickstart" | "languages"> &
  Partial<Pick<Technology, "integrations" | "hosts" | "runtime" | "regions" | "quickstart" | "languages" | "verifiedAt" | "verifiedFrom">> & {
    /** learning, maintenance, scalability, performance, developer experience, maturity, documentation, lock-in */
    ratings: [number, number, number, number, number, number, number, number];
    strong: Tags;
    weak?: Tags;
    cost: Omit<Technology["cost"], "plans"> & { plans: (Pick<Technology["cost"]["plans"][number], "name" | "paid" | "base"> & Partial<Technology["cost"]["plans"][number]>)[] };
  };

/** The day the providers' own pricing pages were read for this release. */
export const CHECKED = "2026-12-23";

export function tech(i: Input): Technology {
  const [learning, maintenance, scalability, performance, dx, maturity, docs, lockIn] = i.ratings;
  return {
    integrations: [], hosts: [], runtime: null, regions: null, quickstart: [], languages: [], verifiedAt: null, verifiedFrom: null,
    ...i,
    ratings: { learning, maintenance, scalability, performance, dx, maturity, docs, lockIn },
    strong: i.strong as Record<string, string>,
    weak: (i.weak ?? {}) as Record<string, string>,
    cost: { ...i.cost, plans: i.cost.plans.map((p) => ({ includes: {}, overage: {}, ...p })) },
  };
}

/** Open-source code with nothing to buy. The servers it runs on are priced under the hosting component. */
export const FREE_CODE = (note?: string) => ({ kind: "tool" as const, plans: [{ name: "Open source", paid: false, base: 0 }], note });
