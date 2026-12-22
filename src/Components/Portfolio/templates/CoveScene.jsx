import { useId } from "react";

// Hand-drawn coastal travel print for the Cove intro. Purely decorative; every colour is a CSS token
// (templates/cove.css), so [data-theme="dark"] turns the same drawing into a moonlit night. The
// sunset/moonrise is pure CSS transitions on that attribute: no timers, and nothing plays on mount.

// Fixed seed: the "hand" wobble is identical on every render and between server/client.
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
const rand = seeded(20261222);
const f = (n) => Math.round(n * 10) / 10;

const WAVES = Array.from({ length: 8 }, (_, i) => {
  const y = 307 + i * 8 + i * i * 2.4;
  const step = 11 + i * 6;
  const w = 3.2 + i * 1.6;
  let d = "";
  for (let x = -rand() * step; x < 404; x += step * (0.75 + rand() * 0.5)) {
    d += `M${f(x)} ${f(y + (rand() - 0.5) * (2 + i))}q${f(w / 2)} ${f(-w * 0.42)} ${f(w)} 0`;
  }
  return { d, width: f(0.55 + i * 0.16), opacity: f(0.8 - i * 0.06) };
});

const STARS = Array.from({ length: 52 }, () => {
  const x = rand() * 400;
  const y = 6 + rand() * 236;
  const r = 0.4 + rand() * rand() * 1.25;
  return `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`;
}).join("");

const SPARKLES = [
  [212, 58, 3.6],
  [62, 96, 2.8],
  [338, 74, 3.2],
  [248, 196, 2.4],
  [34, 214, 2.2],
]
  .map(([x, y, s]) => `M${x} ${y - s}L${f(x + s * 0.22)} ${f(y - s * 0.22)}L${x + s} ${y}L${f(x + s * 0.22)} ${f(y + s * 0.22)}L${x} ${y + s}L${f(x - s * 0.22)} ${f(y + s * 0.22)}L${x - s} ${y}L${f(x - s * 0.22)} ${f(y - s * 0.22)}Z`)
  .join("");

// Short horizontal strokes under a light source: narrow near the horizon, wider toward the viewer.
const glints = (cx, rows) =>
  rows
    .map(([y, w]) => {
      const x = cx + (rand() - 0.5) * w * 0.8;
      return `M${f(x - w)} ${y}h${f(w * 2)}`;
    })
    .join("");

const SUN_GLINT = glints(118, [
  [304, 3],
  [308.5, 5],
  [314, 7],
  [320.5, 5.5],
  [328, 9],
  [337, 7.5],
  [347, 11],
  [358, 8],
  [371, 12],
]);
const MOON_GLINT = glints(130, [
  [304, 2.5],
  [309, 4],
  [315, 3],
  [322, 6],
  [330, 4.5],
  [339, 7],
  [349, 5],
  [360, 8],
  [373, 6],
  [388, 9],
]);
const LAMP_GLINT = glints(306, [
  [354, 3],
  [360, 6],
  [367, 4],
  [375, 8],
  [384, 5],
  [395, 9],
  [408, 6],
  [422, 10],
]);

const TUFTS = [
  [24, 421, 0.9],
  [62, 414, 0.75],
  [104, 419, 1],
  [146, 428, 0.7],
  [30, 459, 1.25],
  [84, 460, 1.1],
  [130, 472, 1.2],
];
const MARRAM = TUFTS.map(([x, y, s]) => {
  let d = "";
  for (let k = -3; k <= 3; k += 1) {
    const h = (11 + rand() * 9) * s * (1 - Math.abs(k) * 0.12);
    const dx = (k * 3.4 + (rand() - 0.5) * 3) * s;
    d += `M${f(x + k * 0.9)} ${y}q${f(dx * 0.15)} ${f(-h * 0.62)} ${f(dx)} ${f(-h)}`;
  }
  return d;
});
const MARRAM_FAR = MARRAM.slice(0, 4).join("");
const MARRAM_NEAR = MARRAM.slice(4).join("");

