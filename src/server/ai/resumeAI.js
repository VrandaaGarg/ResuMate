import { ServiceError } from "../lib/errors.js";
import { runAiJob, runFileJob, startDeadline } from "../lib/limits.js";
import { generateJson, generateText } from "./openrouter.js";
import { hasText, htmlToText } from "../lib/html.js";
import { loadResumeContent } from "../lib/resumeFiles.js";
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
  detailLevel,
} from "./prompts.js";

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
