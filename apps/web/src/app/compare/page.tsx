import type { Metadata } from "next";
import { Suspense } from "react";
import { Busy } from "@/components/bits";
import { CompareProjects } from "@/components/compare-projects";

export const metadata: Metadata = { title: "Compare projects" };
export default function Page() { return <Suspense fallback={<Busy />}><CompareProjects /></Suspense>; }
