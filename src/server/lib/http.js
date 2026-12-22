import { ServiceError } from "./errors.js";
import { hasText } from "./html.js";

const MAX_RESUME_JSON = 100_000;
const MAX_FIELD_CHARS = 20_000;
const MAX_DEPTH = 6;
const RESUME_SECTIONS = ["description", "skills", "experience", "projects", "education", "achievements", "certifications", "languages", "activities"];

export function requireText(value, label, maxLength) {
  if (typeof value !== "string" || !value.trim()) {
    throw new ServiceError(`${label} is required`, 400);
  }
  if (value.length > maxLength) {
    throw new ServiceError(`${label} must be under ${maxLength.toLocaleString("en-US")} characters`, 413);
  }
  return value.trim();
}

// Field limits are checked before any HTML conversion runs.
function assertFieldSizes(value, depth = 0) {
  if (typeof value === "string") {
    if (value.length > MAX_FIELD_CHARS) throw new ServiceError("A resume field is too long", 413);
    return;
  }
  if (!value || typeof value !== "object") return;
  if (depth >= MAX_DEPTH) throw new ServiceError("Resume data is invalid", 400);
  for (const item of Object.values(value)) assertFieldSizes(item, depth + 1);
}

export function requireResume(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ServiceError("Add some resume content first", 400);
  }
  if (JSON.stringify(value).length > MAX_RESUME_JSON) {
    throw new ServiceError("Resume data is too large", 413);
  }
  assertFieldSizes(value);
  if (!RESUME_SECTIONS.some((key) => hasText(value[key]))) {
    throw new ServiceError("Add some resume content first", 400);
  }
  return value;
}

export const readStyle = (style) => (style === "elaborative" ? "elaborative" : "concise");

export function errorDetails(error, fallbackMessage) {
  const status = error instanceof ServiceError ? error.status : 500;

  // Log the cause without resume content or model output.
  console.error(`${fallbackMessage}:`, error instanceof ServiceError ? error.message : error?.name);
  return { status, error: error instanceof ServiceError && error.expose ? error.message : fallbackMessage };
}

export function sendError(res, error, fallbackMessage) {
  const details = errorDetails(error, fallbackMessage);
  return res.status(details.status).json({ error: details.error });
}

// Wraps a route so every failure goes through sendError with a safe message.
export const route = (fallbackMessage, run) => async (req, res) => {
  try {
    return res.json(await run(req.body, req, res));
  } catch (error) {
    return sendError(res, error, fallbackMessage);
  }
};
