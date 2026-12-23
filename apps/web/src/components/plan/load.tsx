"use client";
import type { Blueprint, BlueprintInput } from "@stackwise/core";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiFailure, call, messageOf, type Project } from "@/lib/api";
import { readDraft } from "@/lib/draft";
import { Busy, Notice, Page } from "../bits";
import { PlanWorkspace } from "./workspace";

export function DraftPlan() {
  const [state, setState] = useState<{ input: BlueprintInput; blueprint: Blueprint } | "none" | null>(null), [error, setError] = useState("");
  useEffect(() => {
    const input = readDraft();
    if (!input) return setState("none");
    api.blueprint(input).then((blueprint) => setState({ input, blueprint })).catch((e) => setError(messageOf(e)));
  }, []);
  if (error) return <Page title="Your plan"><Notice tone="bad" action={<button className="btn btn-small" onClick={() => location.reload()}>Try again</button>}>{error}</Notice></Page>;
  if (!state) return <Busy text="Working out the plan" />;
  if (state === "none") return <Page title="There is no plan here yet" intro="Unsaved plans stay in the browser they were made in. Describe an idea to make a new one."><Link href="/new" className="btn btn-main">Start a new plan</Link></Page>;
  return <PlanWorkspace initial={state} project={null} />;
}

/** Sends people who are signed out to the sign-in page and brings them back afterwards. */
export function useSignInGate() {
  const router = useRouter(), path = usePathname();
  return (e: unknown) => { if (e instanceof ApiFailure && e.status === 401) { router.replace(`/login?next=${encodeURIComponent(path)}`); return true; } return false; };
}

export function SavedPlan({ id }: { id: string }) {
  const [p, setP] = useState<Project | null>(null), [error, setError] = useState("");
  const gate = useSignInGate();
  useEffect(() => { call<Project>("GET", `/projects/${id}`).then((x) => { document.title = `${x.name} | Stackwise`; setP(x); }).catch((e) => { if (!gate(e)) setError(messageOf(e)); }); }, [id]);
  if (error) return <Page title="This project cannot be opened"><Notice tone="bad" action={<Link href="/dashboard" className="btn btn-small">Your projects</Link>}>{error}</Notice></Page>;
  return p ? <PlanWorkspace initial={p} project={p} /> : <Busy text="Opening the project" />;
}
