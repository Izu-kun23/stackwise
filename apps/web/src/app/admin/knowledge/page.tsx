import type { Metadata } from "next";
import { Suspense } from "react";
import { Busy } from "@/components/bits";
import { KnowledgeAdmin } from "@/components/knowledge-admin";

export const metadata: Metadata = { title: "Knowledge base" };
export default function Page() { return <Suspense fallback={<Busy />}><KnowledgeAdmin /></Suspense>; }
