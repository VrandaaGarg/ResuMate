import process from "node:process";
import { ServiceError } from "../lib/errors.js";
import { runAiJob, runFileJob, startDeadline } from "../lib/limits.js";
import { generateJson, generateText } from "./openrouter.js";
import { hasText, htmlToText } from "../lib/html.js";
import { loadResumeContent } from "../lib/resumeFiles.js";
import { readWebsite } from "../lib/website.js";
import {
  ATS_SCHEMA,
  ATS_SECTIONS,
  ATS_SYSTEM,
  BUILDER_RESUME_NOTE,
  ENHANCE_SYSTEM,
  JOB_FIT_SCHEMA,
  JOB_FIT_SYSTEM,
  PARSE_SCHEMA,
  PARSE_SYSTEM,
  PDF_RESUME_NOTE,
  TEXT_RESUME_NOTE,
  WEBSITE_SCHEMA,
  WEBSITE_SYSTEM,
  detailLevel,
} from "./prompts.js";

const IMPORT_MODEL = "anthropic/claude-haiku-5.5";

const list = (value) => (Array.isArray(value) ? value : []);

// Sends resume content as plain text. Names and contact details never leave the server;
// ATS only needs to know which contact fields are filled in.
function resumeForPrompt(resume, { includeContactPresence = false } = {}) {
  const education = Array.isArray(resume.education) ? resume.education[0] : resume.education;
  const contact = resume.contact ?? {};

  return JSON.stringify(
    {
      professionalTitle: htmlToText(resume.professionalTitle),
      summary: htmlToText(resume.description),
      ...(includeContactPresence && {
        contactDetailsProvided: Object.fromEntries(
          ["email", "phone", "location", "linkedin", "github", "websiteURL"].map((key) => [key, Boolean(htmlToText(contact[key]))])
        ),
      }),
      skills: list(resume.skills).map((group) =>
        typeof group === "string"
          ? { category: "", skills: [htmlToText(group)] }
          : { category: htmlToText(group?.domain), skills: list(group?.languages).map(htmlToText).filter(Boolean) }
      ),
      experience: list(resume.experience).map((item) => ({
        role: htmlToText(item?.role),
        company: htmlToText(item?.company),
        dates: htmlToText(item?.years),
        technologies: htmlToText(item?.technologies),
        description: htmlToText(item?.description),
      })),
      projects: list(resume.projects).map((item) => ({
        name: htmlToText(item?.name),
        description: htmlToText(item?.description),
        hasRepositoryLink: Boolean(item?.github),
        hasLiveDemoLink: Boolean(item?.demo),
      })),
      education: education
        ? Object.fromEntries(
            ["college", "degree", "specialization", "location", "startYear", "endYear", "cgpa", "school", "tenth", "twelfth"].map(
              (key) => [key, htmlToText(education[key])]
            )
          )
        : {},
      achievements: list(resume.achievements).map((item) => ({
        title: htmlToText(item?.title),
        description: htmlToText(item?.description),
        date: [item?.month, item?.year].filter(Boolean).join(" "),
      })),
      certifications: list(resume.certifications).map((item) => ({
        name: htmlToText(item?.name), issuer: htmlToText(item?.issuer), year: htmlToText(item?.year),
      })),
      languages: list(resume.languages).map((item) => ({
        name: htmlToText(item?.name), proficiency: htmlToText(item?.proficiency),
      })),
      activities: htmlToText(resume.activities),
    },
    null,
    2
  );
}

const clampScore = (value) => Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
const cleanList = (value) => list(value).filter((item) => typeof item === "string" && item.trim());

function toJobFitResult(result) {
  return {
    score: clampScore(result.score),
    strengths: cleanList(result.strengths),
    weaknesses: cleanList(result.weaknesses),
    suggestionsToAlignBetter: cleanList(result.suggestionsToAlignBetter),
    skillGapAnalysis: {
      matchedSkills: cleanList(result.skillGapAnalysis?.matchedSkills),
      missingSkills: cleanList(result.skillGapAnalysis?.missingSkills),
      recommendations: cleanList(result.skillGapAnalysis?.recommendations),
    },
    notes: cleanList(result.notes),
  };
}

