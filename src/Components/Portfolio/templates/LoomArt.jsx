import { useMemo } from "react";
import { hash, seeded } from "../artSeed";

// Loom: a seeded skein of silk threads, pinched by a binding, braided over/under, with one loose curl.
// Same name → same weave, so the editor preview and the public page always match.

const r1 = (n) => Math.round(n * 10) / 10;
const bez = (a, b, c, d, t) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};
const dbez = (a, b, c, d, t) => {
  const u = 1 - t;
  return 3 * u * u * (b - a) + 6 * u * t * (c - b) + 3 * t * t * (d - c);
};

// Catmull-Rom through the samples, written as cubic Béziers.
function smooth(pts) {
  if (pts.length < 2) return "";
  let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    d += `C${r1(p1[0] + (p2[0] - p0[0]) / 6)} ${r1(p1[1] + (p2[1] - p0[1]) / 6)} ${r1(p2[0] - (p3[0] - p1[0]) / 6)} ${r1(
      p2[1] - (p3[1] - p1[1]) / 6
    )} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return d;
}

const CURL = [
  [0, 0],
  [12, 26],
  [32, 50],
  [26, 74],
  [4, 72],
  [-2, 54],
  [18, 44],
  [46, 56],
  [70, 84],
  [96, 104],
];

function weave(seed, spine, { amp, steps, w, h }) {
  const rand = seeded(hash(seed));
  // Shared draws first, so both compositions of one name carry the same count, tones and rhythm.
  const threads = 5 + Math.floor(rand() * 3);
  const waves = 2 + rand() * 1.1;
  const knot = 0.17 + rand() * 0.12;
  const spin = rand() * Math.PI * 2;
  const tone = Math.floor(rand() * 5);
  const strayAt = 0.5 + rand() * 0.2;
  const lines = Array.from({ length: threads }, (_, i) => ({
    phase: spin + (i / threads) * Math.PI * 2 + (rand() - 0.5) * 0.5,
    splay: rand() * 2 - 1,
    width: r1(0.9 + rand() * 1.3),
    tone: (tone + i) % 5,
    pts: [],
    over: [],
  }));
  const [P0, P1, P2, P3] = spine(rand);

  const at = (t) => {
    const dx = dbez(P0[0], P1[0], P2[0], P3[0], t);
    const dy = dbez(P0[1], P1[1], P2[1], P3[1], t);
    const len = Math.hypot(dx, dy) || 1;
    return { x: bez(P0[0], P1[0], P2[0], P3[0], t), y: bez(P0[1], P1[1], P2[1], P3[1], t), tx: dx / len, ty: dy / len };
  };

  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const c = at(t);
    const env = 0.08 + 0.92 * Math.min(1, Math.abs(t - knot) / 0.36) ** 1.4;
    for (const l of lines) {
      const theta = Math.PI * 2 * waves * t + l.phase;
      const off = amp * env * Math.sin(theta) + amp * 4.5 * l.splay * Math.max(0, t - 0.78) ** 1.5;
      l.pts.push([c.x - c.ty * off, c.y + c.tx * off]);
      // A thread lies on top while it travels one way across the skein: a consistent over/under.
      l.over.push(Math.cos(theta) > 0);
    }
  }

  const runs = (l) => {
    const out = [];
    let start = -1;
    l.over.forEach((o, i) => {
      if (o && start < 0) start = i;
      if ((!o || i === l.over.length - 1) && start >= 0) {
        const end = o ? i : i - 1;
        if (end - start >= 2) out.push(smooth(l.pts.slice(start, end + 1)));
        start = -1;
      }
    });
    return out.join("");
  };

  // Binding: short slanted turns across the pinch.
  const k = at(knot);
  const nx = -k.ty;
  const ny = k.tx;
  const half = amp * 0.08 + 7;
  let wrap = "";
  for (let i = -2; i <= 2; i++) {
    const cx = k.x + k.tx * i * 3.4;
    const cy = k.y + k.ty * i * 3.4;
    wrap += `M${r1(cx - nx * half - k.tx * 2)} ${r1(cy - ny * half - k.ty * 2)}L${r1(cx + nx * half + k.tx * 2)} ${r1(
      cy + ny * half + k.ty * 2
    )}`;
  }

  const inside = (x, y, m) => Math.min(x - m, w - m - x, y - m, h - m - y);

  // Loose curl leaves the skein toward whichever side has more room.
  const sIdx = Math.round(strayAt * steps);
  const stray = lines[threads - 1];
  const [sx, sy] = stray.pts[sIdx];
  const st = at(strayAt);
  const local = (side) => CURL.map(([u, v]) => [sx + st.tx * u * 0.8 - st.ty * v * side, sy + st.ty * u * 0.8 + st.tx * v * side]);
  const room = (pts) => Math.min(...pts.map(([x, y]) => inside(x, y, 8)));
  const a = local(1);
  const b = local(-1);
  const curl = smooth(room(a) >= room(b) ? a : b);

  // A few cross-stitches scattered near the skein.
  let stitches = "";
  for (let i = 0; i < 4; i++) {
    const t = 0.38 + rand() * 0.55;
    const c = at(t);
    const side = rand() > 0.5 ? 1 : -1;
    const dist = amp * 1.5 + rand() * 26;
    const x = c.x - c.ty * dist * side;
    const y = c.y + c.tx * dist * side;
    if (inside(x, y, 10) < 0) continue;
    stitches += `M${r1(x - 3.5)} ${r1(y - 3.5)}L${r1(x + 3.5)} ${r1(y + 3.5)}M${r1(x + 3.5)} ${r1(y - 3.5)}L${r1(x - 3.5)} ${r1(y + 3.5)}`;
  }

  return {
    lines: lines.map((l) => ({ d: smooth(l.pts), over: runs(l), width: l.width, tone: l.tone })),
    wrap,
    curl,
    curlTone: stray.tone,
    curlWidth: Math.max(0.9, stray.width - 0.3),
    stitches,
  };
}

const TALL = { w: 400, h: 640, amp: 40, steps: 52 };
const WIDE = { w: 800, h: 200, amp: 22, steps: 60 };

const tallSpine = (rand) => [
  [290 + rand() * 80, -30],
  [50 + rand() * 80, 190 + rand() * 70],
  [400 + rand() * 40, 370 + rand() * 70],
  [170 + rand() * 120, 680],
];

const wideSpine = (rand) => [
  [-30, 140 + rand() * 40],
  [210 + rand() * 90, -20 + rand() * 30],
  [470 + rand() * 90, 230 + rand() * 20],
  [830, 40 + rand() * 70],
];

function Weave({ art, className, w, h, align }) {
  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio={`${align} slice`} aria-hidden="true" focusable="false">
      <g className="cv-loom__under">
        {art.lines.map((l, i) => (
          <g key={i} className={`cv-loom__thread cv-loom__thread--${l.tone}`}>
            <path className="cv-loom__sheen" d={l.d} />
            <path className="cv-loom__core" d={l.d} strokeWidth={l.width} />
          </g>
        ))}
      </g>
      <g className="cv-loom__over">
        {art.lines.map((l, i) =>
          l.over ? (
            <g key={i} className={`cv-loom__thread cv-loom__thread--${l.tone}`}>
              <path className="cv-loom__gap" d={l.over} strokeWidth={l.width + 4.5} />
              <path className="cv-loom__core" d={l.over} strokeWidth={l.width} />
            </g>
          ) : null
        )}
      </g>
      <g className={`cv-loom__thread cv-loom__thread--${art.curlTone}`}>
        <path className="cv-loom__gap" d={art.curl} strokeWidth={art.curlWidth + 4} />
        <path className="cv-loom__core" d={art.curl} strokeWidth={art.curlWidth} />
      </g>
      <path className="cv-loom__wrap" d={art.wrap} />
      {art.stitches && <path className="cv-loom__stitch" d={art.stitches} />}
    </svg>
  );
}

export default function LoomArt({ seed }) {
  const key = seed || "loom";
  const tall = useMemo(() => weave(key, tallSpine, TALL), [key]);
  const wide = useMemo(() => weave(key, wideSpine, WIDE), [key]);
  return (
    <div className="cv-loom" aria-hidden="true">
      <Weave art={tall} className="cv-loom__tall" w={TALL.w} h={TALL.h} align="xMidYMin" />
      <Weave art={wide} className="cv-loom__wide" w={WIDE.w} h={WIDE.h} align="xMidYMid" />
    </div>
  );
}
