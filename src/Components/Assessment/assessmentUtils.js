// Score bands mirror the rubric the AI is given in src/server/ai/prompts.js.
export const ATS_BANDS = [
  { min: 0, max: 49, label: "Major issues", tone: "low", text: "Major parsing problems or largely missing content." },
  { min: 50, max: 69, label: "Needs work", tone: "mid", text: "Noticeable parsing risks or weak content in several sections." },
  { min: 70, max: 84, label: "Good", tone: "good", text: "Parses well, with some content or keyword gaps." },
  { min: 85, max: 100, label: "Strong", tone: "high", text: "Parses cleanly and the content is strong; only polish is needed." },
];

export const FIT_BANDS = [
  { min: 0, max: 29, label: "Different field", tone: "low", text: "The resume points to a different field or seniority level." },
  { min: 30, max: 49, label: "Weak fit", tone: "low", text: "Most must-haves are missing, though some transferable strengths exist." },
  { min: 50, max: 69, label: "Partial fit", tone: "mid", text: "Several must-haves are missing or weakly evidenced." },
  { min: 70, max: 84, label: "Good fit", tone: "good", text: "Meets most must-haves, with one or two notable gaps or thin evidence." },
  { min: 85, max: 100, label: "Strong fit", tone: "high", text: "Meets nearly all must-haves with strong evidence." },
];

export const ATS_SECTION_ORDER = ["description", "skills", "experience", "projects", "education", "achievements"];

const SECTION_LABELS = { description: "Professional summary" };

export const clampScore = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 0;
};

export const getBand = (score, bands) =>
  bands.find((band) => score >= band.min && score <= band.max) ?? bands[0];

export const formatSectionName = (key) => {
  if (SECTION_LABELS[key]) return SECTION_LABELS[key];
  const spaced = String(key).replace(/([A-Z])/g, " $1").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

export const asList = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);

export const countWords = (text) => (text.trim() ? text.trim().split(/\s+/).length : 0);

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

// Reports live under per-account keys; legacy unscoped keys are never read because their owner is unknown.
export const scopedKey = (base, uid) => (uid ? `resumate:${base}:${uid}` : null);

// Router state from the upload modal is only trusted when it was created by this account.
export const ownsUpload = (state, uid) => Boolean(uid) && state?.uploadedFile?.userId === uid;

// Only the file name is kept for the source label.
export const toSource = (file) => (file ? { fileName: String(file.fileName || "") } : null);

export const writeJson = (key, value) => {
  if (!key) return;
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the report still works for this session.
  }
};

export const readJson = (key) => {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
