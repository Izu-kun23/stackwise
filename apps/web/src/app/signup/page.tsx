import type { Metadata } from "next";
import { Suspense } from "react";
import { Busy } from "@/components/bits";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Create an account" };
export default function Page() { return <Suspense fallback={<Busy />}><AuthForm mode="signup" /></Suspense>; }
