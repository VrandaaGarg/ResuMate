import { createHash } from "node:crypto";

const RESUME_EXTENSIONS = ["pdf", "doc", "docx", "txt"];
const MIME_EXTENSIONS = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "text/plain": "txt",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const UID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const APPWRITE_ID = /^[A-Za-z0-9_-]{1,36}$/;
const APPWRITE_URL = /\/storage\/buckets\/([^/?#]+)\/files\/([^/?#]+)/;
const COPY_NAME = /(?:^|\/)appwrite-([A-Za-z0-9_-]{1,36})(?:\.[a-z0-9]+)?$/;
const CLOUDINARY_IMAGE_URL = /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:v\d+\/)?(resumate\/avatars\/.+?)(?:\.[a-z0-9]+)?$/;
const HANDLED_USER_FIELD = /^(imgUrl|uploadedResumes\[\d+\]\.(id|fileUrl))$/;
const LEGACY_FIELD = /^uploadedResumes\[\d+\]\.legacyAppwriteId$/;
// Media Library folders (display only), matching the app's uploads.
const LIBRARY_FOLDER = "Resumate";

export const md5 = (bytes) => createHash("md5").update(bytes).digest("hex");

const isPlainObject = (value) =>
  value !== null && typeof value === "object" && [Object.prototype, null].includes(Object.getPrototypeOf(value));

function walk(value, visit, path = "") {
  if (Array.isArray(value)) value.forEach((item, index) => walk(item, visit, `${path}[${index}]`));
  else if (isPlainObject(value)) {
    for (const [key, item] of Object.entries(value)) walk(item, visit, path ? `${path}.${key}` : key);
  } else visit(value, path);
}

export function appwriteUrl(value) {
  const match = typeof value === "string" ? value.match(APPWRITE_URL) : null;
  if (!match) return null;
  try {
    return { bucket: decodeURIComponent(match[1]), id: decodeURIComponent(match[2]) };
  } catch {
    return null;
  }
}

export const copyAppwriteId = (publicId) => publicId.match(COPY_NAME)?.[1] ?? null;

function docKind(path) {
  const parts = path.split("/");
  if (parts[0] !== "users" || !parts[1]) return null;
  if (parts.length === 2) return { uid: parts[1], kind: "user" };
  if (parts.length === 4 && parts[2] === "resume" && parts[3] === "data") return { uid: parts[1], kind: "resume" };
  return null;
}

const isHandledField = (kind, field) =>
  (kind === "user" && HANDLED_USER_FIELD.test(field)) || (kind === "resume" && field === "imgUrl");

// The Appwrite file an uploadedResumes entry points to. Entries already on Cloudinary return null.
function entryAppwriteId(entry, bucketId, has) {
  if (!isPlainObject(entry)) return null;
  if (typeof entry.id === "string" && entry.id) {
    return !entry.id.startsWith("resumate/") && has(entry.id) ? entry.id : null;
  }
  const url = appwriteUrl(entry.fileUrl);
  return url && url.bucket === bucketId && has(url.id) ? url.id : null;
}

const extensionOf = (name) => (typeof name === "string" ? name.match(/\.([A-Za-z0-9]{1,8})$/)?.[1].toLowerCase() : null) ?? null;

const resumeExtension = (file, fileName) =>
  [MIME_EXTENSIONS[file.mimeType], extensionOf(file.name), extensionOf(fileName)].find((ext) =>
    RESUME_EXTENSIONS.includes(ext),
  ) ?? null;

/**
 * Works out what has to move. Pure: reads the Appwrite file list and every Firestore document.
 * @param {{ files: Array<{ $id: string, name: string, mimeType: string, sizeOriginal: number, signature: string }>, docs: Array<{ path: string, data: Record<string, unknown> | null }>, bucketId: string }} input
 */
export function buildPlan({ files, docs, bucketId }) {
  const byId = new Map(files.map((file) => [file.$id, file]));
  const has = (id) => byId.has(id);
  const referenced = new Set();
  const legacy = new Set();
  const problems = [];
  const unhandled = [];
  const migrated = [];
  const users = new Map();

  for (const { path, data } of docs) {
    const doc = docKind(path);
    if (doc) {
      const entry = users.get(doc.uid) ?? { uid: doc.uid, user: null, resume: null };
      if (data) entry[doc.kind] = data;
      users.set(doc.uid, entry);
    }
    walk(data, (value, field) => {
      if (doc?.kind === "user" && LEGACY_FIELD.test(field)) return;
      const url = appwriteUrl(value);
      const id = typeof value === "string" && has(value) ? value : url?.id;
      if (!id) return;
      if (has(id) && (!url || url.bucket === bucketId)) referenced.add(id);
      if (!doc || !isHandledField(doc.kind, field)) {
        unhandled.push({ path, field, appwriteId: id, inBucket: has(id) && (!url || url.bucket === bucketId) });
      }
    });
  }

  const jobs = [];
  for (const { uid, user, resume } of users.values()) {
    const validUid = UID_PATTERN.test(uid);
    const resumes = new Map();
    const avatars = new Map();
    const list = user?.uploadedResumes;
    if (list != null && !Array.isArray(list)) problems.push({ kind: "uploadedResumes-not-a-list", uid });

    (Array.isArray(list) ? list : []).forEach((entry, index) => {
      const field = `uploadedResumes[${index}]`;
      if (isPlainObject(entry) && typeof entry.legacyAppwriteId === "string" && typeof entry.id === "string") {
        legacy.add(entry.legacyAppwriteId);
        migrated.push({ uid, field, publicId: entry.id, appwriteId: entry.legacyAppwriteId });
      }
      if (isPlainObject(entry) && typeof entry.id === "string" && entry.id.startsWith("resumate/")) return;
      const id = entryAppwriteId(entry, bucketId, has);
      const appwriteId = id ?? (isPlainObject(entry) ? String(entry.id ?? appwriteUrl(entry.fileUrl)?.id ?? "") : "");
      const ext = id ? resumeExtension(byId.get(id), entry.fileName) : null;
      const problem = !id
        ? "missing-in-appwrite"
        : !validUid
          ? "invalid-uid"
          : !APPWRITE_ID.test(id)
            ? "invalid-appwrite-id"
            : !ext
              ? "unsupported-type"
              : null;
      if (problem) return void problems.push({ kind: problem, uid, field, appwriteId });
      resumes.set(id, {
        appwriteId: id,
        publicId: `resumate/resumes/${uid}/appwrite-${id}.${ext}`,
        assetFolder: `${LIBRARY_FOLDER}/resumes/${uid}`,
        resourceType: "raw",
        type: "private",
      });
    });

    // Photos are public like before, one copy per Appwrite file so profile and résumé photos both survive.
    for (const [kind, data] of [["user", user], ["resume", resume]]) {
      const imgUrl = data?.imgUrl;
      const cloudId = typeof imgUrl === "string" ? imgUrl.match(CLOUDINARY_IMAGE_URL)?.[1] : null;
      const copiedFrom = cloudId ? copyAppwriteId(cloudId) : null;
      if (copiedFrom) {
        legacy.add(copiedFrom);
        migrated.push({ uid, field: `${kind}.imgUrl`, publicId: cloudId, appwriteId: copiedFrom });
      }
      const url = appwriteUrl(imgUrl);
      if (!url) continue;
      const file = url.bucket === bucketId ? byId.get(url.id) : null;
      const problem = !file
        ? "missing-in-appwrite"
        : !validUid
          ? "invalid-uid"
          : !APPWRITE_ID.test(url.id)
            ? "invalid-appwrite-id"
            : !MIME_EXTENSIONS[file.mimeType]?.match(/^(jpg|png|webp)$/)
              ? "unsupported-type"
              : null;
      if (problem) {
        problems.push({ kind: problem, uid, field: `${kind}.imgUrl`, appwriteId: url.id });
        continue;
      }
      avatars.set(url.id, {
        appwriteId: url.id,
        publicId: `resumate/avatars/${uid}/appwrite-${url.id}`,
        assetFolder: `${LIBRARY_FOLDER}/photos/${uid}`,
        resourceType: "image",
        type: "upload",
      });
    }

    if (resumes.size || avatars.size) jobs.push({ uid, resumes: [...resumes.values()], avatars: [...avatars.values()] });
  }

  const orphans = [];
  for (const file of files) {
    if (referenced.has(file.$id) || legacy.has(file.$id)) continue;
    if (!APPWRITE_ID.test(file.$id)) {
      problems.push({ kind: "invalid-appwrite-id", appwriteId: file.$id });
      continue;
    }
    const ext = MIME_EXTENSIONS[file.mimeType] ?? extensionOf(file.name) ?? "bin";
    orphans.push({
      appwriteId: file.$id,
      publicId: `resumate/orphans/appwrite-${file.$id}.${ext}`,
      assetFolder: `${LIBRARY_FOLDER}/unlinked`,
      resourceType: "raw",
      type: "private",
    });
  }

  return { byId, jobs, orphans, referenced, migrated, problems, unhandled, users: users.size, docs: docs.length };
}

/**
 * Rewrites one user's documents to point at the Cloudinary copies. Pure, so a Firestore
 * transaction can safely re-run it on fresh data.
 * @param {{ user: Record<string, unknown> | null, resume: Record<string, unknown> | null, resumes: Map<string, string>, avatars: Map<string, string>, bucketId: string }} input
 */
export function migrateDocs({ user, resume, resumes, avatars, bucketId }) {
  const change = { user: null, resume: null, before: {}, counts: { resumes: 0, images: 0 } };

  if (user && Array.isArray(user.uploadedResumes)) {
    const next = user.uploadedResumes.map((entry) => {
      const id = entryAppwriteId(entry, bucketId, (value) => resumes.has(value));
      if (!id) return entry;
      change.counts.resumes++;
      const { fileUrl: _fileUrl, ...rest } = entry;
      return { ...rest, id: resumes.get(id), legacyAppwriteId: id };
    });
    if (change.counts.resumes) {
      change.user = { uploadedResumes: next };
      change.before.uploadedResumes = user.uploadedResumes;
    }
  }

  for (const [kind, data] of [["user", user], ["resume", resume]]) {
    const url = appwriteUrl(data?.imgUrl);
    if (!url || url.bucket !== bucketId || !avatars.has(url.id)) continue;
    change[kind] = { ...change[kind], imgUrl: avatars.get(url.id) };
    change.before[`${kind}.imgUrl`] = data.imgUrl;
    change.counts.images++;
  }
  return change;
}

async function withRetry(ctx, task, attempts = 4) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await task();
    } catch (error) {
      if (attempt >= attempts || !error?.transient) throw error;
      await ctx.sleep(1000 * 2 ** (attempt - 1));
    }
  }
}

