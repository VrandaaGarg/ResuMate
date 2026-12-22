import { webHref } from "../Components/Portrait/portraitHelpers.js";
import { portfolioContent } from "./portfolio.js";
import { SECTION_LABELS } from "./portfolioDesign.js";
import { toResumeFormat } from "./resumeImport.js";
import { richTextToPlainText } from "./sanitize.js";
import { fieldHidden, hasText, isHidden, setHidden, toggleField } from "./visibility.js";

const text = (value) => (typeof value === "string" ? value.trim() : "");
const list = (value) => (Array.isArray(value) ? value : [value]).filter((item) => item && typeof item === "object");
const joined = (...parts) => parts.map(text).filter(Boolean).join(", ");
const labelled = (label, value) => (text(value) ? `${label} ${text(value)}` : "");
const same = (value) => text(value).toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, "");

// [field, label]. The portfolio never holds an email address, phone number or location.
const PROFILE = [
  ["name", "Name"], ["professionalTitle", "Title"], ["description", "Introduction"],
  ["email", "Email"], ["phone", "Phone"], ["location", "Location"],
  ["linkedin", "LinkedIn"], ["github", "GitHub"], ["websiteURL", "Website"],
];
const RESUME_ONLY = ["email", "phone", "location", "languages"];
const TOP_LEVEL = ["name", "professionalTitle", "description"];
const profileValue = (data, field) => text(TOP_LEVEL.includes(field) ? data?.[field] : data?.contact?.[field]);

// field → an entry's heading (also what identifies it), and its short details.
const LISTS = {
  projects: { untitled: "Untitled project", title: (i) => text(i.name), meta: (i) => [i.demo, i.github] },
  experience: { untitled: "Untitled role", title: (i) => joined(i.role, i.company), meta: (i) => [i.years, i.technologies] },
  skills: { title: (i) => text(i.domain) || "General", meta: () => [], body: (i) => i.languages.join(", ") },
  education: {
    untitled: "Education",
    title: (i) => joined(i.degree, i.specialization, i.college || i.school),
    meta: (i) => [
      [i.startYear, i.endYear].filter(Boolean).join(" – "), i.location, i.college ? labelled("School", i.school) : "",
      labelled("CGPA", i.cgpa), labelled("Class 12", i.twelfth), labelled("Class 10", i.tenth),
    ],
  },
  achievements: { untitled: "Untitled award", title: (i) => text(i.title), meta: (i) => [[i.month, i.year].filter(Boolean).join(" ")] },
  certifications: { untitled: "Untitled certification", title: (i) => text(i.name), meta: (i) => [i.issuer, i.year] },
  languages: { untitled: "Untitled language", title: (i) => text(i.name), meta: (i) => [i.proficiency] },
};
const SECTIONS = [
  ["projects", ["projects"]], ["experience", ["experience"]], ["skills", ["skills"]], ["education", ["education"]],
  ["recognition", ["achievements", "certifications"]], ["languages", ["languages"]],
];

const hasEntry = (field, item) => (field === "skills" ? list(item).some((group) => hasText({ languages: group.languages })) : hasText(item));
const entries = (data, field) => list(data?.[field]).filter((item) => hasEntry(field, item));
const itemId = (field, index) => `${field}:${index}`;

// The résumé keeps rich text; the portfolio copy is plain text. Images are only for the portfolio.
export function readImport({ profile, pages }, uid) {
  const parsed = toResumeFormat(profile);
  const resume = { ...parsed };
  const images = {};
  // Keep only what the portfolio copy would keep, so an item has the same id in both.
  for (const field of ["projects", "experience", "skills", "achievements", "certifications"]) {
    resume[field] = [];
    parsed[field].forEach((item, index) => {
      if (!portfolioContent({ [field]: [item] })[field].length) return;
      const image = text(profile[field]?.[index]?.image);
      if (image.startsWith("https://")) images[itemId(field, resume[field].length)] = image;
      resume[field].push(item);
    });
  }
  return { resume, portfolio: portfolioContent(resume, uid, { fromResume: true }), images, pages: Array.isArray(pages) ? pages : [] };
}

