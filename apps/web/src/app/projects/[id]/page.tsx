import type { Metadata } from "next";
import { Suspense } from "react";
import { Busy } from "@/components/bits";
import { SavedPlan } from "@/components/plan/load";

export const metadata: Metadata = { title: "Project" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Suspense fallback={<Busy />}><SavedPlan key={id} id={id} /></Suspense>;
}
