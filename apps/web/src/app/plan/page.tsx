import type { Metadata } from "next";
import { Suspense } from "react";
import { Busy } from "@/components/bits";
import { DraftPlan } from "@/components/plan/load";

export const metadata: Metadata = { title: "Your plan" };
export default function Page() { return <Suspense fallback={<Busy />}><DraftPlan /></Suspense>; }
