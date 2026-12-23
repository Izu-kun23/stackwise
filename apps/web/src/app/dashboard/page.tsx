import type { Metadata } from "next";
import { Suspense } from "react";
import { Busy } from "@/components/bits";
import { Dashboard } from "@/components/dashboard";

export const metadata: Metadata = { title: "Projects" };
export default function Page() { return <Suspense fallback={<Busy />}><Dashboard /></Suspense>; }
