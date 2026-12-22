import { sanitizeRichText } from "./sanitize.js";

const text = (value) => (typeof value === "string" ? value.trim() : "");
const list = (value) => (Array.isArray(value) ? value : []);

// Parsed rich text is model output, so only basic formatting tags survive.
const richText = (value) => sanitizeRichText(text(value));

// Keeps only http(s) links; bare domains such as "github.com/jane" get https://.
function link(value) {
  const raw = text(value);
  if (!raw) return "";
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

// Maps the /api/parse-resume result to the resume structure used by the builder.
export function toResumeFormat(parsed = {}) {
  const contact = parsed.contact ?? {};
  const education = parsed.education ?? {};
  const skills = list(parsed.skills)
    .map((group) => ({
      domain: text(group?.domain) || "General",
      languages: list(group?.languages).map(text).filter(Boolean),
    }))
    .filter((group) => group.languages.length > 0);

  return {
    name: text(parsed.name),
    professionalTitle: text(parsed.professionalTitle),
    description: richText(parsed.description),
    contact: {
      email: text(contact.email),
      phone: text(contact.phone),
      location: text(contact.location),
      linkedin: link(contact.linkedin),
      github: link(contact.github),
      websiteURL: link(contact.websiteURL),
    },
    skills: skills.length > 0 ? skills : [{ domain: "General", languages: [] }],
    experience: list(parsed.experience).map((item) => ({
      company: text(item?.company),
      role: text(item?.role),
      technologies: text(item?.technologies),
      years: text(item?.years),
      description: richText(item?.description),
    })),
    projects: list(parsed.projects).map((item) => ({
      name: text(item?.name),
      description: richText(item?.description),
      github: link(item?.github),
      demo: link(item?.demo),
    })),
    education: {
      college: text(education.college),
      degree: text(education.degree),
      specialization: text(education.specialization),
      location: text(education.location),
      startYear: text(education.startYear),
      endYear: text(education.endYear),
      cgpa: text(education.cgpa),
      school: text(education.school),
      tenth: text(education.tenth),
      twelfth: text(education.twelfth),
    },
    achievements: list(parsed.achievements).map((item) => ({
      title: text(item?.title),
      description: richText(item?.description),
      year: text(item?.year),
      month: text(item?.month),
    })),
    certifications: list(parsed.certifications).map((item) => ({
      name: text(item?.name), issuer: text(item?.issuer), year: text(item?.year),
    })),
    languages: list(parsed.languages).map((item) => ({
      name: text(item?.name), proficiency: text(item?.proficiency),
    })),
    references: list(parsed.references).map((item) => ({
      name: text(item?.name), role: text(item?.role), contact: text(item?.contact),
    })),
    interests: text(parsed.interests),
    activities: text(parsed.activities),
  };
}
