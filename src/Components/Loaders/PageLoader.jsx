// src/Components/Loaders/PageLoader.jsx
// Dependency-free: renders during boot, auth and as the Suspense fallback.
// The static copy in index.html (#root) must stay visually identical.
import { useState } from "react";
import PenDocument from "./PenDocument";

const CYCLE_MS = 6000;

const PageLoader = ({ fullScreen = true, label = "Loading…", compact = false }) => {
  // Continue the pen from where the boot screen / previous loader left off.
  const [phase] = useState(
    () => `-${Math.round(performance.now() % CYCLE_MS)}ms`
  );

  const variant = compact
    ? "rm-loader--compact"
    : fullScreen
      ? "rm-loader--screen"
      : "rm-loader--block";

  return (
    <div role="status" aria-live="polite" className={`rm-loader ${variant}`}>
      <PenDocument style={{ "--rm-phase": phase }} />
      <span>{label}</span>
    </div>
  );
};

export default PageLoader;
