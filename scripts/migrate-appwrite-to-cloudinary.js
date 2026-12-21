// Moves résumés and profile photos from Appwrite to Cloudinary and repoints Firestore.
// Usage: npm run migrate:storage -- [--apply | --verify | --cleanup-appwrite [--confirm]]
// With no flag it's a dry run that changes nothing. See docs/openrouter-migration.md.
import "dotenv/config";
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { v2 as cloudinary } from "cloudinary";
import { applyPlan, buildPlan, copyAppwriteId, inspectCopies, md5 } from "./lib/storageMigration.js";

const OUTPUT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".migration");
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_REDIRECTS = 3;

class MigrationError extends Error {
  constructor(message, { status = 0, transient = false } = {}) {
    super(message);
    this.status = status;
    this.transient = transient;
  }
}

const isTransientStatus = (status) => !status || status === 420 || status === 429 || status >= 500;

function parseMode(args) {
  const known = new Set(["--apply", "--verify", "--cleanup-appwrite", "--confirm"]);
  const unknown = args.filter((arg) => !known.has(arg));
  if (unknown.length) throw new Error(`Unknown option: ${unknown.join(" ")}`);
  const modes = ["--apply", "--verify", "--cleanup-appwrite"].filter((flag) => args.includes(flag));
  if (modes.length > 1) throw new Error("Use only one of --apply, --verify, --cleanup-appwrite");
  if (args.includes("--confirm") && modes[0] !== "--cleanup-appwrite") {
    throw new Error("--confirm only works with --cleanup-appwrite");
  }
  if (modes[0] === "--cleanup-appwrite") return args.includes("--confirm") ? "cleanup" : "cleanup-preview";
  return modes[0]?.slice(2) ?? "dry-run";
}

function readConfig() {
  const names = [
    "VITE_APPWRITE_ENDPOINT",
    "VITE_APPWRITE_PROJECT_ID",
    "VITE_APPWRITE_BUCKET_ID",
    "APPWRITE_API_KEY",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
    "VITE_FIREBASE_PROJECT_ID",
    "GOOGLE_APPLICATION_CREDENTIALS",
  ];
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`Missing in .env: ${missing.join(", ")}`);

  const account = JSON.parse(readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, "utf8"));
  if (account.type !== "service_account" || account.project_id !== process.env.VITE_FIREBASE_PROJECT_ID) {
    throw new Error("GOOGLE_APPLICATION_CREDENTIALS isn't a service account for VITE_FIREBASE_PROJECT_ID");
  }
  return {
    appwrite: {
      endpoint: process.env.VITE_APPWRITE_ENDPOINT.replace(/\/+$/, ""),
      projectId: process.env.VITE_APPWRITE_PROJECT_ID,
      bucketId: process.env.VITE_APPWRITE_BUCKET_ID,
      apiKey: process.env.APPWRITE_API_KEY,
    },
    firebaseProjectId: process.env.VITE_FIREBASE_PROJECT_ID,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  };
}

async function readBody(response) {
  if (Number(response.headers.get("content-length")) > MAX_FILE_BYTES) throw new MigrationError("File is too large");
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > MAX_FILE_BYTES) throw new MigrationError("File is too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export function appwriteClient({ endpoint, projectId, bucketId, apiKey }) {
  const base = `${endpoint}/storage/buckets/${encodeURIComponent(bucketId)}/files`;
  const headers = { "X-Appwrite-Project": projectId, "X-Appwrite-Key": apiKey };

  async function call(url, init = {}) {
    let response;
    try {
      response = await fetch(url, { ...init, headers, redirect: "error", signal: AbortSignal.timeout(60_000) });
    } catch (error) {
      throw new MigrationError(`Appwrite request failed (${error?.name ?? "network error"})`, { transient: true });
    }
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new MigrationError(`Appwrite returned HTTP ${response.status}${body?.message ? `: ${body.message}` : ""}`, {
        status: response.status,
        transient: isTransientStatus(response.status),
      });
    }
    return response;
  }

  const query = (method, values) => `queries[]=${encodeURIComponent(JSON.stringify({ method, values }))}`;

  return {
    async listFiles() {
      const files = [];
      for (let cursor = null; ; ) {
        const params = [query("limit", [100]), ...(cursor ? [query("cursorAfter", [cursor])] : [])].join("&");
        const { files: page, total } = await (await call(`${base}?${params}`)).json();
        files.push(...page);
        if (page.length < 100) {
          if (files.length !== total) throw new MigrationError(`Appwrite listed ${files.length} of ${total} files`);
          return files;
        }
        cursor = page.at(-1).$id;
      }
    },
    async download(id) {
      return readBody(await call(`${base}/${encodeURIComponent(id)}/download`));
    },
    async deleteFile(id) {
      await call(`${base}/${encodeURIComponent(id)}`, { method: "DELETE" });
    },
  };
}

const cloudinaryError = (error, action) => {
  const status = error?.error?.http_code ?? error?.http_code ?? 0;
  const detail = error?.error?.message ?? error?.message ?? "unknown error";
  return new MigrationError(`Cloudinary ${action} failed (${status || "network"}): ${detail}`, {
    status,
    transient: isTransientStatus(status),
  });
};

