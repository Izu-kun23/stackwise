import type { Metadata } from "next";
import { Suspense } from "react";
import { Busy } from "@/components/bits";
import { ResetForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Choose a new password" };
export default function Page() { return <Suspense fallback={<Busy />}><ResetForm /></Suspense>; }
