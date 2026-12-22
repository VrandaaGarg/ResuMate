import { ApiError, postJson } from "./api.js";
import { sanitizeRichText } from "./sanitize.js";

async function postFileJob(path, body, options) {
  const data = await postJson(path, body, options);
  if (data.success === false && data.error) throw new ApiError(data.error, data.status);
  if (data.success !== true || !data.data || typeof data.data !== "object") {
    throw new Error("Invalid response from the server");
  }
  return data.data;
}

// Enhance a single resume field; returns "" when the AI is unavailable.
// The result is rendered as HTML, so it's sanitized here.
export async function enhance(text) {
  try {
    const data = await postJson("/enhance-bullet", { text });
    return sanitizeRichText(data.result);
  } catch (err) {
    console.error("AI enhance error:", err.message);
    return "";
  }
}

export function matchJD({ style, jobDescription, resume }) {
  return postJson("/jd-match", { style, jobDescription, resume });
}

export function atsScore(resume) {
  return postJson("/ats-score", resume);
}

export function parseResumeFromUpload(fileId) {
  return postFileJob("/parse-resume", { fileId });
}

export function checkATSFromUpload(fileId) {
  return postFileJob("/ats-check-file", { fileId });
}

export function matchJDFromFile(fileId, jobDescription, style) {
  return postJson("/jd-match-file", { fileId, jobDescription, style });
}

// source: { url } or { text }
export function importWebsite(source, signal, onRead) {
  return postFileJob("/import-website", { ...source, progress: Boolean(onRead) }, {
    signal,
    onHeaders(headers) {
      const count = Number(headers.get("X-Import-Pages"));
      if (Number.isInteger(count) && count > 0) onRead?.(count);
    },
  });
}