const isCloudinaryHost = (url) =>
  url.protocol === "https:" && (url.hostname === "cloudinary.com" || url.hostname.endsWith(".cloudinary.com"));

export function cloudinaryClient() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  return {
    async ping() {
      try {
        await cloudinary.api.ping();
      } catch (error) {
        throw cloudinaryError(error, "login");
      }
    },
    // overwrite:false means a re-run gets the existing copy back instead of replacing it.
    upload(bytes, { publicId, assetFolder, resourceType, type }) {
      return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { public_id: publicId, asset_folder: assetFolder, resource_type: resourceType, type, overwrite: false, timeout: 120_000 },
          (error, result) => {
            if (error || !result) return reject(cloudinaryError(error, "upload"));
            resolve({
              publicId: result.public_id,
              url: result.secure_url,
              format: result.format,
              existing: Boolean(result.existing),
            });
          },
        );
        stream.end(bytes);
      });
    },
    // MD5 of the stored original, read back through a signed download link.
    async md5({ publicId, resourceType, type, format }) {
      let url = new URL(
        cloudinary.utils.private_download_url(publicId, resourceType === "raw" ? "" : format ?? "", {
          resource_type: resourceType,
          type,
          expires_at: Math.floor(Date.now() / 1000) + 300,
        }),
      );
      for (let hop = 0; hop <= MAX_REDIRECTS && isCloudinaryHost(url); hop++) {
        let response;
        try {
          response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(60_000) });
        } catch (error) {
          throw new MigrationError(`Cloudinary download failed (${error?.name ?? "network error"})`, { transient: true });
        }
        const location = response.headers.get("location");
        if (response.status >= 300 && response.status < 400 && location) {
          await response.body?.cancel();
          url = new URL(location, url);
          continue;
        }
        if (response.status === 404) return null;
        if (!response.ok) {
          throw new MigrationError(`Cloudinary download returned HTTP ${response.status}`, {
            status: response.status,
            transient: isTransientStatus(response.status),
          });
        }
        return md5(await readBody(response));
      }
      throw new MigrationError("Cloudinary download redirected somewhere unexpected");
    },
    // Every copy made by this script ("appwrite-<id>" names). A few Admin API calls.
    async listCopies() {
      const copies = [];
      const folders = [
        ["resumate/resumes/", "raw", "private"],
        ["resumate/orphans/", "raw", "private"],
        ["resumate/avatars/", "image", "upload"],
      ];
      for (const [prefix, resourceType, type] of folders) {
        for (let cursor; ; ) {
          let page;
          try {
            page = await cloudinary.api.resources({
              type,
              resource_type: resourceType,
              prefix,
              max_results: 500,
              ...(cursor ? { next_cursor: cursor } : {}),
            });
          } catch (error) {
            throw cloudinaryError(error, "listing");
          }
          for (const item of page.resources ?? []) {
            if (copyAppwriteId(item.public_id)) {
              copies.push({ publicId: item.public_id, resourceType, type, format: item.format });
            }
          }
          cursor = page.next_cursor;
          if (!cursor) break;
        }
      }
      return copies;
    },
  };
}

export async function firestoreClient(projectId) {
  const { applicationDefault, deleteApp, initializeApp } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  const app = initializeApp({ credential: applicationDefault(), projectId }, "storage-migration");
  const db = getFirestore(app);

  return {
    // Every document in the database, including parents that only hold subcollections.
    async crawl() {
      const docs = [];
      const visit = async (collections) => {
        for (const collection of collections) {
          const refs = await collection.listDocuments();
          for (let index = 0; index < refs.length; index += 100) {
            for (const snap of await db.getAll(...refs.slice(index, index + 100))) {
              docs.push({ path: snap.ref.path, data: snap.exists ? snap.data() : null });
              await visit(await snap.ref.listCollections());
            }
          }
        }
      };
      await visit(await db.listCollections());
      return docs;
    },
    updateUser(uid, mutate) {
      const userRef = db.doc(`users/${uid}`);
      const resumeRef = db.doc(`users/${uid}/resume/data`);
      return db.runTransaction(async (tx) => {
        const [user, resume] = await tx.getAll(userRef, resumeRef);
        const change = mutate(user.exists ? user.data() : null, resume.exists ? resume.data() : null);
        if (change.user) tx.update(userRef, change.user);
        if (change.resume) tx.update(resumeRef, change.resume);
        return change;
      });
    },
    close: () => deleteApp(app),
  };
}

function writeOutput(name, data) {
  mkdirSync(OUTPUT_DIR, { recursive: true, mode: 0o700 });
  const file = path.join(OUTPUT_DIR, name);
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  chmodSync(file, 0o600);
  return file;
}

const countBy = (items, key) => items.reduce((counts, item) => ({ ...counts, [item[key]]: (counts[item[key]] ?? 0) + 1 }), {});