// images: item id → link to its copy in our storage.
export function withImages(portfolio, images) {
  const result = { ...portfolio };
  for (const field of ["projects", "achievements", "certifications"]) {
    result[field] = portfolio[field].map((item, index) => ({ ...item, image: images[itemId(field, index)] ?? "" }));
  }
  return result;
}

export function describeImport({ resume, portfolio, images, pages }, known) {
  const place = (field) => ({
    // A degree with grades only has nothing to show on a portfolio.
    portfolio: !RESUME_ONLY.includes(field) && (field !== "education" || portfolio.education.length > 0),
    resume: true,
  });
  const profile = PROFILE.filter(([field]) => profileValue(resume, field)).map(([field, label]) => ({
    id: `profile:${field}`, title: label, meta: [], text: richTextToPlainText(profileValue(resume, field)),
    ...place(field), ...(field === "name" && { required: true }),
  }));
  const lists = SECTIONS.map(([key, fields]) => ({
    key,
    label: SECTION_LABELS[key] ?? "Languages",
    items: fields.flatMap((field) => entries(resume, field).map((item, index) => ({
      id: itemId(field, index),
      title: LISTS[field].title(item) || LISTS[field].untitled,
      meta: LISTS[field].meta(item).map(text).filter(Boolean),
      text: LISTS[field].body?.(item) ?? richTextToPlainText(item.description),
      image: images[itemId(field, index)] ?? "",
      ...place(field),
    }))),
  }));
  return {
    name: resume.name || text(known?.name),
    professionalTitle: resume.professionalTitle,
    site: pages.length ? new URL(pages[0]).hostname.replace(/^www\./, "") : "",
    pages,
    missingLinks: [["github", "GitHub"], ["linkedin", "LinkedIn"]]
      .filter(([field]) => !profileValue(resume, field) && !profileValue(known, field)).map(([, label]) => label),
    sections: [{ key: "profile", label: "Profile", items: profile }, ...lists].filter(({ items }) => items.length),
  };
}

const isSingle = (field, current) => field === "education" && !Array.isArray(current?.education);
// Entries without a heading are the same only if their text is, so "1.0 kW" and "10 kW" stay apart.
const plain = (item) => richTextToPlainText(item.description).toLowerCase().replace(/\s+/g, " ").trim();
const identity = (field, item) => same(LISTS[field].title(item)) || (plain(item) && `text:${plain(item)}`);
// With nothing to identify an entry by, such as a degree with only grades, assume it is a different one.
const differs = (field, old, item) => !identity(field, item) || identity(field, old) !== identity(field, item);

function projectLink(value) {
  const href = webHref(value);
  if (!href) return "";
  const url = new URL(href);
  if (url.username || url.password || !url.hostname.includes(".")) return "";
  const host = url.host.replace(/^www\./, "");
  const path = url.pathname.replace(/\/+$/, "");
  if (host === "github.com") {
    if (!/^\/[^/]+\/[^/]+$/.test(path)) return "";
    return host + path.toLowerCase().replace(/\.git$/, "");
  }
  return host + path + url.search + url.hash;
}

// A résumé can append a role to a project name. Require a shared link as well.
const projectName = (item) => same(text(item.name).replace(/\s*\([^()]*\b(?:developer|engineer|designer|lead|founder|maintainer|contributor)\)$/i, ""));
function sameProject(old, item) {
  const name = projectName(item);
  if (!name || projectName(old) !== name) return false;
  let shared = false;
  for (const field of ["demo", "github"]) {
    if (!text(old[field]) || !text(item[field])) continue;
    const a = projectLink(old[field]);
    const b = projectLink(item[field]);
    if (!a || a !== b) return false;
    shared = true;
  }
  return shared;
}

// Pairs each imported entry with the saved entry it describes, using each saved entry once.
function pair(current, imported, field) {
  const saved = entries(current, field);
  const incoming = entries(imported, field);
  const used = new Set();
  const matches = incoming.map((item) => {
    // A résumé holds one degree, so there is only ever one to update.
    const single = isSingle(field, current) && saved.length;
    const index = single ? 0 : saved.findIndex((old, i) => !used.has(i) && !differs(field, old, item));
    if (index >= 0) used.add(index);
    return index;
  });
  // Reserve exact titles first, including when an older role-qualified copy is hidden.
  if (field === "projects") {
    incoming.forEach((item, i) => {
      if (matches[i] >= 0) return;
      const candidates = saved.flatMap((old, j) => !used.has(j) && sameProject(old, item) ? [j] : []);
      if (candidates.length !== 1) return;
      matches[i] = candidates[0];
      used.add(candidates[0]);
    });
  }
  return matches;
}