// The UI expects { [section]: { missing, suggestions } } with empty sections left out.
function toAtsResult(result) {
  const sectionWiseFeedback = {};
  for (const entry of list(result.sections)) {
    const missing = cleanList(entry?.missing);
    const suggestions = cleanList(entry?.suggestions);
    if (!ATS_SECTIONS.includes(entry?.section) || (!missing.length && !suggestions.length)) continue;

    const feedback = (sectionWiseFeedback[entry.section] ??= { missing: [], suggestions: [] });
    feedback.missing.push(...missing);
    feedback.suggestions.push(...suggestions);
  }
  return {
    atsScore: clampScore(result.atsScore),
    sectionWiseFeedback,
    generalTips: cleanList(result.generalTips),
  };
}

const jobDescriptionBlock = (jobDescription) => `<job_description>\n${jobDescription}\n</job_description>`;
const fileNote = (resumeFile) => (resumeFile.kind === "pdf" ? PDF_RESUME_NOTE : TEXT_RESUME_NOTE);

export function enhanceBullet(text) {
  return runAiJob(async () => {
    const result = await generateText({
      system: ENHANCE_SYSTEM,
      user: `<resume_field>\n${text}\n</resume_field>`,
      maxTokens: 3000,
    });
    return result.replace(/^```(?:html)?\s*|\s*```$/g, "").trim();
  });
}

export function jobMatching(style, jobDescription, resume) {
  return runAiJob(async () => {
    const result = await generateJson({
      system: JOB_FIT_SYSTEM,
      user: `${jobDescriptionBlock(jobDescription)}\n\n<resume>\n${resumeForPrompt(resume)}\n</resume>\n\n${BUILDER_RESUME_NOTE}\n${detailLevel(style)}`,
      schema: JOB_FIT_SCHEMA,
      maxTokens: 10000,
      effort: "medium",
    });
    return toJobFitResult(result);
  });
}

export function jobMatchingFromFile(uid, fileId, jobDescription, style) {
  return runFileJob(async () => {
    const deadline = startDeadline();
    const resumeFile = await loadResumeContent(uid, fileId, deadline);
    const result = await generateJson({
      system: JOB_FIT_SYSTEM,
      user: [
        ...resumeFile.parts,
        {
          type: "text",
          text: `The candidate's resume is attached above.\n\n${jobDescriptionBlock(jobDescription)}\n\n${detailLevel(style)}`,
        },
      ],
      schema: JOB_FIT_SCHEMA,
      maxTokens: 10000,
      effort: "medium",
      deadline,
    });
    return toJobFitResult(result);
  });
}

export function checkATSCompatibility(resume) {
  return runAiJob(async () => {
    const result = await generateJson({
      system: ATS_SYSTEM,
      user: `<resume>\n${resumeForPrompt(resume, { includeContactPresence: true })}\n</resume>\n\n${BUILDER_RESUME_NOTE}`,
      schema: ATS_SCHEMA,
      maxTokens: 10000,
      effort: "medium",
    });
    return toAtsResult(result);
  });
}

export function checkATSFromFile(uid, fileId) {
  return runFileJob(async () => {
    const deadline = startDeadline();
    const resumeFile = await loadResumeContent(uid, fileId, deadline);
    const result = await generateJson({
      system: ATS_SYSTEM,
      user: [...resumeFile.parts, { type: "text", text: `Evaluate the resume attached above.\n\n${fileNote(resumeFile)}` }],
      schema: ATS_SCHEMA,
      maxTokens: 10000,
      effort: "medium",
      deadline,
    });
    return toAtsResult(result);
  });
}

export function parseResumeFromFile(uid, fileId) {
  return runFileJob(async () => {
    const deadline = startDeadline();
    const resumeFile = await loadResumeContent(uid, fileId, deadline);
    const result = await generateJson({
      system: PARSE_SYSTEM,
      user: [...resumeFile.parts, { type: "text", text: "Extract the resume attached above." }],
      schema: PARSE_SCHEMA,
      maxTokens: 16000,
      deadline,
    });
    if (!hasText(result)) throw new ServiceError("No resume details were found in this file", 422);
    return result;
  });
}

