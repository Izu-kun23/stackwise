import Image from "next/image";
import architecture from "@/shots/architecture.png";
import costs from "@/shots/costs.png";
import questions from "@/shots/questions.png";
import stacks from "@/shots/stacks.png";
import swap from "@/shots/swap.png";

const SHOTS = { architecture, costs, questions, stacks, swap }, TONES = ["tone-1", "tone-2", "tone-3", "tone-4", "tone-5"];
export type ShotName = keyof typeof SHOTS;

/** A picture of the real product, set into a coloured panel. Imported, so a new picture gets a new address and no browser keeps the old one. */
export function Shot({ name, alt, first, tone = 0 }: { name: ShotName; alt: string; first?: boolean; tone?: number }) {
  return <div className={`${TONES[tone % TONES.length]} rounded-lg overflow-hidden pt-5 pl-5 sm:pt-10 sm:pl-10`}><Image src={SHOTS[name]} alt={alt} preload={first} sizes="(min-width: 80rem) 50rem, 100vw" className="rounded-tl-lg w-full h-auto" /></div>;
}