// Ids of imported items the user already has, and which of those are hidden, have an image, or would replace a different one.
export function findMatches(current, imported) {
  const matches = [];
  const hidden = [];
  const replaces = [];
  const images = [];
  if (!current || !imported) return { matches, hidden, replaces, images };
  const found = (id, isOff) => {
    matches.push(id);
    if (isOff) hidden.push(id);
  };
  for (const [field] of PROFILE) {
    if (profileValue(imported, field) && profileValue(current, field)) found(`profile:${field}`, fieldHidden(current, field));
  }
  for (const field of Object.keys(LISTS)) {
    const saved = entries(current, field);
    pair(current, imported, field).forEach((match, index) => {
      if (match < 0) return;
      found(itemId(field, index), isHidden(saved[match]));
      if (text(saved[match].image)) images.push(itemId(field, index));
      if (field === "education" && differs(field, saved[match], entries(imported, field)[index])) replaces.push(itemId(field, index));
    });
  }
  return { matches, hidden, replaces, images };
}

const withoutBlanks = (item) => Object.fromEntries(Object.entries(item).filter(([, value]) => (Array.isArray(value) ? value.length : text(value))));

function updateEntry(field, old, item) {
  if (field === "skills") return { ...old, languages: [...old.languages.filter(text), ...item.languages] };
  // A different degree replaces the saved one; mixing the two would invent a degree.
  if (field === "education" && differs(field, old, item)) return item;
  // An image the user already chose stays.
  return { ...old, ...withoutBlanks(item), ...(text(old.image) && { image: old.image }) };
}

/*
 * Adds every imported item that wasn't removed. Nothing the user already has is deleted.
 * Shown: updates the matching saved item, or is added.
 * Hidden: the matching saved item is left alone, or the new one is saved as hidden.
 */
function merge(current, imported, { hidden = [], removed = [], name = "" }) {
  const result = { ...current };
  for (const [field] of PROFILE) {
    const id = `profile:${field}`;
    const value = profileValue(imported, field);
    if (!value || removed.includes(id)) continue;
    const off = hidden.includes(id);
    if (off && profileValue(current, field)) continue;
    if (TOP_LEVEL.includes(field)) result[field] = value;
    else result.contact = { ...result.contact, [field]: value };
    if (field !== "name" && off !== fieldHidden(result, field)) result.hiddenFields = toggleField(result, field);
  }
  for (const field of Object.keys(LISTS)) {
    if (!(field in imported)) continue;
    const saved = entries(current, field);
    const matches = pair(current, imported, field);
    let changed = false;
    entries(imported, field).forEach((entry, index) => {
      const id = itemId(field, index);
      const off = hidden.includes(id);
      const match = matches[index];
      if (removed.includes(id) || (off && match >= 0)) return;
      let item = entry;
      if (field === "skills") {
        // List each skill once, unless its only copy is in a hidden group.
        const known = new Set(saved.filter((group, i) => off || i === match || !isHidden(group)).flatMap((group) => group.languages.map(same)));
        item = { ...entry, languages: entry.languages.filter((skill) => !known.has(same(skill))) };
        if (match < 0 && !item.languages.length) return;
      }
      changed = true;
      if (match >= 0) saved[match] = setHidden(updateEntry(field, saved[match], item), false);
      else saved.push(setHidden(item, off));
    });
    if (changed) result[field] = isSingle(field, current) ? saved[0] : saved;
  }
  return text(result.name) ? result : { ...result, name: imported.name || text(name) };
}

export const mergePortfolio = (current, imported, choices) => merge(current ?? portfolioContent({}), imported, choices);

export const mergeResumeContent = (current, imported, choices) => merge(current ?? toResumeFormat(), imported, choices);
