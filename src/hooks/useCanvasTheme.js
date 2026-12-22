import { useEffect, useState } from "react";
import { readPreference, writePreference } from "../utils/workspacePreferences";

const THEME_KEY = "portfolioTheme";
const DARK_QUERY = "(prefers-color-scheme: dark)";
const systemDark = () => typeof window !== "undefined" && Boolean(window.matchMedia?.(DARK_QUERY).matches);

// Call once per page and pass { dark, toggleTheme } to every Canvas, so preview and fullscreen share one theme.
// "" follows the system; an explicit choice is persisted via workspacePreferences.
export function useCanvasTheme() {
  const [stored, setStored] = useState(() => {
    const v = readPreference(THEME_KEY);
    return v === "light" || v === "dark" ? v : "";
  });
  const [sysDark, setSysDark] = useState(systemDark);

  useEffect(() => {
    if (stored || !window.matchMedia) return undefined;
    const mq = window.matchMedia(DARK_QUERY);
    const on = (e) => setSysDark(e.matches);
    setSysDark(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [stored]);

  const dark = stored ? stored === "dark" : sysDark;
  const toggleTheme = () => {
    const next = dark ? "light" : "dark";
    // Choosing what the system already shows returns to following the system.
    const followsSystem = next === (systemDark() ? "dark" : "light");
    setStored(followsSystem ? "" : next);
    writePreference(THEME_KEY, followsSystem ? "system" : next);
  };

  return { dark, toggleTheme };
}
