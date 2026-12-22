import express from "express";
import { ServiceError } from "../lib/errors.js";
import { requireText, route } from "../lib/http.js";
import { publicImage } from "../lib/website.js";
import { rateLimit } from "../middleware/rateLimit.js";
import {
  confirmResumeUpload,
  copyPortfolioImages,
  createAvatarUpload,
  createPortfolioImageUpload,
  createResumeUpload,
  deleteReplacedPhoto,
  deleteResume,
  resumeLink,
} from "../storage/cloudinary.js";

// Keeps one copy request well under the proxy timeout.
const MAX_IMAGES = 10;
const MAX_DELETES = 100;

const router = express.Router();

router.use(
  rateLimit({ windowMs: 15 * 60 * 1000, max: 60, key: (req) => req.userId, message: "Too many file requests. Please try again in a few minutes." }),
  express.json({ limit: "50kb" })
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

router.post(
  "/portfolio-image-upload",
  route("Could not start the upload", (_body, req) => createPortfolioImageUpload(req.userId))
);

router.post(
  "/portfolio-images-copy",
  rateLimit({ windowMs: 60 * 60 * 1000, max: 40, key: (req) => req.userId, message: "Too many images copied. Please try again in an hour." }),
  route("Could not copy the images", async (body, req, res) => {
    const urls = Array.isArray(body?.urls) ? body.urls.map(publicImage) : [];
    if (!urls.length || urls.length > MAX_IMAGES || urls.includes("")) throw new ServiceError(`Choose up to ${MAX_IMAGES} public images`, 400);
    const cancelled = new AbortController();
    res.on("close", () => cancelled.abort());
    return { images: await copyPortfolioImages(req.userId, urls, cancelled.signal) };
  })
);

router.post(
  "/portfolio-images-delete",
  route("Could not delete the images", async (body, req) => {
    const urls = Array.isArray(body?.urls) ? body.urls : [];
    if (!urls.length || urls.length > MAX_DELETES) throw new ServiceError(`Choose up to ${MAX_DELETES} images`, 400);
    const done = await Promise.allSettled(urls.map((url) => deleteReplacedPhoto(req.userId, url)));
    return { deleted: done.filter(({ status }) => status === "fulfilled").length };
  })
);

// Unknown file routes stop here instead of falling through to the AI router and its quota.
router.use((_req, res) => res.status(404).json({ error: "Not found" }));

export default router;
