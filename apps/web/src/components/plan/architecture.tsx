"use client";
import { applyEdits, emptyEdits, NODE, type Diagram, type DiagramEdge, type DiagramLayer, type DiagramNode, type Slot, type Technology, type Tier } from "@stackwise/core";
import { Background, Controls, Handle, MarkerType, Position, ReactFlow, ReactFlowProvider, useNodesState, useReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { toPng, toSvg } from "html-to-image";
import { Download, Lock, Maximize2, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { download, fileName } from "@/lib/format";
import { Drawer, TechIcon, TierSwitch, tierStyle } from "../bits";
import { useShared } from "../providers";
import { usePlan } from "./context";
import { AddPart, ChangeSummary } from "./stacks";

type PartNode = Node<{ n: DiagramNode; tech: Technology | null; edge: string }, "part">;
type LayerNode = Node<{ l: DiagramLayer }, "layer">;

const KINDS: Record<DiagramEdge["kind"], { text: string; color: string; dash?: string }> = {
  request: { text: "Request", color: "#d6d6d6" }, data: { text: "Records and files", color: "#8f8f8f" }, auth: { text: "Sign-in", color: "#fbbf24" }, event: { text: "Event or alert", color: "#8f8f8f", dash: "6 5" },
};
const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left] as const;

function Part({ data }: NodeProps<PartNode>) {
  const { n, tech, edge } = data;
  return (
    <div className="flex items-center gap-3 bg-panel border-[1.5px] rounded-md px-3 text-left" style={{ width: NODE.width, height: NODE.height, borderColor: edge }}>
      {tech ? <TechIcon tech={tech} size={26} /> : <span aria-hidden className="size-6 rounded-sm bg-line shrink-0" />}
      <span className="min-w-0 leading-tight"><span className="font-semibold line-clamp-2 leading-[1.15]">{n.label}</span><span className="block text-soft text-[.85rem] truncate">{n.role}</span></span>
      {SIDES.map((p) => <Handle key={p} id={p} type="source" position={p} />)}
    </div>
  );
}
function Layer({ data: { l } }: NodeProps<LayerNode>) {
  return <div className={`rounded-lg ${l.secure ? "border-2 border-dashed !border-soft bg-white/[.05]" : "border bg-white/[.025]"}`} style={{ width: l.width, height: l.height }}><div className="px-3.5 pt-2 flex items-center gap-1.5 font-semibold text-[.9rem]">{l.secure && <Lock size={14} aria-hidden />}{l.label}{l.secure && <span className="font-normal text-soft">private</span>}</div></div>;
}
const nodeTypes = { part: Part, layer: Layer };

/** Joins boxes on the sides that face each other. */
function sides(a: DiagramNode, b: DiagramNode): [Position, Position] {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (a.layer !== b.layer && (a.layer === "external" || b.layer === "external")) return dx > 0 ? [Position.Right, Position.Left] : [Position.Left, Position.Right];
  if (Math.abs(dy) > NODE.height * 1.2 && Math.abs(dx) < NODE.width * 3) return dy > 0 ? [Position.Bottom, Position.Top] : [Position.Top, Position.Bottom];
  return dx > 0 ? [Position.Right, Position.Left] : [Position.Left, Position.Right];
}

function toNodes(d: Diagram, techs: Record<string, Technology>, tier: Tier, focus: string | null): Node[] {
  return [
    ...d.layers.map((l): LayerNode => ({ id: `layer-${l.key}`, type: "layer", position: { x: l.x, y: l.y }, data: { l }, draggable: false, selectable: false, focusable: false, connectable: false, zIndex: 0, style: { pointerEvents: "none" } })),
    ...d.nodes.map((n): PartNode => ({ id: n.id, type: "part", position: { x: n.x, y: n.y }, width: NODE.width, height: NODE.height, data: { n, tech: n.techId ? techs[n.techId]! : null, edge: focus === n.id ? tierStyle(tier).hex : "#3f3f3f" }, zIndex: 2, ariaLabel: `${n.label}, ${n.role}` })),
  ];
}

function toEdges(d: Diagram, focus: string | null, edgeId: string | null): Edge[] {
    const at = new Map(d.nodes.map((n) => [n.id, n]));
    // Lines to outside services turn in the gap beside them, not behind other boxes.
    const ext = d.layers.find((l) => l.key === "external"), gutter = ext ? ext.x - 65 : 0;
    return d.edges.map((e) => {
      const [s, t] = sides(at.get(e.from)!, at.get(e.to)!), k = KINDS[e.kind], near = focus === e.from || focus === e.to;
      const aside = (s === Position.Right || s === Position.Left) && (at.get(e.from)!.layer === "external") !== (at.get(e.to)!.layer === "external") && ext;
      // With everything labelled at once the picture is unreadable, so words appear for the part being looked at.
      return { id: e.id, source: e.from, target: e.to, sourceHandle: s, targetHandle: t, type: "smoothstep", pathOptions: aside ? { centerX: gutter } : undefined, label: near || edgeId === e.id ? e.label : undefined, labelBgStyle: { fill: "#242424" }, labelBgPadding: [6, 3], selected: edgeId === e.id, zIndex: near ? 3 : 1, interactionWidth: 24, ariaLabel: `${at.get(e.from)!.label} to ${at.get(e.to)!.label}: ${e.label || k.text}`, markerEnd: { type: MarkerType.ArrowClosed, color: k.color }, style: { stroke: k.color, strokeWidth: near ? 2.5 : 1.5, strokeDasharray: k.dash, opacity: focus && !near ? 0.2 : 1 } };
    });
}

/** The same picture, still, for the documents. */
export function DiagramFigure() {
  const { blueprint: b, tier, input } = usePlan();
  const d = useMemo(() => applyEdits(b.stacks[tier].diagram, input.edits[tier]), [b, tier, input]);
  const nodes = useMemo(() => toNodes(d, b.technologies, tier, null), [d, b, tier]), edges = useMemo(() => toEdges(d, null, null), [d]);
  const w = Math.max(...d.nodes.map((n) => n.x + NODE.width), ...d.layers.map((l) => l.x + l.width)), h = Math.max(...d.nodes.map((n) => n.y + NODE.height), ...d.layers.map((l) => l.y + l.height));
  return (
    <div className="scroll-x my-4 border rounded-md bg-[#0d0d0d]" tabIndex={0} role="img" aria-label={`Architecture diagram: ${d.nodes.map((n) => `${n.label} for ${n.role.toLowerCase()}`).join(", ")}`}>
      <div className="min-w-[42rem]" style={{ aspectRatio: `${w + 40} / ${h + 40}` }}>
        <ReactFlowProvider key={tier}><ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} connectionMode={"loose" as never} fitView fitViewOptions={{ padding: "12px" }} minZoom={0.1} nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} nodesFocusable={false} edgesFocusable={false} panOnDrag={false} zoomOnScroll={false} zoomOnPinch={false} zoomOnDoubleClick={false} preventScrolling={false} /></ReactFlowProvider>
      </div>
    </div>
  );
}