const errorMessage = (error) => (error instanceof Error ? error.message : String(error));

// Copies one file and proves the stored copy is byte-identical before anything points at it.
async function copyFile(ctx, file, target) {
  const bytes = await withRetry(ctx, () => ctx.appwrite.download(file.$id));
  const hash = md5(bytes);
  if (bytes.length !== file.sizeOriginal || hash !== file.signature) {
    throw new Error("Downloaded file doesn't match Appwrite's size or checksum");
  }
  const stored = await withRetry(ctx, () => ctx.cloud.upload(bytes, target));
  if (stored.publicId !== target.publicId) throw new Error(`Cloudinary stored the file as ${stored.publicId}`);
  const copyHash = await withRetry(ctx, () => ctx.cloud.md5({ ...target, format: stored.format }));
  if (copyHash !== hash) throw new Error(copyHash ? "Cloudinary copy doesn't match the original" : "Cloudinary copy not found");
  return stored;
}

/**
 * Copies every planned file, then switches each user's Firestore entries in one transaction.
 * Safe to re-run: copies use fixed IDs and never overwrite, and migrated entries are skipped.
 */
export async function applyPlan(ctx, plan, existingCopies) {
  const results = [];
  const backup = [];
  const total = plan.jobs.reduce((sum, job) => sum + job.resumes.length + job.avatars.length, 0) + plan.orphans.length;
  let step = 0;
  const copy = async (kind, uid, target) => {
    step++;
    try {
      const stored = await copyFile(ctx, plan.byId.get(target.appwriteId), target);
      results.push({ kind, uid, appwriteId: target.appwriteId, publicId: target.publicId, status: stored.existing ? "already-copied" : "copied" });
      ctx.log(`[${step}/${total}] ${kind} ${target.appwriteId} → ${target.publicId}`);
      return stored;
    } catch (error) {
      results.push({ kind, uid, appwriteId: target.appwriteId, publicId: target.publicId, status: "failed", error: errorMessage(error) });
      ctx.log(`[${step}/${total}] FAILED ${kind} ${target.appwriteId}: ${errorMessage(error)}`);
      return null;
    }
  };

  for (const job of plan.jobs) {
    const resumes = new Map();
    const avatars = new Map();
    for (const target of job.resumes) {
      const stored = await copy("resume", job.uid, target);
      if (stored) resumes.set(target.appwriteId, stored.publicId);
    }
    for (const target of job.avatars) {
      const stored = await copy("avatar", job.uid, target);
      if (stored) avatars.set(target.appwriteId, stored.url);
    }
    if (!resumes.size && !avatars.size) continue;
    try {
      const change = await ctx.store.updateUser(job.uid, (user, resume) =>
        migrateDocs({ user, resume, resumes, avatars, bucketId: ctx.bucketId }),
      );
      if (Object.keys(change.before).length) {
        backup.push({ uid: job.uid, before: change.before });
        ctx.saveBackup(backup);
      }
      results.push({ kind: "firestore", uid: job.uid, status: "updated", ...change.counts });
    } catch (error) {
      results.push({ kind: "firestore", uid: job.uid, status: "failed", error: errorMessage(error) });
      ctx.log(`FAILED Firestore update for ${job.uid}: ${errorMessage(error)}`);
    }
  }

  const copied = new Set(existingCopies.map((item) => copyAppwriteId(item.publicId)));
  for (const target of plan.orphans) {
    if (copied.has(target.appwriteId)) {
      step++;
      results.push({ kind: "orphan", appwriteId: target.appwriteId, status: "already-preserved" });
      continue;
    }
    await copy("orphan", null, target);
  }
  return results;
}

