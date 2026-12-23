import type { Metadata } from "next";
import { Invite } from "@/components/workspace-page";

export const metadata: Metadata = { title: "Invitation", robots: { index: false }, referrer: "no-referrer" };
export default async function Page({ params }: { params: Promise<{ token: string }> }) { return <Invite token={(await params).token} />; }
