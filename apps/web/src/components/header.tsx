"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import { auth } from "@/lib/auth";

export function Mark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden>
      <rect x="1" y="17" width="24" height="7" rx="1.8" fill="#ededed" />
      <rect x="1" y="9.5" width="17" height="6" rx="1.8" fill="var(--color-free)" />
      <rect x="8" y="2" width="17" height="6" rx="1.8" fill="#8b4dff" />
    </svg>
  );
}
export const Brand = () => <Link href="/" className="flex items-center gap-2.5 font-semibold text-xl tracking-tight"><Mark />Stackwise</Link>;

const PAGES: [string, string][] = [["/", "Home"], ["/how-to-use", "How to use"], ["/technologies", "Technologies"], ["/docs", "Docs"], ["/about", "About"]];

/** The bar at the top of every page. */
export function Header() {
  const path = usePathname(), router = useRouter(), { data, isPending } = auth.useSession();
  const [menu, setMenu] = useState(false), [mine, setMine] = useState(false);
  useEffect(() => { setMenu(false); setMine(false); }, [path]);
  const user = data?.user;
  const here = (h: string) => (h === "/" ? path === "/" : path === h || path.startsWith(`${h}/`) || (h === "/dashboard" && path.startsWith("/projects"))) ? "page" as const : undefined;
  const own: [string, string][] = user ? [["/dashboard", "Projects"], ["/compare", "Compare projects"], ...(user.role === "admin" ? [["/admin/knowledge", "Knowledge base"] as [string, string]] : []), ["/account", "Account"]] : [];
  const link = ([href, text]: [string, string]) => <Link key={href} href={href} aria-current={here(href)} className="nav-item">{text}</Link>;
  const leave = async () => { await auth.signOut(); setMine(false); setMenu(false); router.push("/"); router.refresh(); };
  return (
    <header className="no-print sticky top-0 z-30 border-b bg-ground/90 backdrop-blur-md" onKeyDown={(e) => { if (e.key === "Escape") { setMenu(false); setMine(false); } }}>
      <div className="mx-auto max-w-7xl h-16 px-4 sm:px-8 flex items-center gap-8">
        <Brand />
        <nav aria-label="Main" className="hidden lg:flex items-center gap-0.5">{PAGES.map(link)}</nav>
        <div className="ml-auto hidden lg:flex items-center gap-2">
          {isPending ? null : user ? <>
            {link(["/dashboard", "Projects"])}
            <Link href="/new" className="btn btn-main btn-small">New plan</Link>
            <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setMine(false); }}>
              <button className="nav-item" aria-expanded={mine} aria-controls="mine" onClick={() => setMine(!mine)}><span aria-hidden className="size-6 grid place-items-center rounded-full bg-brand text-white text-[.8rem]">{user.name.slice(0, 1).toUpperCase()}</span><span className="max-w-32 truncate">{user.name.split(" ")[0]}</span><ChevronDown size={15} aria-hidden /></button>
              {mine && <div id="mine" className="absolute right-0 top-full mt-2 w-56 panel !bg-raised p-1.5 shadow-xl shadow-black/50">{own.map(link)}<button className="nav-item w-full" onClick={() => void leave()}>Sign out</button></div>}
            </div>
          </> : <>{link(["/login", "Sign in"])}<Link href="/signup" className="btn btn-main btn-small">Create account</Link></>}
        </div>
        <button className="btn btn-small ml-auto lg:hidden" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)}>{menu ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}Menu</button>
      </div>
      {menu && <nav id="menu" aria-label="Main" className="lg:hidden border-t px-3 py-3 max-h-[calc(100dvh-4rem)] overflow-y-auto">
        {PAGES.map(link)}
        <div className="border-t mt-3 pt-3">{user ? <>{link(["/new", "New plan"])}{own.map(link)}<button className="nav-item w-full" onClick={() => void leave()}>Sign out</button></> : <>{link(["/login", "Sign in"])}<Link href="/signup" className="btn btn-main w-full mt-2">Create account</Link></>}</div>
      </nav>}
    </header>
  );
}
