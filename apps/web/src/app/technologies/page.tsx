import type { Metadata } from "next";
import { TechnologyList } from "@/components/technology-list";
import { getTechnologies } from "@/lib/server";

export const metadata: Metadata = { title: "Technologies", description: "Prices, free allowances, strengths and weak points of the technologies Stackwise recommends." };
export const dynamic = "force-dynamic";
export default async function Page() { return <TechnologyList list={(await getTechnologies()).map(({ id, name, category, slots, description, icon, color, pricingClass, freeTier, openSource, selfHost, verifiedAt, ratings }) => ({ id, name, category, slots, description, icon, color, pricingClass, freeTier, openSource, selfHost, verifiedAt, ratings }))} />; }
