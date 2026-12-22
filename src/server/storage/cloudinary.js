import { randomUUID } from "node:crypto";
import process from "node:process";
import { v2 as cloudinary } from "cloudinary";
import { ServiceError } from "../lib/errors.js";

export const MAX_RESUME_BYTES = 10 * 1024 * 1024;
export const RESUME_EXTENSIONS = ["pdf", "doc", "docx", "txt"];
const AVATAR_FORMATS = "jpg,jpeg,png,webp";
const PHOTO_SLOTS = new Set([
  "resume", "classic", "sidebar", "standard", "azure", "executive", "editorial", "evergreen", "prestige", "essential",
  "amber", "slate", "linen", "tide", "prism", "facet", "folio",
  "mocha", "dusk", "gild", "press", "axis", "mist", "parchment",
  "ember", "vector", "carbon", "saffron", "harbor", "crest",
]);
const IMAGE_NAME = /^item-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const COPY_TIMEOUT_MS = 25_000;
const COPIES_AT_ONCE = 5;
const PHOTO_NAME = /^([a-z]+)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const LINK_TTL_S = 5 * 60;
const API_TIMEOUT_MS = 10_000;
// Upload tickets are valid for one hour, so older pending uploads were abandoned.
const PENDING_MAX_AGE_MS = 3 * 60 * 60 * 1000;
const UID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
// Accepted résumés use a UUID; files copied from Appwrite use "appwrite-<id>".
const RESUME_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}\.(pdf|doc|docx|txt)$/;
const PENDING_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|doc|docx|txt)$/;
const SWEEP_PAGES = 10;
// Media Library folders (display only; file IDs and links don't depend on them).
const LIBRARY_FOLDER = "Resumate";
const notFound = () => new ServiceError("File not found", 404);

