import { auth } from "../firebase";
import { getSavedPhotoUrls, updateUserProfileImage } from "../db/database";
import { savedPortfolioImages } from "../db/portfolio";
import { ApiError, postJson } from "../utils/api.js";

const MAX_RESUME_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const RESUME_EXTENSIONS = ["pdf", "doc", "docx", "txt"];
const COPY_BATCH = 10;
const DELETE_BATCH = 100;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const extensionOf = (fileName) => fileName.split(".").pop().toLowerCase();

// Sends the file straight to Cloudinary with the server-signed ticket.
async function uploadWithTicket({ uploadUrl, fields }, file) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, String(value));
  form.append("file", file);

  const res = await fetch(uploadUrl, { method: "POST", body: form });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message || "Upload failed. Please try again.");
  return data;
}

/**
 * Uploads a résumé as a private file. Returns the metadata saved in Firestore.
 * @param {File} file
 */
export async function uploadFile(file) {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in to upload files");

  const ticket = await postJson("/files/resume-upload", { fileName: file.name });
  await uploadWithTicket(ticket, file);
  const { fileId, fileSize, uploadedAt } = await postJson("/files/resume-confirm", { uploadId: ticket.uploadId });

  return {
    fileId,
    fileName: file.name,
    fileSize,
    fileType: file.type,
    uploadedAt: uploadedAt || new Date().toISOString(),
    userId: user.uid,
  };
}

/**
 * Returns a link to the user's own résumé that expires after 5 minutes.
 * @param {string} fileId
 * @param {{ download?: boolean }} options
 */
export async function getFileLink(fileId, { download = false } = {}) {
  const { url } = await postJson("/files/resume-link", { fileId, download });
  return url;
}

/**
 * Opens the user's résumé in a new tab. The tab opens right away (so pop-up blockers allow it),
 * then loads a private link that expires after 5 minutes.
 * @param {string} fileId
 */
export async function openFile(fileId) {
  const tab = window.open("", "_blank");
  try {
    const url = await getFileLink(fileId);
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.assign(url);
    }
  } catch (error) {
    tab?.close();
    throw error;
  }
}

/**
 * Downloads the user's résumé through a private link that expires after 5 minutes.
 * @param {string} fileId
 * @param {string} fileName
 */
export async function downloadFile(fileId, fileName) {
  const url = await getFileLink(fileId, { download: true });
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Deletes a résumé from storage. A file that's already gone counts as deleted.
 * @param {string} fileId
 */
export async function deleteFile(fileId) {
  try {
    await postJson("/files/resume-delete", { fileId });
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) throw error;
  }
}

/**
 * Validate file type and size for resume uploads
 * @param {File} file
 */
export function validateResumeFile(file) {
  const errors = [];
  if (!RESUME_EXTENSIONS.includes(extensionOf(file.name))) {
    errors.push("File type not supported. Please upload PDF, DOC, DOCX, or TXT files.");
  }
  if (file.size > MAX_RESUME_BYTES) {
    errors.push("File size too large. Please upload files smaller than 10MB.");
  }
  return { isValid: errors.length === 0, errors };
}

/**
 * Validate file type and size for image uploads
 * @param {File} file
 */
export function validateImageFile(file) {
  const errors = [];
  if (!IMAGE_TYPES.includes(file.type)) {
    errors.push("File type not supported. Please upload JPEG, PNG, or WebP images.");
  }
  if (!file.size) errors.push("Choose a non-empty image.");
  if (file.size > MAX_IMAGE_BYTES) {
    errors.push("File size too large. Please upload images smaller than 5MB.");
  }
  return { isValid: errors.length === 0, errors };
}

function checkAccount(expectedUid) {
  if (!expectedUid || auth.currentUser?.uid !== expectedUid) {
    throw new Error("Your account changed. Sign in again to upload a photo.");
  }
}