/**
 * Checks every Cloudinary copy against the Appwrite checksum and every migrated Firestore link
 * against the copies. Files that are unreferenced and fully verified are safe to delete.
 */
export async function inspectCopies(ctx, plan, copies) {
  const byAppwriteId = new Map();
  const byPublicId = new Map(copies.map((item) => [item.publicId, item]));
  for (const item of copies) {
    const id = copyAppwriteId(item.publicId);
    if (id) byAppwriteId.set(id, [...(byAppwriteId.get(id) ?? []), item]);
  }
  const hashes = new Map();
  const hashOf = async (item) => {
    if (!hashes.has(item.publicId)) hashes.set(item.publicId, await withRetry(ctx, () => ctx.cloud.md5(item)));
    return hashes.get(item.publicId);
  };

  const links = [];
  const brokenLinks = new Set();
  for (const link of plan.migrated) {
    const item = byPublicId.get(link.publicId);
    const file = plan.byId.get(link.appwriteId);
    let status = "ok";
    if (!item) status = "missing-copy";
    else if (file && (await hashOf(item)) !== file.signature) status = "copy-mismatch";
    if (status !== "ok") brokenLinks.add(link.appwriteId);
    links.push({ ...link, status });
  }

  const files = [];
  for (const file of plan.byId.values()) {
    const list = byAppwriteId.get(file.$id) ?? [];
    let status;
    if (plan.referenced.has(file.$id)) status = "still-referenced";
    else if (brokenLinks.has(file.$id)) status = "link-broken";
    else if (!list.length) status = "no-copy";
    else {
      status = "verified";
      for (const item of list) {
        if ((await hashOf(item)) !== file.signature) status = "copy-mismatch";
      }
    }
    files.push({ appwriteId: file.$id, status, copies: list.map((item) => item.publicId) });
  }
  return { files, links };
}
