import type { Metadata } from "next";
import { NewPlan } from "@/components/new-plan";

export const metadata: Metadata = { title: "New plan" };
export default function Page() { return <NewPlan />; }
