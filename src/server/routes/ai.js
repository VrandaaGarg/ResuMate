import express from "express";
import {
  checkATSCompatibility,
  checkATSFromFile,
  enhanceBullet,
  importWebsite,
  jobMatching,
  jobMatchingFromFile,
  parseResumeFromFile,
} from "../ai/resumeAI.js";
import { errorDetails, readStyle, requireResume, requireText, route } from "../lib/http.js";
import { requireWebsite } from "../lib/website.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { requireOwnedResume } from "../storage/cloudinary.js";

const MAX_TEXT = 5_000;
const MAX_JOB_DESCRIPTION = 20_000;
const MAX_WEBSITE_TEXT = 40_000;
const IMPORT_ERROR = "We couldn’t import that website. Please try again.";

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

router.post(
  "/import-website",
  rateLimit({ windowMs: 60 * 60 * 1000, max: 10, key: (req) => req.userId, message: "You’ve reached the import limit. Please try again in an hour." }),
  async (req, res) => {
    const { body } = req;
    const cancelled = new AbortController();
    res.on("close", () => cancelled.abort());
    try {
      const source = body?.text === undefined
        ? { url: requireWebsite(body?.url) }
        : { text: requireText(body.text, "Text", MAX_WEBSITE_TEXT) };
      // Opt-in clients can start showing the page count while the same JSON response is prepared.
      const onRead = (count) => {
        if (!source.url || body.progress !== true || res.destroyed) return;
        res.set({
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store, no-transform",
          "X-Accel-Buffering": "no",
          "X-Import-Pages": String(count),
        });
        res.write("\n");
      };
      const data = await importWebsite(source, cancelled.signal, onRead);
      if (res.destroyed) return;
      const result = { success: true, data };
      return res.headersSent ? res.end(JSON.stringify(result)) : res.json(result);
    } catch (error) {
      if (res.destroyed) return;
      const details = errorDetails(error, IMPORT_ERROR);
      // Once the page count is sent the HTTP status is fixed. Carry later errors in the body.
      if (res.headersSent) return res.end(JSON.stringify({ success: false, ...details }));
      return res.status(details.status).json({ error: details.error });
    }
  }
);

export default router;
