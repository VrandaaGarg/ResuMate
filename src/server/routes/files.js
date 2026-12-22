import express from "express";
import { requireText, route } from "../lib/http.js";
import { rateLimit } from "../middleware/rateLimit.js";
import {
  confirmResumeUpload,
  createAvatarUpload,
  createResumeUpload,
  deleteReplacedPhoto,
  deleteResume,
  resumeLink,
} from "../storage/cloudinary.js";

const router = express.Router();

router.use(
  rateLimit({ windowMs: 15 * 60 * 1000, max: 60, key: (req) => req.userId, message: "Too many file requests. Please try again in a few minutes." }),
  express.json({ limit: "10kb" })
);

router.post(
  "/resume-upload",
  route("Could not start the upload", (body, req) =>
    createResumeUpload(req.userId, requireText(body?.fileName, "File name", 255))
  )
);

router.post(
  "/resume-confirm",
  route("Could not save the upload", (body, req) => confirmResumeUpload(req.userId, body?.uploadId))
);

router.post(
  "/resume-link",
  route("Could not open the file", (body, req) => resumeLink(req.userId, body?.fileId, { download: body?.download === true }))
);

router.post(
  "/resume-delete",
  route("Could not delete the file", async (body, req) => {
    await deleteResume(req.userId, body?.fileId);
    return { ok: true };
  })
);

router.post(
  "/avatar-upload",
  route("Could not start the upload", (body, req) => createAvatarUpload(req.userId, body?.slot))
);

router.post(
  "/avatar-delete-old",
  route("Could not delete the old photo", async (body, req) => {
    await deleteReplacedPhoto(req.userId, body?.url);
    return { ok: true };
  })
);

// Unknown file routes stop here instead of falling through to the AI router and its quota.
router.use((_req, res) => res.status(404).json({ error: "Not found" }));

export default router;
