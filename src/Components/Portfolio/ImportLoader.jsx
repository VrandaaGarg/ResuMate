// src/Components/Portfolio/ImportLoader.jsx
import { useId } from "react";

// Scan sweep range (user units); details light up as the line passes them.
const TOP = 30;
const BOTTOM = 148;
const at = (y) => ({ "--t": ((y - TOP) / (BOTTOM - TOP)).toFixed(3) });

// Page details: [x, y, width, height, strong?] for the website and pasted-text sketches.
const SITE = [
  [48, 51, 56, 6, true],
  [48, 61, 38, 4],
  [28, 77, 112, 4],
  [28, 86, 100, 4],
  [28, 95, 72, 4],
];
const TEXT = [
  [30, 30, 64, 6, true],
  [30, 45, 112, 4],
  [30, 54, 104, 4],
  [30, 63, 86, 4],
  [30, 80, 112, 4],
  [30, 89, 96, 4],
  [30, 98, 108, 4],
  [30, 107, 70, 4],
  [30, 123, 100, 4],
  [30, 132, 58, 4],
];

// Details lifted off the page into the profile: [startX, startY, endX, endY].
const CHIPS = {
  url: [
    [76, 54, 226, 43],
    [120, 86, 214, 80.5],
    [54, 121, 214, 98.5],
    [114, 121, 214, 116.5],
  ],
  text: [
    [62, 33, 226, 43],
    [86, 54, 214, 80.5],
    [86, 89, 214, 98.5],
    [80, 127, 214, 116.5],
  ],
};
const ROWS = [
  [78, 66],
  [96, 52],
  [114, 60],
];

/**
 * Decorative sketch of the import: a page being read on the left, a profile being filled on the right.
 * `stage` comes from the real progress signal; anything unknown is drawn as reading.
 */
