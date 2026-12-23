import { SLOTS, type Diagram, type DiagramEdge, type DiagramEdits, type DiagramLayer, type DiagramNode, type LayerKey, type Requirements, type Slot, type Technology } from "../schema";

const LAYER_OF: Record<Slot, LayerKey> = {
  web: "client", mobile: "client", desktop: "client", hosting: "edge", auth: "edge", backend: "services", server: "services", realtime: "services", search: "services", jobs: "services", cms: "services",
  database: "data", storage: "data", payments: "external", push: "external", email: "external", sms: "external", maps: "external", ai: "external", video: "external", monitoring: "external", analytics: "external", vcs: "external",
};
const LAYER_LABEL: Record<LayerKey, string> = { client: "What people use", edge: "Delivery and sign-in", services: "Backend services", data: "Data", external: "Outside services" };

export const NODE = { width: 224, height: 68 };
const GAP = 34, PAD = 26, HEAD = 36, ROW_GAP = 76, PER_ROW = 4;

export function buildDiagram(picks: { slot: Slot; tech: Technology }[], r: Requirements): Diagram {
  const at = new Map(picks.map((p) => [p.slot, p.tech]));
  const has = (s: Slot) => at.has(s);
  const groups = new Map<LayerKey, Slot[]>();
  for (const { slot } of picks) groups.set(LAYER_OF[slot], [...(groups.get(LAYER_OF[slot]) ?? []), slot]);

  const main: LayerKey[] = (["client", "edge", "services", "data"] as LayerKey[]).filter((k) => groups.has(k));
  const rowsOf = (slots: Slot[], per: number) => Array.from({ length: Math.ceil(slots.length / per) }, (_, i) => slots.slice(i * per, i * per + per));
  const widthOf = (n: number) => n * NODE.width + (n - 1) * GAP;
  const mainWidth = Math.max(...main.map((k) => widthOf(Math.min(PER_ROW, groups.get(k)!.length))), widthOf(2)) + PAD * 2;

  const layers: DiagramLayer[] = [];
  const nodes: DiagramNode[] = [];
  let y = 0;
  const place = (key: LayerKey, x: number, top: number, width: number, per: number) => {
    const rows = rowsOf(groups.get(key)!, per);
    const height = HEAD + PAD + rows.length * NODE.height + (rows.length - 1) * GAP;
    layers.push({ key, label: LAYER_LABEL[key], x, y: top, width, height, secure: key === "services" || key === "data" });
    // The backend talks to every outside service, so it takes the end of its row nearest to them.
    rows.forEach((row, i) => {
      row.sort((a, b) => Number(a === "backend") - Number(b === "backend"));
      const start = x + (width - widthOf(row.length)) / 2;
      row.forEach((slot, j) => {
        const t = at.get(slot)!;
        nodes.push({ id: slot, layer: key, slots: [slot], techId: t.id, label: t.name, role: SLOTS[slot], x: start + j * (NODE.width + GAP), y: top + HEAD + i * (NODE.height + GAP) });
      });
    });
    return height;
  };
  for (const key of main) y += place(key, 0, y, mainWidth, PER_ROW) + ROW_GAP;
  if (groups.has("external")) place("external", mainWidth + 130, 0, widthOf(1) + PAD * 2, 1);

  const edges: DiagramEdge[] = [];
  const link = (from: Slot, to: Slot, label: string, kind: DiagramEdge["kind"]) => { if (has(from) && has(to)) edges.push({ id: `${from}-${to}`, from, to, label, kind }); };
  const clients = (["mobile", "web", "desktop"] as Slot[]).filter(has);
  const platform = at.get("backend")?.category === "baas";

  link("hosting", "web", "Serves the pages", "request");
  for (const c of clients) {
    link(c, "backend", at.get("backend")?.id === "nextjs-api" && c === "web" ? "Server functions, same project" : platform ? "Official library over HTTPS" : "API requests over HTTPS", "request");
    link(c, "auth", "Signs in", "auth");
  }
  const lead = clients[0];
  if (lead) {
    link(lead, "maps", "Shows places", "request");
    link(lead, "video", r.features.includes("video-calls") ? "Voice and video" : "Streams video", "data");
    link(lead, "analytics", "Usage events", "event");
    if (!has("backend")) link(lead, "monitoring", "Errors", "event");
  }
  link("web", "cms", "Reads content", "data");
  link("backend", "auth", "Checks who is asking", "auth");
  link("backend", "database", "Reads and writes records", "data");
  link("backend", "storage", "Gives permission to upload and view", "data");
  link("server", "backend", "Runs it", "request");
  link("backend", "realtime", "Publishes changes", "event");
  if (lead) link("realtime", lead, "Live updates", "event");
  link("backend", "search", "Sends records to index", "data");
  link("backend", "jobs", "Queues work", "event");
  link("jobs", "database", "Updates records", "data");
  link("backend", "payments", "Starts payments", "request");
  link("payments", "backend", "Confirms by webhook", "event");
  link("backend", "push", "Sends alerts", "event");
  link("push", "mobile", "Delivers alerts", "event");
  link("backend", "email", "Sends email", "event");
  link("backend", "sms", "Sends codes and alerts", "event");
  link("backend", "ai", "Prompts and answers", "request");
  link("backend", "monitoring", "Errors and timings", "event");
  link("vcs", has("hosting") ? "hosting" : "server", "Deploys each change", "event");
  if (has("hosting")) link("vcs", "server", "Deploys each change", "event");
  return { layers, nodes, edges };
}

/** Lays the user's changes over a generated diagram. Changes that no longer apply are ignored rather than failing. */
export function applyEdits(d: Diagram, e: DiagramEdits): Diagram {
  const hidden = new Set(e.hiddenNodes);
  const nodes: DiagramNode[] = [
    ...d.nodes.filter((n) => !hidden.has(n.id)),
    ...e.nodes.map((n) => ({ ...n, layer: "external" as const, slots: [], techId: null, custom: true })),
  ].map((n) => ({ ...n, ...e.positions[n.id] }));
  const ids = new Set(nodes.map((n) => n.id)), gone = new Set(e.hiddenEdges);
  const edges = [...d.edges.filter((x) => !gone.has(x.id)), ...e.edges.map((x) => ({ ...x, custom: true }))].filter((x) => ids.has(x.from) && ids.has(x.to));
  const used = new Set(nodes.filter((n) => !n.custom).map((n) => n.layer));
  return { layers: d.layers.filter((l) => used.has(l.key)), nodes, edges };
}
