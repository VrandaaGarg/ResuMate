import { useEffect, useRef, useState } from "react";
import "./relayRain.css";

// Column heights in cells, fixed so server and client agree. Enough columns for the widest strip
// (826px / 7px pitch); narrower strips show fewer whole columns, centred.
const HEIGHTS = [
  10, 8, 6, 7, 9, 8, 5, 7, 10, 11, 8, 4, 13, 9, 7, 4, 9, 8, 2, 4, 8, 3, 2, 3, 4, 9, 11, 8, 11, 8, 11, 10, 8, 11, 7, 8,
  6, 5, 9, 7, 6, 7, 5, 9, 4, 8, 6, 5, 6, 8, 7, 6, 8, 5, 9, 6, 2, 5, 10, 9, 8, 7, 9, 6, 5, 8, 7, 8, 2, 3, 4, 5, 12, 11,
  6, 7, 8, 4, 8, 7, 5, 4, 5, 9, 13, 9, 10, 2, 5, 9, 13, 8, 6, 4, 5, 3, 7, 9, 6, 4, 5, 9, 10, 8, 4, 7, 9, 7, 9, 5, 12,
  7, 2, 5, 8, 12, 9, 13,
];

// Staggered start (0–1.87s) + pour of 70ms per cell; the tallest late column rests by ~2.71s.
const delay = (i) => `${((i * 37) % 23) * 85}ms`;
const REPLAY_AFTER = 3400;

export default function RelayRain() {
  const [run, setRun] = useState(0);
  const started = useRef(0);

  useEffect(() => {
    started.current = performance.now();
  }, [run]);

  const replay = (e) => {
    if (e.pointerType !== "mouse" || performance.now() - started.current < REPLAY_AFTER) return;
    setRun((r) => r + 1);
  };

  return (
    <div className="rl-rain" aria-hidden="true" onPointerEnter={replay}>
      <div className="rl-rain__field" key={run}>
        {HEIGHTS.map((h, i) => (
          <span key={i} className="rl-rain__col" style={{ "--h": h, "--d": delay(i) }} />
        ))}
      </div>
    </div>
  );
}