// Ignores only what never changes the page: scheme, www, host case and a final slash.
const comparable = (url) => url.replace(/^https?:\/\//i, "").replace(/^[^/?#]+/, (host) => host.toLowerCase().replace(/^www\./, "")).replace(/\/$/, "");
const digits = (value) => value.replace(/\D/g, "");

// Links and contact details must appear in the source as a whole, so a made-up one is never imported.
// The patterns are bounded: this runs on up to 60,000 characters of someone else's text.
function keepSourcedDetails(result, source) {
  const words = source.split(/[\s()[\]<>"'|]+/)
    .filter((word) => word.length > 3 && word.length <= 2_048)
    .map((word) => word.replace(/^(?:mailto|tel):/i, "").replace(/[.,;:!?]{1,3}$/, ""));
  const links = new Map(words.map((word) => [comparable(word), word]));
  const emails = new Map(words.map((word) => [word.toLowerCase(), word]));
  const phones = new Map((source.match(/\+?\(?\d[\d ().-]{5,22}\d/g) ?? []).map((phone) => [digits(phone), phone]));
  const { email, phone, linkedin, github } = result.contact;

  // Every value returned is the source's own text, never the model's.
  const link = (value, host) => {
    const key = comparable(value.trim());
    return /^[^/@]+\.[^/@]/.test(key) && (!host || host.test(key)) ? links.get(key) ?? "" : "";
  };

  return {
    ...result,
    contact: {
      ...result.contact,
      // Sites can mask addresses as "[email protected]".
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? emails.get(email.trim().toLowerCase()) ?? "" : "",
      phone: phones.get(digits(phone)) ?? "",
      linkedin: link(linkedin, /^(?:[a-z]+\.)?linkedin\.com\/in\/./),
      github: link(github, /^github\.com\/[^/]+$/),
    },
    projects: result.projects.map((item) => ({
      ...item,
      github: link(item.github, /^(?:github\.com|gitlab\.com|bitbucket\.org|codeberg\.org)\/./),
      demo: link(item.demo),
    })),
  };
}

const imageList = (images) =>
  images.length ? `\n\n<images>\n${images.map(({ id, label, file }) => JSON.stringify({ id, label, file })).join("\n")}\n</images>` : "";

// Swaps each image id for its address on the site. An unknown or repeated id is dropped.
function withImages(profile, images) {
  const left = new Map(images.map(({ id, url }) => [id, url]));
  const resolve = (item) => {
    const image = left.get(item.image) ?? "";
    left.delete(item.image);
    return { ...item, image };
  };
  return {
    ...profile,
    projects: profile.projects.map(resolve),
    achievements: profile.achievements.map(resolve),
    certifications: profile.certifications.map(resolve),
  };
}

export function importWebsite({ url, text }, cancelled, onRead) {
  return runAiJob(async () => {
    const deadline = startDeadline(undefined, cancelled);
    const source = url ? await readWebsite(url, deadline) : { text, site: "", pages: [], images: [] };
    onRead?.(source.pages.length);
    const result = await generateJson({
      model: process.env.OPENROUTER_IMPORT_MODEL || IMPORT_MODEL,
      system: WEBSITE_SYSTEM,
      user: `<website>\n${source.text}\n</website>${imageList(source.images)}\n\nExtract the owner's details from the content above.`,
      schema: WEBSITE_SCHEMA,
      maxTokens: 16000,
      deadline,
    });
    const profile = withImages(keepSourcedDetails(result, source.text), source.images);
    profile.contact.websiteURL = source.site;
    const { contact: _contact, name: _name, ...content } = profile;
    if (!hasText(content)) {
      throw new ServiceError("We couldn’t find any professional details there. Paste your text instead.", 422);
    }
    return { profile, pages: source.pages };
  });
}
