import type { Metadata } from "next";
import { WorkspacePage } from "@/components/workspace-page";

export const metadata: Metadata = { title: "Workspace" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <WorkspacePage id={(await params).id} />; }
