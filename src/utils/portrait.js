const portrait = (id, name, description, accentColor, photoShape, photoSize, { original = false, photoDefault = !original } = {}) => ({
  id, name, description, accentColor, photoShape, photoSize, original, photo: true, photoDefault,
});

export const templates = [
  portrait("classic", "Classic", "Centered serif heading and fine rules", "#343B48", "circle", 84, { original: true }),
  portrait("sidebar", "Sidebar", "Navy sidebar with a dedicated skills column", "#203751", "rounded", 126, { original: true }),
  portrait("standard", "Standard", "Compact sections with strong dividers", "#1E5164", "rounded", 86, { original: true }),
  portrait("azure", "Azure", "Diagonal accent and a career timeline", "#507DB1", "circle", 158),
  portrait("executive", "Executive", "Bold banner with a framed portrait", "#064DA3", "circle", 152),
  portrait("editorial", "Editorial", "Monochrome type and fine rules", "#242424", "rounded", 84, { photoDefault: false }),
  portrait("evergreen", "Evergreen", "Forest green sidebar and section bars", "#204E34", "square", 148),
  portrait("prestige", "Prestige", "Navy headings and a split summary", "#20264D", "rounded", 130),
  portrait("essential", "Essential", "Single column with a corner monogram", "#147CC1", "square", 68),
  portrait("amber", "Amber", "Bold name and a gold portrait frame", "#F1A51A", "square", 160),
  portrait("slate", "Slate", "Dark nameplate and a compact side column", "#2B313B", "square", 90, { photoDefault: false }),
  portrait("linen", "Linen", "Centered heading and a shaded sidebar", "#535353", "circle", 92, { photoDefault: false }),
  portrait("tide", "Tide", "Teal waves and a contact footer", "#0BACC0", "circle", 152),
  portrait("prism", "Prism", "Geometric blue header and a light sidebar", "#365DC8", "circle", 160),
  portrait("facet", "Facet", "Fine rules and a diamond divider", "#474747", "circle", 92, { photoDefault: false }),
  portrait("folio", "Folio", "Full-width summary above open columns", "#242424", "rounded", 96, { photoDefault: false }),
];

export const sectionLabels = {
  contact: "Contact", description: "Summary", experience: "Experience", education: "Education",
  skills: "Skills", projects: "Projects", achievements: "Achievements", certifications: "Certifications & courses",
  languages: "Languages", references: "References", interests: "Interests", activities: "Activities",
};

const firstSections = {
  classic: ["contact", "description", "experience", "education", "skills", "projects"],
  sidebar: ["contact", "description", "skills", "languages", "experience", "projects", "education"],
  standard: ["contact", "description", "skills", "experience", "projects", "education"],
  azure: ["contact", "description", "skills", "education", "experience"],
  executive: ["contact", "education", "skills", "languages", "description", "experience"],
  editorial: ["contact", "description", "skills", "education", "experience"],
  evergreen: ["contact", "skills", "languages", "description", "experience", "education"],
  prestige: ["description", "contact", "education", "certifications", "skills", "experience"],
  essential: ["contact", "description", "experience", "education", "certifications", "skills"],
  amber: ["description", "contact", "education", "languages", "references", "experience", "interests", "skills"],
  slate: ["contact", "education", "languages", "skills", "description", "experience"],
  linen: ["contact", "skills", "education", "languages", "description", "experience"],
  tide: ["description", "education", "experience", "skills", "languages", "projects", "contact"],
  prism: ["contact", "education", "languages", "description", "experience", "skills"],
  facet: ["contact", "skills", "education", "languages", "description", "experience"],
  folio: ["description", "contact", "education", "skills", "experience"],
};

const color = (value, fallback) => typeof value === "string" && /^#[\da-f]{6}$/i.test(value) ? value.toUpperCase() : fallback;
const bounded = (n, min, max, fallback) => Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
const choice = (value, options, fallback) => options.includes(value) ? value : fallback;
const sections = (keys) => Array.isArray(keys) ? keys.filter((key) => typeof key === "string" && Object.hasOwn(sectionLabels, key)) : [];