async function uploadImage(file, path, body, expectedUid) {
  checkAccount(expectedUid);
  const validation = validateImageFile(file);
  if (!validation.isValid) throw new Error(validation.errors.join(", "));

  const ticket = await postJson(path, body);
  checkAccount(expectedUid);
  const result = await uploadWithTicket(ticket, file);
  checkAccount(expectedUid);
  const imgUrl = result?.secure_url;
  if (result?.public_id !== ticket.fields.public_id || typeof imgUrl !== "string" || !imgUrl.startsWith("https://res.cloudinary.com/")) {
    throw new Error("Upload failed. Please try again.");
  }
  return imgUrl;
}

export async function uploadResumeImage(file, slot, expectedUid) {
  return { imgUrl: await uploadImage(file, "/files/avatar-upload", { slot }, expectedUid) };
}

export const uploadPortfolioImage = (file, expectedUid) => uploadImage(file, "/files/portfolio-image-upload", {}, expectedUid);

// Copies images from a website to our storage. Returns one link per address, or "" where copying failed.
export async function copyPortfolioImages(urls, expectedUid, signal, onProgress) {
  const copies = [];
  for (let start = 0; start < urls.length; start += COPY_BATCH) {
    if (signal?.aborted) break;
    onProgress?.({ completed: copies.length, total: urls.length });
    const batch = urls.slice(start, start + COPY_BATCH);
    try {
      checkAccount(expectedUid);
      const { images } = await postJson("/files/portfolio-images-copy", { urls: batch }, { signal });
      copies.push(...batch.map((_, index) => images?.[index] || ""));
    } catch (error) {
      console.error("Image copy failed:", error.message);
      copies.push(...batch.map(() => ""));
    }
  }
  return copies;
}

export async function deletePortfolioImages(urls, expectedUid) {
  if (!urls.length) return;
  try {
    checkAccount(expectedUid);
    // A portfolio can share a portrait with an account, a résumé, or a résumé template.
    const uploads = urls.filter((url) => url.includes("/resumate/portfolio-images/"));
    for (const url of urls) {
      if (photoId(url)) await cleanupUnusedPhoto(url, expectedUid);
    }
    for (let start = 0; start < uploads.length; start += DELETE_BATCH) {
      checkAccount(expectedUid);
      await postJson("/files/portfolio-images-delete", { urls: uploads.slice(start, start + DELETE_BATCH) });
    }
  } catch (error) {
    console.error("Unused image cleanup failed:", error.message);
  }
}

// For images this page thinks were never saved. A save can succeed even when its reply is lost,
// so ask the database first. If that fails, keep the images.
export async function deleteUnsavedImages(urls, expectedUid) {
  if (!urls.length) return;
  try {
    const inUse = await savedPortfolioImages(expectedUid);
    await deletePortfolioImages(urls.filter((url) => !inUse.includes(url)), expectedUid);
  } catch (error) {
    console.error("Unused image cleanup skipped:", error.message);
  }
}

export async function replaceProfilePhoto(file, expectedUid) {
  const imgUrl = file ? (await uploadResumeImage(file, "avatar", expectedUid)).imgUrl : "";
  try {
    const previous = await updateUserProfileImage(imgUrl, expectedUid);
    void cleanupUnusedPhoto(previous, expectedUid);
    return imgUrl;
  } catch (error) {
    void cleanupUnusedPhoto(imgUrl, expectedUid);
    throw error;
  }
}

// Two legacy URLs can differ in file format/version but point to the same Cloudinary asset.
const photoId = (url) => typeof url === "string" && url.match(/\/resumate\/(?:avatars|resume-photos)\/[\w-]+\/[\w-]+/)?.[0];

export async function cleanupUnusedPhoto(url, expectedUid) {
  const id = photoId(url);
  if (!id) return;
  try {
    const inUse = await getSavedPhotoUrls(expectedUid);
    if (inUse.some((value) => photoId(value) === id)) return;
    checkAccount(expectedUid);
    await postJson("/files/avatar-delete-old", { url });
  } catch (error) {
    console.error("Old photo cleanup failed:", error.message);
  }
}