const BIRDS = [
  [196, 150, 1],
  [218, 136, 0.8],
  [176, 170, 0.66],
  [238, 160, 0.56],
  [82, 190, 0.5],
];

export default function CoveScene() {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (k) => `co-${uid}-${k}`;

  return (
    <div className="co-scene" aria-hidden="true">
      <div className="co-scene__print">
        <div className="co-scene__window">
          <svg className="co-scene__art" viewBox="0 0 400 500" preserveAspectRatio="xMidYMax slice" focusable="false">
            <defs>
              <linearGradient id={id("sky")} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" className="co-st-sky1" />
                <stop offset="0.62" className="co-st-sky2" />
                <stop offset="1" className="co-st-sky3" />
              </linearGradient>
              <linearGradient id={id("dusk")} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" className="co-st-dusk1" />
                <stop offset="0.58" className="co-st-dusk2" />
                <stop offset="1" className="co-st-dusk3" />
              </linearGradient>
              <linearGradient id={id("nsky")} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" className="co-st-nsky1" />
                <stop offset="0.62" className="co-st-nsky2" />
                <stop offset="1" className="co-st-nsky3" />
              </linearGradient>
              <linearGradient id={id("sea")} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" className="co-st-sea1" />
                <stop offset="0.35" className="co-st-sea2" />
                <stop offset="1" className="co-st-sea3" />
              </linearGradient>
              <linearGradient id={id("nsea")} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" className="co-st-nsea1" />
                <stop offset="0.35" className="co-st-nsea2" />
                <stop offset="1" className="co-st-nsea3" />
              </linearGradient>
              <linearGradient id={id("dsea")} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" className="co-st-dusk3" stopOpacity="0.7" />
                <stop offset="0.45" className="co-st-dusk2" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={id("beam")} x1="1" y1="0" x2="0" y2="0">
                <stop offset="0" className="co-st-lamp" stopOpacity="0.55" />
                <stop offset="1" className="co-st-lamp" stopOpacity="0" />
              </linearGradient>
              <radialGradient id={id("glow")}>
                <stop offset="0" className="co-st-lamp" stopOpacity="0.9" />
                <stop offset="0.35" className="co-st-lamp" stopOpacity="0.35" />
                <stop offset="1" className="co-st-lamp" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Sky */}
            {/* Sky: day, then twilight, then night layered on top; delays in cove.css sequence them both ways. */}
            <rect width="400" height="302" fill={`url(#${id("sky")})`} />
            <rect className="co-dusk" width="400" height="302" fill={`url(#${id("dusk")})`} />
            <rect className="co-nightsky" width="400" height="302" fill={`url(#${id("nsky")})`} />
            <g className="co-starfield">
              <path className="co-stars" d={STARS} />
              <path className="co-stars co-stars--bright" d={SPARKLES} />
            </g>
            <g className="co-moonrise">
              <circle className="co-halo" cx="130" cy="150" r="46" opacity="0.06" />
              <circle className="co-halo" cx="130" cy="150" r="30" opacity="0.1" />
              <circle className="co-moon" cx="130" cy="150" r="18" opacity="0.14" />
              <path className="co-moon" d="M130 132A18 18 0 0 1 130 168A23 23 0 0 0 130 132Z" />
            </g>
            <g className="co-sunset">
              <circle className="co-ring" cx="118" cy="246" r="68" strokeWidth="1" opacity="0.32" />
              <circle className="co-ring" cx="118" cy="246" r="54" strokeWidth="1.2" opacity="0.5" />
              <circle className="co-sun" cx="118" cy="246" r="41" />
            </g>
            <g className="co-hazeband">
              <rect className="co-haze" x="0" y="268" width="400" height="5" opacity="0.28" />
              <rect className="co-haze" x="0" y="280" width="400" height="3" opacity="0.22" />
            </g>
            <g className="co-clouds">
              <path className="co-cloud" d="M28 232c6-9 18-11 27-6 6-10 22-13 32-4 8-5 20-3 24 6 9-2 17 1 20 4H28z" />
              <path className="co-cloud-line" d="M44 238h74M70 243h46" />
              <path className="co-cloud" d="M236 140c5-8 15-10 23-5 6-9 20-11 29-3 7-4 17-2 21 5 8-1 14 1 17 3H236z" />
              <path className="co-cloud-line" d="M252 146h60" />
            </g>

            {/* Far shore */}
            <path className="co-far1" d="M0 302V262c30-7 55 6 80 0s50 14 80 30l15 10z" />
            <path className="co-far2" d="M0 302v-22c25-4 50 4 75 2s35 10 55 20z" />
            <g className="co-boat">
              <path className="co-sail" d="M213 298.6V285.5l7.4 13.1zM212 298.4v-10.6l-5.2 10.6z" />
              <path className="co-hull" d="M205.5 299.2h17l-2.4 2.6h-12.4z" />
            </g>

            {/* Sea */}
            <rect y="300" width="400" height="200" fill={`url(#${id("sea")})`} />
            <rect className="co-dusk" y="300" width="400" height="200" fill={`url(#${id("dsea")})`} />
            <rect className="co-nightsky" y="300" width="400" height="200" fill={`url(#${id("nsea")})`} />
            <path className="co-horizon" d="M0 300.5h400" />
            {WAVES.map((w, i) => (
              <path key={i} className="co-waves" d={w.d} strokeWidth={w.width} opacity={w.opacity} />
            ))}
            <path className="co-glint co-glint--sun" d={SUN_GLINT} />
            <path className="co-glint co-glint--moon" d={MOON_GLINT} />
            <path className="co-glint co-glint--lamp" d={LAMP_GLINT} />

            {/* Sea stack with a resting gull */}
            <path className="co-foam" d="M116 336q5-2.4 10 0t10 0 10 0 10 0" />
            <path className="co-rock" d="M125 335l3-16 6-5h7l4 8 3 13z" />
            <path className="co-rock-shade" d="M141 314l4 8 3 13h-7l1-12z" />
            <path className="co-strata" d="M128 322l12 0.6M127 329l15 0.4" />
            <path className="co-gull" d="M133.4 313.6c1.6-2.6 5-2.7 6.6-0.6l1.7-0.6-1.1 1.5c-1.4 1.3-5 1.2-7.2-0.3z" />

            {/* Headland */}
            <path
              className="co-rock"
              d="M156 352l10-11 8-17 9-5 8-18 13-13c20-20 56-28 96-30s70-6 100-10v104z"
            />
            <path className="co-rock-shade" d="M156 352l10-11 8-17 9-5 8-18 13-13 10 12-6 16 5 36z" />
            <path className="co-rock-shade" d="M250 290l12 4-4 20 9 33h-18l4-30z" opacity="0.7" />
            <path className="co-strata" d="M214 304c30 2 70-2 110 0s54-4 76-6M210 318c40 3 90-1 130 1s44-4 60-5M214 332c34 2 74-1 120 0" />
            <path className="co-strata" d="M186 318l6 1M194 300l7 1M226 298l-3 12M286 300l-2 10M352 308l2 14" />
            <path
              className="co-rock-dark"
              d="M152 350q4-9 11-8 5-7 12-2 6-5 12 1 7-4 13 2 6-6 14 0 8-5 14 1 9-4 15 2 8-5 15 0 9-4 16 1 8-5 15 0 9-4 16 1 8-4 14 0 8-5 15 0 9-3 15 1 9-3 15 0 8-4 15 1 9-3 16 1H404v5H152z"
            />
            <path className="co-foam" d="M146 355q6-3 12 0t12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 14 0" />
            <path className="co-foam co-foam--soft" d="M164 362q8-2 16 0t16 0 16 0M240 364q8-2 16 0t16 0 16 0 16 0M330 362q8-2 16 0t16 0 16 0" />

            <path
              className="co-grass"
              d="M196 293c24-23 62-33 104-35s70-6 100-10v17c-36 5-68 4-100 8-30 4-58 9-78 23-10 7-20 5-26-3z"
            />
            <path className="co-grass-shade" d="M196 293c10 2 18-1 26-6 20-12 46-18 78-21-32 6-58 14-78 30-10 7-20 5-26-3z" />
            <path className="co-grass-line" d="M210 283c20-14 50-19 90-21s70-6 100-10" />
            <path className="co-path" d="M258 268c-6 6-18 9-26 14s-12 8-14 14" />
            <path className="co-fence" d="M218 290v-6M225 285.6v-6M232 281.4v-6M239 278v-6M246 275v-6M218 286.6l28-9.2" />

            {/* Lamp beam (night) */}
            <g className="co-beam">
              <path d="M306 177L0 140v66L306 181z" fill={`url(#${id("beam")})`} />
              <path d="M306 177l94-12v26l-94-10z" fill={`url(#${id("beam")})`} opacity="0.6" />
            </g>

            {/* Keeper's cottage */}
            <path className="co-wall" d="M252 252h30v15h-30z" />
            <path className="co-wall-shade" d="M276 252h6v15h-6z" />
            <path className="co-chimney" d="M273 237h5v8h-5z" />
            <path className="co-roof" d="M248 253.5l8-12h22l8 12z" />
            <path className="co-roof-shade" d="M278 241.5l8 12h-5l-6-9z" />
            <path className="co-iron" d="M257 258h5v9h-5z" />
            <path className="co-win" d="M266 255h7v5.5h-7z" />
            <path className="co-smoke" d="M276 234c-2-3 2-5 0-8s3-5 1-8" />

            {/* Lighthouse */}
            <circle className="co-lampglow" cx="306" cy="179" r="26" fill={`url(#${id("glow")})`} />
            <path className="co-tower" d="M294 263l4-75h16l4 75z" />
            <path className="co-tower-shade" d="M306 188h8l4 75h-12z" />
            <path className="co-roof" d="M296.6 238h18.8l0.5 9h-19.8zM297.7 214h16.6l0.4 8h-17.4z" />
            <path className="co-win" d="M304.4 226h3.2v6h-3.2zM304.6 201h2.8v6h-2.8z" />
            <path className="co-iron" d="M302.5 263v-8a3.5 3.5 0 0 1 7 0v8z" />
            <path className="co-plinth" d="M290 261h32v4h-32z" />
            <path className="co-iron" d="M293 186h26v3h-26z" />
            <path className="co-rail" d="M294 186v-5M299 186v-5M306 186v-5M313 186v-5M318 186v-5M293.5 181h25" />
            <path className="co-glass" d="M299.5 172h13v14h-13z" />
            <path className="co-rail" d="M303.8 172v14M308.2 172v14" />
            <path className="co-roof" d="M297 172.5q9-18 18 0z" />
            <path className="co-iron" d="M305.4 158v-6h1.2v6z" />
            <circle className="co-iron" cx="306" cy="151" r="1.6" />

            {/* Seabirds */}
            <g className="co-birds">
              {BIRDS.map(([x, y, s], i) => (
                <path
                  key={i}
                  className="co-bird"
                  d={`M${f(x - 7 * s)} ${y}q${f(3.2 * s)} ${f(-4.2 * s)} ${f(7 * s)} ${f(0.4 * s)}q${f(3.8 * s)} ${f(-4.6 * s)} ${f(7 * s)} ${f(-0.4 * s)}`}
                  strokeWidth={f(1.1 + s * 0.5)}
                />
              ))}
            </g>

            {/* Foreground dunes */}
            <path className="co-foam" d="M0 416c60-15 120-8 170 10 40 15 80 40 112 72" />
            <path className="co-foam co-foam--soft" d="M0 408c40-9 80-8 112-3M150 414c26 6 52 16 76 30" />
            <path className="co-dune" d="M0 420c60-15 120-8 170 10 40 15 80 40 110 70H0z" />
            <path className="co-dune-line" d="M14 432c30-6 62-6 96 0M40 444c26-3 50-2 74 2" />
            <path className="co-marram" d={MARRAM_FAR} />
            <path className="co-dune2" d="M0 455c50-10 100-3 150 15 30 12 50 22 60 30H0z" />
            <path className="co-marram co-marram--near" d={MARRAM_NEAR} />
          </svg>
        </div>
      </div>
    </div>
  );
}