export function defaultSettings(templateId) {
  const template = templates.find((entry) => entry.id === templateId && entry.photo);
  if (!template) throw new Error("Unknown portrait template");
  return {
    photoMode: template.photoDefault ? "initials" : "hidden",
    customImageUrl: "",
    initialsBackground: { azure: "#436F9F", essential: "#126FAE", amber: "#25272C", tide: "#E0F6F7" }[templateId] || template.accentColor,
    photoShape: template.photoShape,
    photoSize: template.photoSize,
    photoPosition: { x: 50, y: 50 },
    photoZoom: 1,
    accentColor: template.accentColor,
    fontFamily: "default",
    fontSize: 13,
    spacing: templateId === "prestige" ? 0.85 : 1,
    alignment: "left",
    sectionOrder: [...new Set([...firstSections[templateId], ...Object.keys(sectionLabels)])],
    hiddenSections: [],
  };
}

function imageUrl(value) {
  return typeof value === "string" && /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\//.test(value) ? value : "";
}

export function normalizeSettings(templateId, saved) {
  const defaults = defaultSettings(templateId);
  if (!saved || typeof saved !== "object") return defaults;
  return {
    photoMode: choice(saved.photoMode, ["initials", "hidden", "profile", "resume", "custom"], defaults.photoMode),
    customImageUrl: imageUrl(saved.customImageUrl),
    initialsBackground: color(saved.initialsBackground, defaults.initialsBackground),
    photoShape: choice(saved.photoShape, ["circle", "rounded", "square"], defaults.photoShape),
    photoSize: bounded(saved.photoSize, 52, 160, defaults.photoSize),
    photoPosition: {
      x: bounded(saved.photoPosition?.x, 0, 100, 50),
      y: bounded(saved.photoPosition?.y, 0, 100, 50),
    },
    photoZoom: bounded(saved.photoZoom, 1, 2, 1),
    accentColor: color(saved.accentColor, defaults.accentColor),
    fontFamily: choice(saved.fontFamily, ["default", "serif", "sans", "mono"], "default"),
    fontSize: bounded(saved.fontSize, 11, 17, defaults.fontSize),
    spacing: bounded(saved.spacing, 0.7, 1.6, defaults.spacing),
    alignment: choice(saved.alignment, ["left", "center", "justify", "right"], "left"),
    sectionOrder: [...new Set([...sections(saved.sectionOrder), ...defaults.sectionOrder])],
    // Visibility is a set: toggling an item off and back on must restore the saved state.
    hiddenSections: [...new Set(sections(saved.hiddenSections))].sort(),
  };
}

export function initialsFor(name) {
  const words = typeof name === "string" ? name.trim().split(/\s+/).filter(Boolean) : [];
  if (!words.length) return "U";
  const firstLetter = (word) => Array.from(word.toUpperCase())[0];
  return firstLetter(words[0]) + (words.length > 1 ? firstLetter(words.at(-1)) : "");
}

export function contrastColor(hex) {
  const [r, g, b] = color(hex, "#FFFFFF").slice(1).match(/../g).map((pair) => {
    const channel = parseInt(pair, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#ffffff";
}

export function photoSource(settings, resume, profileUrl) {
  const source = { profile: profileUrl, resume: resume?.imgUrl, custom: settings.customImageUrl }[settings.photoMode];
  return imageUrl(source);
}

// Old documents remain intact. Only translate preferences understood by the shared editor.
export function adaptOriginalSettings(templateId, old) {
  const key = (name) => name === "details" ? "contact" : name;
  const hidden = Object.entries(old.visibleSections ?? {}).filter(([, visible]) => visible === false);
  const family = old.fontFamily || "";
  const gap = old.sectionGap ?? Number(old.sectionPaddingY?.match?.(/^py-(\d+)$/)?.[1]) * 4;
  return normalizeSettings(templateId, {
    sectionOrder: Array.isArray(old.sectionOrder) ? old.sectionOrder.map(key) : [],
    hiddenSections: hidden.map(([name]) => key(name)),
    accentColor: old.sidebarColor || old.TextColors?.h2 || old.borderColor || old.linkColor,
    alignment: old.descriptionAlign,
    fontFamily: !family ? "default" : /mono|courier/i.test(family) ? "mono"
      : /times|georgia|garamond|merriweather|playfair|^serif$/i.test(family) ? "serif" : "sans",
    fontSize: 13 + Number(old.fontScaleLevel ?? 0) * 2,
    spacing: 1 + (gap - 16) / 40,
  });
}

export { sampleResume } from "./sampleResume.js";
