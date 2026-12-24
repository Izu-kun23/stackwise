import type { StackResult, Technology } from "@stackwise/core";

/** What one part costs each month at a given stage, in words short enough for a label. */
export function priceOf(s: StackResult, t: Technology, stage: number, fmt: (n: number) => string, bundled = false): string {
  if (bundled) return "Included";
  const line = s.costs[stage]!.lines.find((l) => l.techId === t.id), sure = t.verifiedAt ? "" : ", not confirmed";
  if (line && line.total >= 0.5) return `${fmt(line.total)} a month${sure}`;
  return t.cost.transactionFee ? `Fee on each payment${sure}` : ["open-source", "free-software-paid-infra"].includes(t.pricingClass) ? "Free" : "Free plan";
}
