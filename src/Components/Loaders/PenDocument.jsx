// src/Components/Loaders/PenDocument.jsx
// Decorative résumé sheet with a pen writing its lines. Markup mirrors the boot copy in index.html.
import "./loader.css";

const INK = "#132326";
const TEAL = "#0f766e";
const RULE = "#eef2f2";

const LINES = [
  "M32 50q1.55 -3.7 3.1 0q1.45 -1.6 2.9 0q1.8 -2 3.6 0q1.35 -2.2 2.7 0q1.3 .6 2.6 0q1.5 -2.2 3 0q1.25 -2 2.5 0q1.25 -4.4 2.5 0q1.3 .6 2.6 0q1.2 -2.6 2.4 0q1.25 -2.1 2.5 0q1.65 -1.7 3.3 0q1.9 -1.8 3.8 0q1.55 -1.7 3.1 0q1.7 -1.9 3.4 0q1.3 .6 2.6 0q1.85 -2.5 3.7 0q1.5 -2.2 3 0q1.4 -2.2 2.8 0",
  "M32 61q1.3 -1.6 2.6 0q1.15 -2.2 2.3 0q1.6 -1.9 3.2 0q1.3 .6 2.6 0q1.5 -2.4 3 0q1.45 -1.8 2.9 0q1.3 -1.6 2.6 0q1.3 -2.4 2.6 0q1.3 .6 2.6 0q1.85 -2.3 3.7 0q1.6 -1.5 3.2 0q1.35 -1.7 2.7 0q1.4 -2.3 2.8 0q1.3 -1.5 2.6 0q1.4 -2 2.8 0q1.3 .6 2.6 0q1.9 -2.5 3.8 0q1.55 -1.6 3.1 0q1.75 -1.8 3.5 0",
  "M32 72q1.2 -2.3 2.4 0q1.65 -1.8 3.3 0q1.75 -3.4 3.5 0q1.3 .6 2.6 0q1.1 -2.4 2.2 0q1.75 -3.9 3.5 0q1.15 -2 2.3 0q1.3 .6 2.6 0q1.4 -1.8 2.8 0q1.75 -3.6 3.5 0q1.1 -1.6 2.2 0q1.3 .6 2.6 0q1.2 -2 2.4 0q1.1 -2 2.2 0q1.7 -2.5 3.4 0q1.65 -1.8 3.3 0q1.3 .6 2.6 0q1.15 -1.6 2.3 0q1.15 -3.7 2.3 0q1.1 -2 2.2 0q1.4 -2.5 2.8 0",
  "M32 83q1.45 -4.4 2.9 0q1.65 -2.5 3.3 0q1.65 -2.6 3.3 0q1.8 -2 3.6 0q1.3 .6 2.6 0q1.75 -2.1 3.5 0q1.9 -2.4 3.8 0q1.45 -4.5 2.9 0q1.55 -1.9 3.1 0q1.7 -2.1 3.4 0q1.3 .6 2.6 0q1.8 -1.6 3.6 0",
];

const PenDocument = ({ style }) => (
  <svg className="rm-doc" viewBox="0 0 132 132" style={style} aria-hidden="true" focusable="false">
    <rect x="24" y="11" width="80" height="112" rx="6" fill={INK} opacity=".05" />
    <path
      d="M27 8H90L102 20V115a5 5 0 0 1-5 5H27a5 5 0 0 1-5-5V13a5 5 0 0 1 5-5Z"
      fill="#fff"
      stroke="#dfe5e5"
      strokeWidth="1.2"
    />
    <path d="M90 8v8a4 4 0 0 0 4 4h8" fill="#f6f8f8" stroke="#dfe5e5" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M32 38.5H92" stroke="#dfe5e5" strokeWidth="1" />
    <path d="M32 51.8H92M32 62.8H92M32 73.8H92M32 84.8H92" stroke={RULE} strokeWidth="1" />

    <g className="rm-doc__ink" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path className="rm-doc__l0" d="M32 30H70" pathLength="1" stroke={TEAL} strokeWidth="3.2" />
      {LINES.map((d, i) => (
        <path key={d} className={`rm-doc__l${i + 1}`} d={d} pathLength="1" stroke={INK} strokeWidth="1.3" />
      ))}
    </g>

    <g className="rm-doc__pen">
      <g className="rm-doc__nib">
        <g transform="rotate(38)">
          <path d="M0 0L-3 -7Q-3.4 -10 -2.6 -11H2.6Q3.4 -10 3 -7Z" fill="#57666a" />
          <path d="M0 -1.6V-7" stroke="#fff" strokeWidth=".6" strokeLinecap="round" />
          <rect x="-3.2" y="-17" width="6.4" height="6.4" rx="1" fill={INK} />
          <rect x="-3.6" y="-19.4" width="7.2" height="2.4" fill={TEAL} />
          <rect x="-3.6" y="-41" width="7.2" height="22" rx="3.4" fill={INK} />
          <rect x="2.4" y="-38" width="1.6" height="12" rx=".8" fill={TEAL} />
        </g>
      </g>
    </g>
  </svg>
);

export default PenDocument;
