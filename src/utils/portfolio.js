import { richTextToPlainText } from "./sanitize.js";
import { list, str, webHref } from "../Components/Portrait/portraitHelpers.js";
import { portfolioDesign, portfolioTemplate } from "./portfolioDesign.js";

function link(value) {
  const href = webHref(value);
  if (!href) return "";
  const url = new URL(href);
  return url.username || url.password || !url.hostname.includes(".") ? "" : href;
}

function portrait(value, uid, published) {
  const href = link(value);
  if (!href) return "";
  const url = new URL(href);
  if (url.origin !== "https://res.cloudinary.com") return "";
  const match = url.pathname.match(/^\/[^/]+\/image\/upload\/(?:v\d+\/)?resumate\/(?:avatars|resume-photos)\/([\w-]+)\/[\w.-]+$/);
  return match && (published || match[1] === uid) ? url.origin + url.pathname : "";
}

export function portfolioIdentity(source) {
  return {
    name: typeof source?.name === "string" ? source.name.trim() : "",
    professionalTitle: typeof source?.professionalTitle === "string" ? source.professionalTitle.trim() : "",
  };
}

// Only copy portfolio fields. Saved drafts contain plain text, even where a résumé used rich text.
export function portfolioContent(source, uid, { fromResume = false, published = false } = {}) {
  const description = fromResume ? richTextToPlainText : str;
  const education = Array.isArray(source.education) ? source.education : [source.education];
  return {
    ...portfolioIdentity(source),
    description: description(source.description),
    imgUrl: portrait(source.imgUrl, uid, published),
    contact: {
      linkedin: link(source.contact?.linkedin),
      github: link(source.contact?.github),
      websiteURL: link(source.contact?.websiteURL),
    },
    skills: list(source.skills).map((group) => ({
      domain: str(group.domain),
      languages: Array.isArray(group.languages) ? group.languages.map(str).filter(Boolean) : [],
    })).filter((group) => group.languages.length),
    projects: list(source.projects).map((item) => ({
      name: str(item.name), description: description(item.description),
      demo: link(item.demo), github: link(item.github),
    })).filter((item) => item.name || item.description),
    experience: list(source.experience).map((item) => ({
      role: str(item.role), company: str(item.company), years: str(item.years),
      technologies: str(item.technologies), description: description(item.description),
    })).filter((item) => item.role || item.company || item.description),
    education: list(education).map((item) => ({
      degree: str(item.degree), specialization: str(item.specialization), college: str(item.college),
      school: str(item.school), location: str(item.location),
      startYear: str(item.startYear), endYear: str(item.endYear),
    })).filter((item) => item.degree || item.college || item.specialization || item.school),
    achievements: list(source.achievements).map((item) => ({
      title: str(item.title), description: description(item.description), month: str(item.month), year: str(item.year),
    })).filter((item) => item.title || item.description),
    certifications: list(source.certifications).map((item) => ({
      name: str(item.name), issuer: str(item.issuer), year: str(item.year),
    })).filter((item) => item.name),
  };
}

export function normalizePortfolio(data, uid, { published = false } = {}) {
  return {
    templateId: portfolioTemplate(data?.templateId).id,
    design: portfolioDesign(data?.design),
    content: portfolioContent(data?.content ?? {}, uid, { published }),
  };
}

// Build the public document from scratch. Hidden data must never reach a visitor's browser.
export function visiblePortfolio(draft, uid, options) {
  const result = normalizePortfolio(draft, uid, options);
  const { design, content } = result;
  if (!design.showPhoto) content.imgUrl = "";
  for (const key of design.hidden) {
    if (key === "recognition") {
      content.achievements = [];
      content.certifications = [];
    } else {
      content[key] = [];
    }
  }
  return result;
}

export function draftProblem(draft) {
  const { content } = draft;
  if (!portfolioIdentity(content).name) return "Enter your name before saving.";
  const invalid = (url) => str(url) && !link(url);
  for (const [field, label] of [["linkedin", "LinkedIn"], ["github", "GitHub"], ["websiteURL", "website"]]) {
    if (invalid(content.contact[field])) return `Check your ${label} link. Use a web address such as https://example.com.`;
  }
  for (const [i, project] of content.projects.entries()) {
    if (invalid(project.demo) || invalid(project.github)) return `Check the links in project ${i + 1}. Use a valid web address.`;
  }
  const required = {
    projects: ["project", "name or description"],
    experience: ["experience", "role, company or description"],
    skills: ["skill group", "at least one skill"],
    education: ["education", "degree, subject or school"],
    achievements: ["achievement", "title or description"],
    certifications: ["certification", "name"],
  };
  for (const [key, [label, fields]] of Object.entries(required)) {
    const index = content[key].findIndex((entry) => !portfolioContent({ [key]: [entry] })[key].length);
    if (index !== -1) return `Add ${fields} to ${label} ${index + 1}, or remove the entry.`;
  }
  return "";
}
