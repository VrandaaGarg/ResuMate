import { auth } from "../firebase";
import { ApiError, postJson } from "../utils/api.js";

const MAX_RESUME_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const RESUME_EXTENSIONS = ["pdf", "doc", "docx", "txt"];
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
  if (file.size > MAX_IMAGE_BYTES) {
    errors.push("File size too large. Please upload images smaller than 5MB.");
  }
  return { isValid: errors.length === 0, errors };
}

/**
 * Uploads the user's profile photo, replacing the previous one. Returns its public URL.
 * @param {File} file
 */
export async function uploadProfileImage(file) {
  const validation = validateImageFile(file);
  if (!validation.isValid) throw new Error(validation.errors.join(", "));

  const ticket = await postJson("/files/avatar-upload");
  const { secure_url: imgUrl } = await uploadWithTicket(ticket, file);
  if (typeof imgUrl !== "string" || !imgUrl.startsWith("https://res.cloudinary.com/")) {
    throw new Error("Upload failed. Please try again.");
  }
  return { imgUrl };
}

// Photos copied from the old storage have "appwrite-" names; new uploads always use the same "avatar" slot.
export const isCopiedPhoto = (url) => typeof url === "string" && /\/resumate\/avatars\/[^/]+\/appwrite-/.test(url);

/**
 * Deletes a copied photo once nothing uses it anymore. Best effort: a leftover file only wastes space.
 * @param {string} url
 */
export async function deleteReplacedPhoto(url) {
  try {
    await postJson("/files/avatar-delete-old", { url });
  } catch (error) {
    console.error("Old photo cleanup failed:", error.message);
  }
}
