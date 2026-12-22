import { useId } from "react";
import { hash, seeded } from "./artSeed";

// Deterministic art: the same name always draws the same composition, so preview and public page match.

const svgProps = { "aria-hidden": "true", focusable: "false" };

// Canvas: a quiet landscape print. Four ridges recede into mist from ink to paper, and the nearest
// two carry fine contour lines. The name tunes the ridge rhythm and the sun's place.
// Colours come from the template tokens inline, so no stylesheet is required for the print to hold together.
const W = 480;
const H = 280;
const mix = (a, pct, b) => `color-mix(in oklab, ${a} ${pct}%, ${b})`;
const RIDGES = [
  { base: 150, amp: 20, fill: mix("var(--cv-accent)", 16, "var(--cv-surface, var(--cv-bg))") },
  { base: 176, amp: 17, fill: mix("var(--cv-accent)", 32, "var(--cv-surface, var(--cv-bg))") },
  { base: 204, amp: 15, fill: mix("var(--cv-accent)", 62, "var(--cv-ink)"), lines: "var(--cv-ink)" },
  { base: 234, amp: 12, fill: mix("var(--cv-ink)", 90, "var(--cv-accent)"), lines: "var(--cv-surface, var(--cv-bg))" },
];

// Smooth curve through sampled points: quadratic segments meeting at midpoints.
function curve(pts) {
  const r = (n) => Math.round(n * 10) / 10;
  let d = `M${r(pts[0][0])} ${r(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    d += `Q${r(x)} ${r(y)} ${r((x + nx) / 2)} ${r((y + ny) / 2)}`;
  }
  const [lx, ly] = pts[pts.length - 1];
  return `${d}L${r(lx)} ${r(ly)}`;
}

function ridgeShape(rand, { base, amp }) {
  const w1 = (Math.PI * 2) / (W * (0.8 + rand() * 0.5));
  const w2 = (Math.PI * 2) / (W * (0.28 + rand() * 0.14));
  const p1 = rand() * Math.PI * 2;
  const p2 = rand() * Math.PI * 2;
  const f = (x) => amp * (0.68 * Math.sin(x * w1 + p1) + 0.32 * Math.sin(x * w2 + p2));
  const line = (offset = 0, scale = 1) => {
    const pts = [];
    for (let x = -24; x <= W + 24; x += 24) pts.push([x, base + offset + f(x) * scale]);
    return curve(pts);
  };
  return { line, top: base - amp };
}

export function PanoramaArt({ seed }) {
  const id = `cvn${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const rand = seeded(hash(seed || "canvas"));
  const ridges = RIDGES.map((r) => ({ ...r, ...ridgeShape(rand, r) }));
  const sunX = 96 + rand() * 288;
  const sunY = 82 + rand() * 30;
  const paper = "var(--cv-surface, var(--cv-bg))";
  return (
    <svg className="cv-panorama" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" width="100%" height="100%" {...svgProps}>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: paper }} />
          <stop offset="1" style={{ stopColor: mix("var(--cv-accent)", 10, paper) }} />
        </linearGradient>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: paper, stopOpacity: 0 }} />
          <stop offset="1" style={{ stopColor: paper, stopOpacity: 0.62 }} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}s)`} />
      <circle cx={sunX} cy={sunY} r="21" style={{ fill: mix("var(--cv-accent)", 26, paper) }} />
      {ridges.map((r, i) => (
        <g key={i}>
          <path d={`${r.line()}V${H + 4}H-24Z`} style={{ fill: r.fill }} />
          {r.lines && (
            <g fill="none" strokeWidth="0.75" strokeLinecap="round" style={{ stroke: r.lines }} strokeOpacity={i === 3 ? 0.2 : 0.16}>
              {[8, 16, 25].map((o, k) => (
                <path key={o} d={r.line(o, 0.86 - k * 0.1)} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
          )}
          {/* Mist gathers in the valley each nearer ridge rises out of. */}
          {i < ridges.length - 1 && (
            <rect x="0" y={r.top} width={W} height={ridges[i + 1].base + ridges[i + 1].amp + 2 - r.top} fill={`url(#${id}m)`} />
          )}
        </g>
      ))}
    </svg>
  );
}

// Axis: a mirrored 7×7 pixel identity, drawn from the name (not its initials).
export function PixelMark({ seed }) {
  const rand = seeded(hash(seed || "axis"));
  const cells = [];
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 4; x++) {
      if (rand() < 0.5) continue;
      const hot = rand() < 0.16;
      cells.push({ x, y, hot });
      if (x < 3) cells.push({ x: 6 - x, y, hot });
    }
  }
  // Never an empty or near-empty mark.
  if (cells.length < 12) [1, 3, 5].forEach((y) => cells.push({ x: 3, y, hot: y === 3 }));
  return (
    <svg className="cv-pixel" viewBox="-6 -6 82 82" shapeRendering="crispEdges" {...svgProps}>
      <path className="cv-pixel__frame" d="M-6 4V-6H4M66 -6H76V4M76 66V76H66M4 76H-6V66" />
      {cells.map((c, i) => (
        <rect key={i} className={c.hot ? "is-hot" : undefined} x={c.x * 10} y={c.y * 10} width="10" height="10" />
      ))}
    </svg>
  );
}

// Folio: a quiet printer's rule.
export function FolioRule() {
  return (
    <svg className="cv-rule" viewBox="0 0 120 12" {...svgProps}>
      <path d="M0 6H50M70 6H120" />
      <path className="cv-rule__mark" d="M60 1.5L64.5 6L60 10.5L55.5 6Z" />
    </svg>
  );
}
