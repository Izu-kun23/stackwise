import Image from "next/image";

/** A picture of the real product in a thin frame. Pictures are in public/shots. */
export function Shot({ name, alt, first }: { name: string; alt: string; first?: boolean }) {
  return <div className="rounded-lg border !border-[#333] bg-side p-1.5 sm:p-2"><Image src={`/shots/${name}.png`} alt={alt} width={2400} height={1500} preload={first} sizes="(min-width: 80rem) 76rem, 100vw" className="rounded-md w-full h-auto" /></div>;
}