function Canvas() {
  const { blueprint: b, tier, setTier, input, setEdits, readOnly, open } = usePlan(), { say } = useShared();
  const edits = input.edits[tier], base = b.stacks[tier].diagram;
  const d = useMemo(() => applyEdits(base, edits), [base, edits]);
  const flow = useReactFlow(), box = useRef<HTMLDivElement>(null);
  const [adding, setAdding] = useState(false), [edgeId, setEdgeId] = useState<string | null>(null), [custom, setCustom] = useState<string | null>(null), [focus, setFocus] = useState<string | null>(null);

  const made = useMemo(() => toNodes(d, b.technologies, tier, focus), [d, b.technologies, tier, focus]);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(made);
  useEffect(() => setNodes(made), [made, setNodes]);
  useEffect(() => { const t = setTimeout(() => void flow.fitView({ padding: "24px" }), 60); return () => clearTimeout(t); }, [flow, tier, base]);

  const edges = useMemo(() => toEdges(d, focus, edgeId), [d, focus, edgeId]);
  const selected = d.edges.find((e) => e.id === edgeId), mine = d.nodes.find((n) => n.id === custom);
  const nameOf = (id: string) => d.nodes.find((n) => n.id === id)?.label ?? id;

  async function save(kind: "png" | "svg") {
    const el = box.current?.querySelector<HTMLElement>(".react-flow__viewport");
    if (!el) return;
    const xs = [...d.nodes.map((n) => n.x), ...d.layers.map((l) => l.x)], ys = [...d.nodes.map((n) => n.y), ...d.layers.map((l) => l.y)];
    const x = Math.min(...xs) - 30, y = Math.min(...ys) - 30;
    const w = Math.max(...d.nodes.map((n) => n.x + NODE.width), ...d.layers.map((l) => l.x + l.width)) - x + 30, h = Math.max(...d.nodes.map((n) => n.y + NODE.height), ...d.layers.map((l) => l.y + l.height)) - y + 30;
    try {
      const url = await (kind === "png" ? toPng : toSvg)(el, { width: w, height: h, pixelRatio: 2, backgroundColor: "#0a0a0a", style: { width: `${w}px`, height: `${h}px`, transform: `translate(${-x}px, ${-y}px) scale(1)` } });
      download(`${fileName(b.requirements.name)}-${tier}-architecture.${kind}`, url);
    } catch { say("The picture could not be made. Try again, or use a screenshot.", true); }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <TierSwitch tier={tier} onChange={(t) => { setTier(t); setFocus(null); setEdgeId(null); }} />
        <div className="flex flex-wrap gap-2">
          {!readOnly && <button className="btn btn-small" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />Add to the diagram</button>}
          {!readOnly && JSON.stringify(edits) !== JSON.stringify(emptyEdits()) && <button className="btn btn-small" onClick={() => { setEdits(emptyEdits()); setEdgeId(null); }}><RotateCcw size={16} aria-hidden />Undo all diagram edits</button>}
          <button className="btn btn-small" onClick={() => void save("png")}><Download size={16} aria-hidden />PNG</button>
          <button className="btn btn-small" onClick={() => void save("svg")}><Download size={16} aria-hidden />SVG</button>
          <button className="btn btn-small" onClick={() => void flow.fitView({ padding: "24px" })}><Maximize2 size={16} aria-hidden />Fit</button>
        </div>
      </div>
      <ChangeSummary />
      <div ref={box} className="h-[72vh] min-h-[28rem] border rounded-lg bg-[#0d0d0d] overflow-hidden" role="region" aria-label="Architecture diagram">
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} connectionMode={"loose" as never} minZoom={0.2} maxZoom={2} nodesDraggable={!readOnly} nodesConnectable={!readOnly} deleteKeyCode={null} zoomOnScroll={false} preventScrolling={false} proOptions={{ hideAttribution: false }}
          onNodeMouseEnter={(_, n) => n.type === "part" && setFocus(n.id)} onNodeMouseLeave={() => setFocus(null)}
          onSelectionChange={({ nodes: s }) => { if (s[0]?.type === "part") setFocus(s[0].id); }}
          onNodeClick={(_, n) => { if (n.type !== "part") return; const p = (n as PartNode).data.n; if (p.custom) setCustom(p.id); else open(p.id as Slot); }}
          onNodeDragStop={(_, n) => setEdits({ ...edits, positions: { ...edits.positions, [n.id]: { x: Math.round(n.position.x), y: Math.round(n.position.y) } } })}
          onEdgeClick={(_, e) => setEdgeId(e.id)} onPaneClick={() => { setEdgeId(null); setFocus(null); }}
          onConnect={(c) => { if (c.source === c.target) return; const id = `link-${crypto.randomUUID().slice(0, 8)}`; setEdits({ ...edits, edges: [...edits.edges, { id, from: c.source, to: c.target, label: "", kind: "request" }] }); setEdgeId(id); }}>
          <Background gap={24} size={1.5} color="#262626" /><Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <div className="flex flex-wrap gap-x-7 gap-y-2 text-[.95rem]">{Object.values(KINDS).map((k) => <span key={k.text} className="flex items-center gap-2"><svg width="30" height="8" aria-hidden><line x1="0" y1="4" x2="30" y2="4" stroke={k.color} strokeWidth="2" strokeDasharray={k.dash} /></svg>{k.text}</span>)}<span className="flex items-center gap-2"><span aria-hidden className="w-7 h-4 border-2 border-dashed !border-soft rounded-sm" />Private: only your own services can reach it</span></div>
      {selected && (
        <form className="panel p-4 sm:p-5 flex flex-wrap items-end gap-4" onSubmit={(e) => e.preventDefault()} aria-label="Connection">
          <p className="basis-full font-semibold">{nameOf(selected.from)} to {nameOf(selected.to)}</p>
          {selected.custom && !readOnly ? <>
            <div className="flex-1 min-w-[12rem]"><label className="label" htmlFor="el">What passes between them</label><input id="el" autoFocus className="field" maxLength={60} value={selected.label} onChange={(e) => setEdits({ ...edits, edges: edits.edges.map((x) => (x.id === selected.id ? { ...x, label: e.target.value } : x)) })} /></div>
            <div><label className="label" htmlFor="ek">Kind</label><select id="ek" className="field" value={selected.kind} onChange={(e) => setEdits({ ...edits, edges: edits.edges.map((x) => (x.id === selected.id ? { ...x, kind: e.target.value as DiagramEdge["kind"] } : x)) })}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.text}</option>)}</select></div>
          </> : <p className="flex-1">{selected.label}</p>}
          {!readOnly && <button className="btn btn-bad" onClick={() => { setEdits(selected.custom ? { ...edits, edges: edits.edges.filter((x) => x.id !== selected.id) } : { ...edits, hiddenEdges: [...edits.hiddenEdges, selected.id] }); setEdgeId(null); }}><Trash2 size={16} aria-hidden />Remove</button>}
        </form>
      )}
      <p className="max-w-[80ch] text-soft">Select a part to see what it does, its price and its documentation. {!readOnly && "Drag parts to move them, or drag from the dots on their edges to connect them. "}This is a view of how the parts relate, not a complete production deployment.</p>

      {adding && <Drawer title="Add to the diagram" onClose={() => setAdding(false)}>
        <div className="space-y-8">
          <div><h3 className="text-lg mb-1">A technology from the knowledge base</h3><p className="text-soft mb-4">It joins the stack, so the costs change too.</p><AddPart /></div>
          <CustomForm onSave={(label, role) => { setEdits({ ...edits, nodes: [...edits.nodes, { id: `box-${crypto.randomUUID().slice(0, 8)}`, label, role, x: 20 + edits.nodes.length * 30, y: Math.max(...d.layers.map((l) => l.y + l.height)) + 60 }] }); setAdding(false); }} />
        </div></Drawer>}
      {mine && <Drawer title={mine.label} onClose={() => setCustom(null)}>
        {readOnly ? <p>{mine.role}</p> : <div className="space-y-8"><CustomForm start={mine} onSave={(label, role) => { setEdits({ ...edits, nodes: edits.nodes.map((n) => (n.id === mine.id ? { ...n, label, role } : n)) }); setCustom(null); }} />
          <button className="btn btn-bad" onClick={() => { const { [mine.id]: _gone, ...positions } = edits.positions; setEdits({ ...edits, positions, nodes: edits.nodes.filter((n) => n.id !== mine.id), edges: edits.edges.filter((e) => e.from !== mine.id && e.to !== mine.id) }); setCustom(null); }}><Trash2 size={16} aria-hidden />Remove this box</button></div>}</Drawer>}
    </div>
  );
}

function CustomForm({ start, onSave }: { start?: { label: string; role: string }; onSave: (label: string, role: string) => void }) {
  const [label, setLabel] = useState(start?.label ?? ""), [role, setRole] = useState(start?.role ?? "");
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (label.trim()) onSave(label.trim(), role.trim()); }}>
      {!start && <div><h3 className="text-lg mb-1">Something of your own</h3><p className="text-soft">A courier company, an office system or anything else you connect to.</p></div>}
      <div><label className="label" htmlFor="cl">Name</label><input id="cl" className="field" maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)} /></div>
      <div><label className="label" htmlFor="cr">What it does</label><input id="cr" className="field" maxLength={80} value={role} onChange={(e) => setRole(e.target.value)} /></div>
      <button className="btn btn-main" disabled={!label.trim()}>{start ? "Save" : "Add the box"}</button>
    </form>
  );
}

export const Architecture = () => <ReactFlowProvider><Canvas /></ReactFlowProvider>;
