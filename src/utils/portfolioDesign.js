export const PORTFOLIO_TEMPLATES = [
  { id: "canvas", name: "Canvas", palette: "studio", font: "sans", featured: 4 },
  { id: "folio", name: "Folio", palette: "forest", font: "serif", featured: 2 },
  { id: "axis", name: "Axis", palette: "graphite", font: "sans", featured: 4 },
  { id: "cove", name: "Cove", palette: "coast", font: "serif", featured: 2 },
  { id: "loom", name: "Loom", palette: "silk", font: "sans", featured: 2 },
  { id: "relay", name: "Relay", palette: "mono", font: "sans", featured: 4 },
];

export const portfolioTemplate = (value) =>
  PORTFOLIO_TEMPLATES.find(({ id }) => id === value) ?? PORTFOLIO_TEMPLATES[0];

// User-selectable palettes (tokens in Canvas.css, templates.css, templates/relay.css). swatch: [accent, page].
export const PORTFOLIO_PALETTES = [
  { id: "oxblood", name: "Oxblood", swatch: ["#8a1c2c", "#f6f0e4"] },
  { id: "rose", name: "Rose", swatch: ["#a1164e", "#fbf3f3"] },
  { id: "clay", name: "Clay", swatch: ["#983818", "#f3e9db"] },
  { id: "honey", name: "Honey", swatch: ["#5a520e", "#faf6e8"] },
  { id: "forest", name: "Forest", swatch: ["#1b5539", "#f6f3ea"] },
  { id: "ocean", name: "Ocean", swatch: ["#0c4f8a", "#f5f8fa"] },
  { id: "midnight", name: "Midnight", swatch: ["#121833", "#aab6ff"] },
  { id: "plum", name: "Plum", swatch: ["#682a5c", "#f5f3f6"] },
  { id: "graphite", name: "Graphite", swatch: ["#16171a", "#e89a24"] },
  { id: "mono", name: "Mono", swatch: ["#111111", "#ffffff"] },
];

export const portfolioPalette = (value) => PORTFOLIO_PALETTES.find(({ id }) => id === value);

export const SECTION_LABELS = {
  projects: "Projects",
  experience: "Experience",
  skills: "Skills",
  education: "Education",
  recognition: "Recognition",
};

const sections = Object.keys(SECTION_LABELS);
const knownSections = (keys) => Array.isArray(keys) ? keys.filter((key) => sections.includes(key)) : [];

export function portfolioDesign(value) {
  return {
    order: [...new Set([...knownSections(value?.order), ...sections])],
    hidden: [...new Set(knownSections(value?.hidden))],
    showPhoto: value?.showPhoto !== false,
    palette: portfolioPalette(value?.palette)?.id ?? "default",
    font: ["sans", "serif"].includes(value?.font) ? value.font : "default",
    spacing: ["compact", "airy"].includes(value?.spacing) ? value.spacing : "standard",
  };
}

export const normalizeSlug = (value) => typeof value === "string" ? value.trim().toLowerCase() : "";

export function validSlug(value) {
  return typeof value === "string" && value.length >= 3 && value.length <= 30 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}
