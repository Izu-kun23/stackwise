import type { Metadata } from "next";
import { Suspense } from "react";
import { Busy } from "@/components/bits";
import { Account } from "@/components/account";

export const metadata: Metadata = { title: "Account" };
export default function Page() { return <Suspense fallback={<Busy />}><Account /></Suspense>; }
