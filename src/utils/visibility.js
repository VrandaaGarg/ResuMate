// Hidden details stay saved, but never reach the résumé, its PDF, AI checks or the public portfolio.
const LISTS = ["skills", "projects", "experience", "achievements", "certifications", "languages", "references"];
const CONTACT_FIELDS = ["email", "phone", "location", "linkedin", "github", "websiteURL"];
const FIELDS = ["professionalTitle", "description", ...CONTACT_FIELDS];

export const isHidden = (item) => item?.hidden === true;

// The key is removed when shown, so hiding and showing again is not an unsaved change.
export function setHidden(item, hidden) {
  const { hidden: _hidden, ...rest } = item ?? {};
  return hidden ? { ...rest, hidden: true } : rest;
}

export const hiddenFields = (source) =>
  FIELDS.filter((field) => Array.isArray(source?.hiddenFields) && source.hiddenFields.includes(field));

export const fieldHidden = (source, field) => hiddenFields(source).includes(field);

export function toggleField(source, field) {
  const hidden = hiddenFields(source);
  return FIELDS.filter((key) => hidden.includes(key) !== (key === field));
}

const filled = (value) => (Array.isArray(value) ? value.some(filled) : String(value ?? "").trim() !== "");

export const hasText = (row) => Object.entries(row ?? {}).some(([key, value]) => key !== "hidden" && filled(value));

// Works for a résumé and for portfolio content.
export function visibleDetails(source) {
  if (!source) return source;
  const { hiddenFields: _hiddenFields, ...result } = source;
  for (const field of hiddenFields(source)) {
    if (CONTACT_FIELDS.includes(field)) result.contact = { ...result.contact, [field]: "" };
    else result[field] = "";
  }
  for (const key of LISTS) {
    if (Array.isArray(result[key])) result[key] = result[key].filter((item) => !isHidden(item)).map((item) => (item && typeof item === "object" ? setHidden(item, false) : item));
  }
  if (Array.isArray(result.education)) result.education = result.education.filter((item) => !isHidden(item)).map((item) => setHidden(item, false));
  else if (result.education) result.education = isHidden(result.education) ? {} : setHidden(result.education, false);
  return result;
}
