"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ComponentType } from "react";
import { BookOpenCheck, ChevronRight, Columns2, FilePlus2, House, Layers, LayoutGrid, LogIn, Menu, X } from "lucide-react";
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
type Item = { href: string; text: string; icon: ComponentType<{ size?: number; "aria-hidden"?: boolean }> };

function useGroups() {
  const { data, isPending } = auth.useSession();
  const groups: [string, Item[]][] = [
    ["Plan", [{ href: "/", text: "Home", icon: House }, { href: "/new", text: "New plan", icon: FilePlus2 }, ...(data ? [{ href: "/dashboard", text: "Projects", icon: LayoutGrid }, { href: "/compare", text: "Compare", icon: Columns2 }] : [])]],
    ["Library", [{ href: "/technologies", text: "Technologies", icon: Layers }, ...(data?.user.role === "admin" ? [{ href: "/admin/knowledge", text: "Knowledge base", icon: BookOpenCheck }] : [])]],
  ];
  return { groups, user: data?.user, isPending };
}

function Links() {
  const path = usePathname(), { groups, user, isPending } = useGroups();
  const here = (h: string) => (h === "/" ? path === "/" : path.startsWith(h) || (h === "/dashboard" && path.startsWith("/projects")) || (h === "/new" && path === "/plan"));
  return (
    <>
      <div className="space-y-6">{groups.map(([name, items]) => (
        <div key={name}><p className="nav-head">{name}</p>{items.map(({ href, text, icon: I }) => <Link key={href} href={href} aria-current={here(href) ? "page" : undefined} className="nav-item"><I size={18} aria-hidden />{text}</Link>)}</div>
      ))}</div>
      <div className="mt-auto pt-6 space-y-2">
        {isPending ? <span className="block h-10" /> : user
          ? <Link href="/account" aria-current={path === "/account" ? "page" : undefined} className="nav-item border !border-[#333] bg-raised"><span aria-hidden className="size-6 grid place-items-center rounded-full bg-brand text-white text-[.8rem]">{user.name.slice(0, 1).toUpperCase()}</span><span className="truncate">{user.name.split(" ")[0]}</span></Link>
          : <><Link href="/login" aria-current={path === "/login" ? "page" : undefined} className="nav-item"><LogIn size={18} aria-hidden />Sign in</Link><Link href="/signup" className="btn btn-main w-full">Create account</Link></>}
      </div>
    </>
  );
}
const Brand = () => <Link href="/" className="flex items-center gap-2.5 font-semibold text-xl tracking-tight"><Mark />Stackwise</Link>;

export function Sidebar() {
  return (
    <aside className="no-print hidden lg:flex fixed inset-y-0 left-0 w-60 flex-col border-r bg-side px-3 pb-4 overflow-y-auto">
      <div className="h-14 shrink-0 flex items-center px-3 mb-3"><Brand /></div>
      <nav aria-label="Main" className="flex-1 flex flex-col"><Links /></nav>
    </aside>
  );
}

/** The bar for small screens, where the side menu folds away. */
export function PhoneBar() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  return (
    <header className="no-print lg:hidden border-b bg-side">
      <div className="px-4 h-14 flex items-center justify-between"><Brand />
        <button className="btn btn-small" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}Menu</button></div>
      {open && <nav id="menu" aria-label="Main" className="border-t px-3 py-4 flex flex-col"><Links /></nav>}
    </header>
  );
}

const NAMES: Record<string, string> = { new: "New plan", dashboard: "Projects", compare: "Compare", technologies: "Technologies", admin: "Knowledge base", account: "Account", login: "Sign in", signup: "Create account", reset: "New password", workspaces: "Workspace", invite: "Invitation" };

/** Says where you are. A plan has a bar of its own with its name and actions. */
export function TopBar() {
  const first = usePathname().split("/")[1] ?? "";
  if (first === "plan" || first === "projects") return null;
  return <div className="no-print hidden lg:flex h-14 items-center gap-2.5 border-b bg-side px-8 font-medium"><span className="text-soft">Stackwise</span><ChevronRight size={15} aria-hidden className="text-soft" /><span>{first ? (NAMES[first] ?? "Page") : "Home"}</span></div>;
}