let configured = false;
function client() {
  if (!configured) {
    const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
      throw new ServiceError("File storage is not configured", 503);
    }
    cloudinary.config({
      cloud_name: CLOUDINARY_CLOUD_NAME,
      api_key: CLOUDINARY_API_KEY,
      api_secret: CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
  return cloudinary;
}

function userFolder(kind, uid) {
  if (typeof uid !== "string" || !UID_PATTERN.test(uid)) throw new ServiceError("This account can't store files", 400);
  return `resumate/${kind}/${uid}`;
}

function requireInFolder(folder, id, namePattern) {
  const prefix = `${folder}/`;
  if (typeof id !== "string" || !id.startsWith(prefix) || !namePattern.test(id.slice(prefix.length))) throw notFound();
  return id;
}

// Ownership is the storage path: a file belongs to the user whose UID folder holds it.
// Only confirmed uploads live in "resumes/", so unchecked uploads can't be opened or analysed.
export const requireOwnedResume = (uid, fileId) => requireInFolder(userFolder("resumes", uid), fileId, RESUME_NAME);

export const resumeExtension = (fileId) => fileId.slice(fileId.lastIndexOf(".") + 1);

// Only server-chosen values are signed; the browser can't change the path, type or options.
function uploadTicket(resourceType, params) {
  const cld = client();
  const { cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret } = cld.config();
  const fields = { ...params, timestamp: Math.floor(Date.now() / 1000) };
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
    fields: { ...fields, api_key: apiKey, signature: cld.utils.api_sign_request(fields, apiSecret) },
  };
}

// Résumés upload to a pending folder. A ticket can't overwrite anything, and confirmResumeUpload
// is the only way into "resumes/".
export function createResumeUpload(uid, fileName) {
  const extension = typeof fileName === "string" ? fileName.split(".").pop().toLowerCase() : "";
  if (!RESUME_EXTENSIONS.includes(extension)) {
    throw new ServiceError("Unsupported resume file type. Upload a PDF, DOC, DOCX or TXT file.", 415);
  }
  const uploadId = `${userFolder("uploads", uid)}/${randomUUID()}.${extension}`;
  return {
    uploadId,
    ...uploadTicket("raw", {
      public_id: uploadId,
      type: "private",
      overwrite: false,
      asset_folder: `${LIBRARY_FOLDER}/resumes/${uid}`,
    }),
  };
}

// A replacement gets its own URL until the Firestore write succeeds. Older
// resumes can still point at the original shared "avatar" resource.
export function createAvatarUpload(uid, slot = "avatar") {
  if (slot !== "avatar" && !PHOTO_SLOTS.has(slot)) throw new ServiceError("Invalid photo destination", 400);
  const folder = userFolder(slot === "avatar" ? "avatars" : "resume-photos", uid);
  return uploadTicket("image", {
    public_id: `${folder}/${slot}-${randomUUID()}`,
    asset_folder: `${LIBRARY_FOLDER}/photos/${uid}`,
    overwrite: false,
    allowed_formats: AVATAR_FORMATS,
    transformation: "c_limit,w_800,h_800",
  });
}

// Public like the portfolio itself. Drafts use a random name nobody else is given.
const portfolioImage = (uid) => ({
  public_id: `${userFolder("portfolio-images", uid)}/item-${randomUUID()}`,
  asset_folder: `${LIBRARY_FOLDER}/portfolio/${uid}`,
  overwrite: false,
  allowed_formats: AVATAR_FORMATS,
});

export const createPortfolioImageUpload = (uid) => uploadTicket("image", { ...portfolioImage(uid), transformation: "c_limit,w_1600,h_1600" });

// Cloudinary downloads each image, so this server never opens an address the user supplies.
// Returns one entry per address: its new link, or "" when it couldn't be copied.
export async function copyPortfolioImages(uid, urls, cancelled) {
  const cld = client();
  const copies = urls.map(() => "");
  const queue = urls.map((url, index) => ({ url, index }));
  const worker = async () => {
    for (let next = queue.shift(); next && !cancelled?.aborted; next = queue.shift()) {
      try {
        const { secure_url: copy } = await cld.uploader.upload(next.url, {
          ...portfolioImage(uid),
          // The SDK reads a plain string as the name of a saved transformation.
          transformation: { crop: "limit", width: 1600, height: 1600 },
          resource_type: "image",
          timeout: COPY_TIMEOUT_MS,
        });
        copies[next.index] = copy;
      } catch (error) {
        console.error("Image copy failed:", httpCode(error) ?? error?.name ?? "unknown");
      }
    }
  };
  await Promise.all(Array.from({ length: COPIES_AT_ONCE }, worker));
  // Nobody is left to receive these links, so the copies would never be used or deleted.
  if (cancelled?.aborted) await Promise.allSettled(copies.filter(Boolean).map((url) => deleteReplacedPhoto(uid, url)));
  return copies;
}

const httpCode = (error) => error?.error?.http_code ?? error?.http_code;
const providerError = (error, message) =>
  [420, 429].includes(httpCode(error))
    ? new ServiceError("File storage is busy. Please try again in a few minutes.", 503, { expose: true })
    : new ServiceError(message, 502);

const RAW_PRIVATE = { resource_type: "raw", type: "private", timeout: API_TIMEOUT_MS };

async function destroyResume(fileId) {
  const cld = client();
  try {
    await cld.uploader.destroy(fileId, { ...RAW_PRIVATE, invalidate: true });
  } catch (error) {
    throw providerError(error, "Could not delete the file. Please try again.");
  }
}

// Reads a file's details through the Upload API (explicit), so it doesn't use the Admin API budget.
async function describeResume(publicId) {
  try {
    return await client().uploader.explicit(publicId, RAW_PRIVATE);
  } catch (error) {
    if (httpCode(error) === 404) return null;
    throw providerError(error, "Could not save the upload. Please try again.");
  }
}

const confirmed = (fileId, resource) => ({ fileId, fileSize: resource.bytes, uploadedAt: resource.created_at });

// Checks the pending upload, then moves it into the user's résumé folder. Only checked files
// ever reach "resumes/". Retrying after a lost response returns the already-confirmed file.
export async function confirmResumeUpload(uid, uploadId) {
  requireInFolder(userFolder("uploads", uid), uploadId, PENDING_NAME);
  const fileId = `${userFolder("resumes", uid)}/${uploadId.slice(uploadId.lastIndexOf("/") + 1)}`;

  const pending = await describeResume(uploadId);
  if (!pending) {
    const done = await describeResume(fileId);
    if (done) return confirmed(fileId, done);
    throw notFound();
  }
  if (!(pending.bytes > 0) || pending.bytes > MAX_RESUME_BYTES) {
    // If this delete fails, the hourly sweep removes the pending file.
    await destroyResume(uploadId).catch(() => {});
    throw new ServiceError("Resume file must be smaller than 10 MB", 413);
  }

  try {
    return confirmed(fileId, await client().uploader.rename(uploadId, fileId, { ...RAW_PRIVATE, overwrite: false }));
  } catch (error) {
    if (httpCode(error) !== 404) throw providerError(error, "Could not save the upload. Please try again.");
    const done = await describeResume(fileId);
    if (done) return confirmed(fileId, done);
    throw notFound();
  }
}

// Deletes uploads that were never confirmed, of any type (the browser picks the type in the upload URL).
// Runs hourly; uses a few Admin API calls per run.
export async function sweepPendingUploads({ now = Date.now() } = {}) {
  const cld = client();
  let deleted = 0;
  for (const resourceType of ["raw", "image", "video"]) {
    for (const type of ["private", "upload"]) {
      let cursor;
      for (let page = 0; page < SWEEP_PAGES; page++) {
        const { resources = [], next_cursor: next } = await cld.api.resources({
          type,
          resource_type: resourceType,
          prefix: "resumate/uploads/",
          max_results: 500,
          timeout: API_TIMEOUT_MS,
          ...(cursor ? { next_cursor: cursor } : {}),
        });
        const stale = resources
          .filter((item) => now - Date.parse(item.created_at) > PENDING_MAX_AGE_MS)
          .map((item) => item.public_id);
        for (let index = 0; index < stale.length; index += 100) {
          await cld.api.delete_resources(stale.slice(index, index + 100), {
            type,
            resource_type: resourceType,
            timeout: API_TIMEOUT_MS,
          });
        }
        deleted += stale.length;
        cursor = next;
        if (!cursor) break;
      }
    }
  }
  return deleted;
}

export async function deleteResume(uid, fileId) {
  await destroyResume(requireOwnedResume(uid, fileId));
}

// Short-lived signed link served by Cloudinary's API; never cached on the CDN.
export function resumeLink(uid, fileId, { download = false, ttlSeconds = LINK_TTL_S } = {}) {
  requireOwnedResume(uid, fileId);
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  const url = client().utils.private_download_url(fileId, "", {
    resource_type: "raw",
    type: "private",
    expires_at: expiresAt,
    attachment: download,
  });
  return { url, expiresAt: new Date(expiresAt * 1000).toISOString() };
}

export function ownedPhotoId(uid, url) {
  const prefix = `/${client().config().cloud_name}/image/upload/`;
  let publicId = null;
  try {
    const parsed = new URL(url);
    if (parsed.origin === "https://res.cloudinary.com" && !parsed.search && !parsed.hash && parsed.pathname.startsWith(prefix)) {
      publicId = parsed.pathname.slice(prefix.length).replace(/^v\d+\//, "").replace(/\.(jpe?g|png|webp)$/, "");
    }
  } catch {
    throw notFound();
  }
  if (!publicId) throw notFound();
  const name = publicId.split("/").at(-1);
  const slot = PHOTO_NAME.exec(name)?.[1];
  if (publicId === `${userFolder("avatars", uid)}/${name}` &&
      (name === "avatar" || slot === "avatar" || /^appwrite-[A-Za-z0-9_-]{1,36}$/.test(name))) return publicId;
  if (publicId === `${userFolder("resume-photos", uid)}/${name}` && PHOTO_SLOTS.has(slot)) return publicId;
  if (publicId === `${userFolder("portfolio-images", uid)}/${name}` && IMAGE_NAME.test(name)) return publicId;
  throw notFound();
}

export async function deleteReplacedPhoto(uid, url) {
  const publicId = ownedPhotoId(uid, url);
  try {
    await client().uploader.destroy(publicId, { resource_type: "image", type: "upload", invalidate: true, timeout: API_TIMEOUT_MS });
  } catch (error) {
    throw providerError(error, "Could not delete the old photo.");
  }
}
