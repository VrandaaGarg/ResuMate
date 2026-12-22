import express from "express";
import {
  checkATSCompatibility,
  checkATSFromFile,
  enhanceBullet,
  jobMatching,
  jobMatchingFromFile,
  parseResumeFromFile,
} from "../ai/resumeAI.js";
import { readStyle, requireResume, requireText, route } from "../lib/http.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { requireOwnedResume } from "../storage/cloudinary.js";

const MAX_TEXT = 5_000;
const MAX_JOB_DESCRIPTION = 20_000;

const router = express.Router();

// Sign-in is checked in routes/index.js. The quota and body parsing run before any AI work.
router.use(
  rateLimit({ windowMs: 15 * 60 * 1000, max: 30, key: (req) => req.userId, message: "Too many AI requests. Please try again in a few minutes." }),
  express.json({ limit: "200kb" })
);

router.post(
  "/enhance-bullet",
  route("AI request failed", async (body) => ({
    result: await enhanceBullet(requireText(body?.text, "Text", MAX_TEXT)),
  }))
);

router.post(
  "/jd-match",
  route("AI matching failed", (body) =>
    jobMatching(
      readStyle(body?.style),
      requireText(body?.jobDescription, "Job description", MAX_JOB_DESCRIPTION),
      requireResume(body?.resume)
    )
  )
);

router.post(
  "/jd-match-file",
  route("AI matching from file failed", (body, req) =>
    jobMatchingFromFile(
      req.userId,
      requireOwnedResume(req.userId, body?.fileId),
      requireText(body?.jobDescription, "Job description", MAX_JOB_DESCRIPTION),
      readStyle(body?.style)
    )
  )
);

router.post(
  "/ats-score",
  route("Failed to evaluate ATS score", (body) => checkATSCompatibility(requireResume(body)))
);

router.post(
  "/parse-resume",
  route("Failed to parse resume", async (body, req) => ({
    success: true,
    data: await parseResumeFromFile(req.userId, requireOwnedResume(req.userId, body?.fileId)),
  }))
);

router.post(
  "/ats-check-file",
  route("Failed to analyze ATS compatibility", async (body, req) => ({
    success: true,
    data: await checkATSFromFile(req.userId, requireOwnedResume(req.userId, body?.fileId)),
  }))
);

export default router;