export default function ImportLoader({ kind = "url", stage, pages = 0 }) {
  const uid = useId().replace(/[^\w-]/g, "");
  const clip = `${uid}-clip`;
  const glow = `${uid}-glow`;
  const isUrl = kind === "url";
  const phase = stage === "preparing" || stage === "organizing" ? stage : "reading";
  const behind = isUrl ? Math.min(Math.max(pages - 1, 0), 2) : 0;

  return (
    <svg
      className="pf-imp-ld"
      data-stage={phase}
      data-kind={kind}
      viewBox="0 0 320 156"
      width="320"
      height="156"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={glow} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f766e" stopOpacity="0" />
          <stop offset="1" stopColor="#0f766e" stopOpacity="0.16" />
        </linearGradient>
        <clipPath id={clip}>
          {isUrl ? <rect x="17" y="33" width="139" height="111" /> : <rect x="17" y="17" width="139" height="127" />}
        </clipPath>
      </defs>

      {/* Pages already read stack up behind the current one. */}
      {behind >= 2 && <rect className="pf-imp-ld-behind" x="28.5" y="4.5" width="140" height="128" rx="8" />}
      {behind >= 1 && <rect className="pf-imp-ld-behind" x="22.5" y="10.5" width="140" height="128" rx="8" />}

      <g className="pf-imp-ld-page">
        {isUrl ? (
          <>
            <rect className="pf-imp-ld-frame" x="16.5" y="16.5" width="140" height="128" rx="8" />
            <path className="pf-imp-ld-rule" d="M16.5 32.5h140" />
            <circle className="pf-imp-ld-dot" cx="27" cy="24.5" r="2" />
            <circle className="pf-imp-ld-dot" cx="34" cy="24.5" r="2" />
            <circle className="pf-imp-ld-dot" cx="41" cy="24.5" r="2" />
            <rect className="pf-imp-ld-addr" x="52" y="20" width="84" height="9" rx="4.5" />
            <circle className="pf-imp-ld-d" data-strong="" cx="34" cy="57" r="8" style={at(57)} />
            {SITE.map(([x, y, w, h, strong]) => (
              <rect
                key={`${x}-${y}`}
                className="pf-imp-ld-d"
                data-strong={strong ? "" : undefined}
                x={x}
                y={y}
                width={w}
                height={h}
                rx={h / 2}
                style={at(y + h / 2)}
              />
            ))}
            <rect className="pf-imp-ld-d pf-imp-ld-tile" x="28" y="107" width="52" height="28" rx="4" style={at(121)} />
            <rect className="pf-imp-ld-d pf-imp-ld-tile" x="88" y="107" width="52" height="28" rx="4" style={at(121)} />
          </>
        ) : (
          <>
            <path
              className="pf-imp-ld-frame"
              d="M24.5 16.5h112l20 20v100a8 8 0 0 1-8 8h-124a8 8 0 0 1-8-8v-112a8 8 0 0 1 8-8z"
            />
            <path className="pf-imp-ld-fold" d="M136.5 16.5v14a6 6 0 0 0 6 6h14" />
            {TEXT.map(([x, y, w, h, strong]) => (
              <rect
                key={`${x}-${y}`}
                className="pf-imp-ld-d"
                data-strong={strong ? "" : undefined}
                x={x}
                y={y}
                width={w}
                height={h}
                rx={h / 2}
                style={at(y + h / 2)}
              />
            ))}
          </>
        )}

        <g clipPath={`url(#${clip})`}>
          <g className="pf-imp-ld-scan">
            <rect x="16" y="-22" width="141" height="22" fill={`url(#${glow})`} />
            <rect className="pf-imp-ld-beam" x="16" y="-1" width="141" height="1.5" />
          </g>
        </g>
      </g>

      <path className="pf-imp-ld-link" d="M172 80.5h12" />

      <g className="pf-imp-ld-card">
        <rect className="pf-imp-ld-card-frame" x="188.5" y="24.5" width="116" height="112" rx="10" />
        <circle className="pf-imp-ld-slot" cx="208.5" cy="46.5" r="10" />
        <circle className="pf-imp-ld-fill" style={{ "--i": 0 }} cx="208.5" cy="46.5" r="10" />
        <rect className="pf-imp-ld-slot" x="226" y="40" width="58" height="6" rx="3" />
        <rect className="pf-imp-ld-fill pf-imp-ld-bar" style={{ "--i": 0 }} x="226" y="40" width="58" height="6" rx="3" />
        <rect className="pf-imp-ld-slot" x="226" y="50" width="38" height="4" rx="2" />
        <rect className="pf-imp-ld-fill pf-imp-ld-bar" style={{ "--i": 0 }} x="226" y="50" width="38" height="4" rx="2" />
        <path className="pf-imp-ld-rule" d="M198.5 66.5h96" />
        {ROWS.map(([y, w], i) => (
          <g key={y}>
            <rect className="pf-imp-ld-slot" x="200" y={y} width="8" height="8" rx="2" />
            <rect className="pf-imp-ld-slot" x="214" y={y + 1.5} width={w} height="5" rx="2.5" />
            <rect className="pf-imp-ld-fill pf-imp-ld-mark" style={{ "--i": i + 1 }} x="200" y={y} width="8" height="8" rx="2" />
            <rect
              className="pf-imp-ld-fill pf-imp-ld-bar"
              style={{ "--i": i + 1 }}
              x="214"
              y={y + 1.5}
              width={w}
              height="5"
              rx="2.5"
            />
          </g>
        ))}
      </g>

      <g className="pf-imp-ld-chips">
        {CHIPS[isUrl ? "url" : "text"].map(([x, y, ex, ey], i) => (
          <rect
            key={i}
            className="pf-imp-ld-chip"
            x={x - 5}
            y={y - 2.5}
            width="10"
            height="5"
            rx="2.5"
            style={{ "--i": i, "--dx": `${ex + 5 - x}px`, "--dy": `${ey - y}px` }}
          />
        ))}
      </g>
    </svg>
  );
}
