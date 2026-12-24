import type { Technology } from "@stackwise/core";
import { TechIcon } from "./bits";

type Tech = Pick<Technology, "name" | "icon" | "color">;

/** Loose tiles coming together into Stackwise's own three-layer mark. Each layer holds the icons of one trusted choice. Decoration only. */
export function HeroArt({ layers }: { layers: [Tech[], Tech[], Tech[]] }) {
  const g = (id: string, stops: string[], x2 = 0, y2 = 1) => <linearGradient id={id} x1="0" y1="0" x2={x2} y2={y2}>{stops.map((c, i) => <stop key={c + i} offset={i / (stops.length - 1)} stopColor={c} />)}</linearGradient>;
  const r = (id: string, stops: string[], cx = 0.5, cy = 0.5) => <radialGradient id={id} cx={cx} cy={cy} r="0.85">{stops.map((c, i) => <stop key={c + i} offset={i / (stops.length - 1)} stopColor={c} />)}</radialGradient>;
  const bars: [number, number, number][] = [[238, 158, 318], [98, 262, 318], [98, 366, 458]];
  return (
    <svg viewBox="0 0 660 610" aria-hidden className="w-full h-auto overflow-visible">
      <defs>
        {g("a1", ["#0b4f6c", "#12a594", "#7bdc5a"])}{g("a2", ["#1b1464", "#3b2fe0", "#5b4bff"], 1, 1)}{r("a3", ["#ffb02e", "#ff6a3d", "#c2189b"], 0.35, 0.8)}{g("a4", ["#ff8fb8", "#d9b8ff", "#bcb0ff"])}
        {g("a5", ["#ffd18a", "#cdbcff", "#2f7bff"])}{r("a6", ["#ff5a2c", "#a81e4e", "#2b3bd6"], 0.3, 0.3)}{g("a7", ["#e9ff5a", "#7fe3c0", "#2e7dff"], 1, 1)}{r("a8", ["#e4ff70", "#5fd06a", "#128a5b"], 0.5, 0.7)}
        {g("a9", ["#7a1fd0", "#ff3fa0", "#ffb35c"])}{r("a10", ["#0f2b46", "#18a7b5", "#8a2be2"], 0.1, 0.5)}{g("a11", ["#ff6fb5", "#ffc46b", "#eaff6b"])}{g("a12", ["#14c9dd", "#0d4a63"], 1, 0)}
        <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" result="n" /><feColorMatrix in="n" values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .55 -.12" /><feComposite in2="SourceGraphic" operator="in" result="g" /><feBlend in="SourceGraphic" in2="g" mode="soft-light" /></filter>
        <filter id="lift" x="-10%" y="-20%" width="120%" height="160%"><feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#131619" floodOpacity=".28" /></filter>
      </defs>
      <g filter="url(#grain)">
        <rect x="140" y="62" width="118" height="118" fill="url(#a1)" />
        <path d="M258 36a20 20 0 0 1 20-20h132a20 20 0 0 1 20 20v176H258z" fill="url(#a2)" />
        <rect x="430" y="62" width="154" height="150" fill="url(#a3)" />
        <rect x="60" y="180" width="198" height="150" fill="url(#a4)" />
        <rect x="258" y="212" width="172" height="118" fill="url(#a5)" />
        <rect x="430" y="212" width="190" height="136" fill="url(#a10)" />
        <path d="M84 330h126v166H84c10-14-8-28 0-42s-8-28 0-42-8-28 0-42-8-26 0-40z" fill="url(#a6)" />
        <rect x="210" y="330" width="166" height="150" fill="url(#a7)" />
        <path d="M376 496V408a62 62 0 0 1 124 0v88z" fill="url(#a8)" />
        <rect x="376" y="330" width="124" height="60" fill="url(#a12)" />
        <rect x="500" y="348" width="112" height="132" fill="url(#a9)" />
        <rect x="150" y="480" width="190" height="84" fill="url(#a12)" />
        <path d="M400 564a90 68 0 0 1 180 0z" fill="url(#a11)" />
      </g>
      <g fill="#fff"><circle cx="300" cy="62" r="6" fill="#f3ff8a" /><circle cx="378" cy="104" r="5" fill="#f3ff8a" /><circle cx="560" cy="96" r="7" fill="#7ab8ff" /><circle cx="462" cy="88" r="5" fill="#7ab8ff" /><circle cx="596" cy="300" r="13" fill="#d7e86a" /><circle cx="582" cy="246" r="9" fill="#d7e86a" /><circle cx="124" cy="222" r="7" fill="#f28a2e" /><circle cx="170" cy="466" r="10" fill="#ffd98a" /></g>
      <g filter="url(#grain)">
        <rect className="drift" x="34" y="62" width="66" height="66" rx="4" transform="rotate(-9 67 95)" fill="url(#a11)" />
        <rect className="drift drift-2" x="598" y="8" width="46" height="46" fill="#1d2bff" /><circle className="drift drift-2" cx="621" cy="31" r="12" fill="#0a0f4d" />
        <rect className="drift drift-3" x="196" y="2" width="38" height="38" fill="url(#a9)" />
        <rect className="drift drift-3" x="16" y="392" width="34" height="60" rx="17" fill="url(#a1)" />
        <rect className="drift" x="626" y="420" width="28" height="70" fill="url(#a5)" />
      </g>
      {bars.map(([x, y, w], i) => (
        <g key={y} className="settle" style={{ animationDelay: `${(2 - i) * 0.14}s` }}><rect x={x} y={y} width={w} height="86" rx="24" fill="#fff" filter="url(#lift)" />
          {layers[i]!.map((t, k, all) => <g key={t.name} transform={`translate(${x + (w / (all.length + 1)) * (k + 1) - 20} ${y + 23})`}><TechIcon tech={t} size={40} /></g>)}</g>
      ))}
    </svg>
  );
}