function planSummary(plan) {
  const resumes = plan.jobs.reduce((sum, job) => sum + job.resumes.length, 0);
  const avatars = plan.jobs.reduce((sum, job) => sum + job.avatars.length, 0);
  return {
    firestoreDocuments: plan.docs,
    users: plan.users,
    appwriteFiles: plan.byId.size,
    alreadyOnCloudinary: plan.migrated.length,
    resumesToCopy: resumes,
    photosToCopy: avatars,
    usersToUpdate: plan.jobs.length,
    unlinkedFilesToPreserve: plan.orphans.length,
    problems: countBy(plan.problems, "kind"),
    otherAppwriteReferences: plan.unhandled.length,
  };
}

function printTable(title, rows) {
  console.log(`\n${title}`);
  for (const [label, value] of Object.entries(rows)) {
    const shown = typeof value === "object" ? JSON.stringify(value) : value;
    console.log(`  ${label.padEnd(26)} ${shown}`);
  }
}

export async function main(args = process.argv.slice(2)) {
  const mode = parseMode(args);
  const config = readConfig();
  const startedAt = new Date().toISOString();
  const stamp = startedAt.replace(/[:.]/g, "-");
  const appwrite = appwriteClient(config.appwrite);
  const cloud = cloudinaryClient();
  const store = await firestoreClient(config.firebaseProjectId);
  const ctx = {
    appwrite,
    cloud,
    store,
    bucketId: config.appwrite.bucketId,
    log: (line) => console.log(line),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    saveBackup: (backup) => writeOutput(`firestore-backup-${stamp}.json`, backup),
  };

  console.log(`Mode: ${mode}`);
  console.log(`Firebase: ${config.firebaseProjectId} | Cloudinary: ${config.cloudName} | Appwrite: ${config.appwrite.projectId}/${config.appwrite.bucketId}`);
  let ok = true;
  const report = { mode, startedAt, target: { firebase: config.firebaseProjectId, cloudinary: config.cloudName, appwrite: `${config.appwrite.projectId}/${config.appwrite.bucketId}` } };

  try {
    await cloud.ping();
    const [files, docs] = await Promise.all([appwrite.listFiles(), store.crawl()]);
    const plan = buildPlan({ files, docs, bucketId: config.appwrite.bucketId });
    report.summary = planSummary(plan);
    report.problems = plan.problems;
    report.otherAppwriteReferences = plan.unhandled;
    printTable("Plan", report.summary);

    if (mode === "dry-run") {
      report.plan = { users: plan.jobs, unlinkedFiles: plan.orphans };
    } else if (mode === "apply") {
      const results = await applyPlan(ctx, plan, await cloud.listCopies());
      report.results = results;
      report.outcome = countBy(results, "status");
      ok = !results.some((item) => item.status === "failed");
      printTable("Result", report.outcome);
    } else {
      const { files: checked, links } = await inspectCopies(ctx, plan, await cloud.listCopies());
      report.files = checked;
      report.links = links;
      report.outcome = { appwriteFiles: countBy(checked, "status"), firestoreLinks: countBy(links, "status") };
      printTable("Check", { appwriteFiles: report.outcome.appwriteFiles, firestoreLinks: report.outcome.firestoreLinks });
      // Anything unresolved fails verification and blocks deletion.
      const blockers = {
        notMigrated: plan.jobs.length + checked.filter((item) => item.status === "no-copy").length,
        broken: [...checked, ...links].filter((item) => ["copy-mismatch", "missing-copy", "link-broken"].includes(item.status)).length,
        problems: plan.problems.length,
        otherAppwriteReferences: plan.unhandled.length,
      };
      const blocked = Object.values(blockers).some(Boolean);
      report.blockers = blockers;

      if (mode === "verify") {
        ok = !blocked;
        console.log(ok ? "\nEvery migrated file matches its Appwrite original." : `\nNot clean: ${JSON.stringify(blockers)}`);
      } else if (blocked) {
        ok = false;
        console.log(`\nCleanup refused until these are 0: ${JSON.stringify(blockers)}. Nothing was deleted.`);
      } else {
        const deletable = checked.filter((item) => item.status === "verified").map((item) => item.appwriteId);
        report.deletable = deletable;
        if (mode === "cleanup-preview") {
          console.log(`\n${deletable.length} Appwrite file(s) can be deleted. Nothing was deleted; add --confirm to delete them.`);
        } else {
          report.deleted = [];
          report.deleteFailed = [];
          for (const id of deletable) {
            try {
              await appwrite.deleteFile(id);
              report.deleted.push(id);
            } catch (error) {
              report.deleteFailed.push({ appwriteId: id, error: error.message });
            }
          }
          ok = !report.deleteFailed.length;
          console.log(`\nDeleted ${report.deleted.length} Appwrite file(s); ${report.deleteFailed.length} failed.`);
        }
      }
    }
  } finally {
    report.finishedAt = new Date().toISOString();
    console.log(`\nReport: ${writeOutput(`${mode}-${stamp}.json`, report)}`);
    await store.close();
  }
  return ok;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (ok) => process.exit(ok ? 0 : 1),
    (error) => {
      console.error(`\nStopped: ${error.message}`);
      process.exit(1);
    },
  );
}
