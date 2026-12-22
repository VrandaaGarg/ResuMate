export const PORTFOLIO_TEMPLATES = [
  { id: "canvas", name: "Canvas", palette: "oxblood", font: "sans" },
  { id: "folio", name: "Folio", palette: "forest", font: "serif" },
  { id: "axis", name: "Axis", palette: "graphite", font: "sans" },
];

export const portfolioTemplate = (value) =>
  PORTFOLIO_TEMPLATES.find(({ id }) => id === value) ?? PORTFOLIO_TEMPLATES[0];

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
    palette: ["oxblood", "forest", "graphite"].includes(value?.palette) ? value.palette : "default",
    font: ["sans", "serif"].includes(value?.font) ? value.font : "default",
    spacing: ["compact", "airy"].includes(value?.spacing) ? value.spacing : "standard",
  };
}

export const normalizeSlug = (value) => typeof value === "string" ? value.trim().toLowerCase() : "";

export function validSlug(value) {
  return typeof value === "string" && value.length >= 3 && value.length <= 30 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}
