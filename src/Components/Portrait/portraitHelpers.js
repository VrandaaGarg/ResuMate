import { sanitizeRichText } from "../../utils/sanitize.js";

export const str = (value) =>
  typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";

export const list = (value) => (Array.isArray(value) ? value.filter((item) => item && typeof item === "object") : []);

export function richHtml(value) {
  const html = sanitizeRichText(value);
  const plain = html.replace(/<[^>]*>/g, "").replace(/&nbsp;|\s/g, "");
  return plain ? html : "";
}

export function splitLines(value) {
  return str(value)
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[•·▪◦*\-–—]\s*/, "").trim())
    .filter(Boolean);
}

export function splitYears(value) {
  const parts = str(value).split(/\s*(?:[-–—]|\bto\b)\s*/i).filter(Boolean);
  return parts.length >= 2 ? [parts[0], parts.slice(1).join(" ")] : [parts[0] || "", ""];
}

const EMAIL = /^[^\s@<>()"]+@[^\s@<>()"]+\.[^\s@<>()"]{2,}$/;

export function webHref(value) {
  const raw = str(value);
  if (!raw || /\s/.test(raw)) return null;
  const candidate = /^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw.replace(/^\/+/, "")}`;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export const mailHref = (value) => (EMAIL.test(str(value)) ? `mailto:${str(value)}` : null);

export function telHref(value) {
  const digits = str(value).replace(/[^\d+]/g, "");
  return digits.replace(/\D/g, "").length >= 5 ? `tel:${digits}` : null;
}

export const displayUrl = (value) =>
  str(value).replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");

export function anyHref(value) {
  const raw = str(value);
  if (EMAIL.test(raw)) return mailHref(raw);
  if (/^\+?[\d\s().-]{5,}$/.test(raw)) return telHref(raw);
  return /\.[a-z]{2,}/i.test(raw) ? webHref(raw) : null;
}

export function splitName(name) {
  const words = name.trim().split(/\s+/);
  return words.length > 1 ? [words.slice(0, -1).join(" "), words.at(-1)] : [name, ""];
}

/* Colours */
const HEX = /^#[\da-f]{6}$/i;
const toRgb = (hex) => hex.slice(1).match(/../g).map((pair) => parseInt(pair, 16));
const toHex = (rgb) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;

export const validHex = (value, fallback) => (typeof value === "string" && HEX.test(value) ? value : fallback);

export function mix(hex, withHex, amount) {
  const a = toRgb(hex);
  const b = toRgb(withHex);
  return toHex(a.map((c, i) => c + (b[i] - c) * amount));
}

function luminance(hex) {
  const [r, g, b] = toRgb(hex).map((c) => {
    const ch = c / 255;
    return ch <= 0.04045 ? ch / 12.92 : ((ch + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Darkens a colour until it reads as text on the given background.
export function readableOn(hex, background, min = 4.5) {
  let color = hex;
  for (let step = 1; step <= 10 && contrast(color, background) < min; step += 1) {
    color = mix(hex, "#000000", step * 0.1);
  }
  return color;
}

/* Data */
export function educationEntries(education) {
  const edu = education && typeof education === "object" && !Array.isArray(education) ? education : {};
  const entries = [];
  const degree = [str(edu.degree), str(edu.specialization)].filter(Boolean).join(", ");
  const college = str(edu.college);
  const years = [str(edu.startYear), str(edu.endYear)].filter(Boolean).join(" – ");
  if (degree || college) {
    entries.push({
      key: "college",
      title: degree || college,
      sub: [degree ? college : "", str(edu.location)].filter(Boolean).join(", "),
      years,
      detail: str(edu.cgpa) ? `CGPA: ${str(edu.cgpa)}` : "",
    });
  }
  const school = str(edu.school);
  const scores = [
    str(edu.twelfth) && `Class XII: ${str(edu.twelfth)}`,
    str(edu.tenth) && `Class X: ${str(edu.tenth)}`,
  ].filter(Boolean);
  if (school || scores.length) {
    entries.push({ key: "school", title: school || "Schooling", sub: "", years: "", detail: scores.join("  ·  ") });
  }
  return entries;
}

export function sectionData(resume) {
  const r = resume && typeof resume === "object" ? resume : {};
  const contact = r.contact && typeof r.contact === "object" ? r.contact : {};
  return {
    contact: ["phone", "email", "location", "websiteURL", "linkedin", "github"]
      .map((kind) => ({ kind, value: str(contact[kind]) }))
      .filter((item) => item.value),
    description: richHtml(r.description),
    education: educationEntries(r.education),
    skills: list(r.skills)
      .map((s) => ({
        domain: str(s.domain),
        items: (Array.isArray(s.languages) ? s.languages : []).map(str).filter(Boolean),
      }))
      .filter((s) => s.domain || s.items.length),
    projects: list(r.projects)
      .map((p) => ({ name: str(p.name), html: richHtml(p.description), demo: webHref(p.demo), github: webHref(p.github) }))
      .filter((p) => p.name || p.html),
    experience: list(r.experience)
      .map((e) => ({
        company: str(e.company),
        role: str(e.role),
        years: str(e.years),
        technologies: str(e.technologies),
        html: richHtml(e.description),
      }))
      .filter((e) => e.company || e.role || e.html),
    achievements: list(r.achievements)
      .map((a) => ({ title: str(a.title), html: richHtml(a.description), when: [str(a.month), str(a.year)].filter(Boolean).join(" ") }))
      .filter((a) => a.title || a.html),
    certifications: list(r.certifications)
      .map((c) => ({ name: str(c.name), issuer: str(c.issuer), year: str(c.year) }))
      .filter((c) => c.name || c.issuer),
    languages: list(r.languages)
      .map((l) => ({ name: str(l.name), proficiency: str(l.proficiency) }))
      .filter((l) => l.name),
    references: list(r.references)
      .map((ref) => ({ name: str(ref.name), role: str(ref.role), contact: str(ref.contact) }))
      .filter((ref) => ref.name || ref.contact),
    interests: splitLines(r.interests),
    activities: splitLines(r.activities),
  };
}

export const hasData = (value) => (Array.isArray(value) ? value.length > 0 : Boolean(value));
