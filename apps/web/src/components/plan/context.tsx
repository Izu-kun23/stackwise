"use client";
import { SCENARIOS, SCENARIO_FOR_SCALE, type Analysis, type Blueprint, type BlueprintInput, type DiagramEdits, type Slot, type StackDiff, type Tier } from "@stackwise/core";
import { createContext, useContext } from "react";
import type { Project } from "@/lib/api";

export interface Change { tier: Tier; diff: StackDiff; undo: () => void }
export interface Plan {
  input: BlueprintInput; blueprint: Blueprint; tier: Tier; setTier: (t: Tier) => void;
  readOnly: boolean; busy: boolean; project: Project | null;
  /** A technology id to use, null to remove the part, or undefined to go back to the automatic choice. */
  choose: (slot: Slot, id: string | null | undefined) => void;
  setAnalysis: (a: Analysis) => void;
  setEdits: (e: DiagramEdits) => void;
  open: (slot: Slot) => void;
  change: Change | null; clearChange: () => void;
  replace: (p: Project) => void; dirty: boolean;
}
export const PlanCtx = createContext<Plan | null>(null);
export const usePlan = () => { const c = useContext(PlanCtx); if (!c) throw new Error("PlanCtx is missing"); return c; };
/** The cost stage that matches the size the person expects. */
export const stageOf = (b: Blueprint) => SCENARIOS.findIndex((s) => s.key === SCENARIO_FOR_SCALE[b.requirements.scale]);
