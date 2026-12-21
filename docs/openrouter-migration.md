# OpenRouter migration and Coolify deployment

ResuMate's AI features now run through [OpenRouter](https://openrouter.ai/) using `anthropic/claude-sonnet-5.5`. The OpenAI SDK and the OpenAI Assistants API (shut down on 26 August 2026) are no longer used.

## Configuration

| Variable | Where | Notes |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | Server only | Required. Never prefix with `VITE_`. Replaces `OPENAI_API_KEY`. Set a credit limit on this key in OpenRouter. |
| `OPENROUTER_MODEL` | Server only | Optional override. Defaults to `anthropic/claude-sonnet-5.5`. |
| `VITE_FIREBASE_PROJECT_ID` | Build and server | The API verifies Firebase ID tokens against this project. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Server only | Private résumé storage and avatar uploads. Never prefix with `VITE_`. |
| `TRUST_PROXY_HOPS` | Server only | Proxies in front of the app. `1` for Coolify only, `2` when Cloudflare proxies the domain. |

See `.env.example` for the full list.

## Deployment (Coolify)

ResuMate runs as one Docker container (`Dockerfile`). Vercel is no longer used.

- Build pack **Dockerfile**, base directory `/`, Ports Exposes **3001**, health check `/health` (also built into the image). Don't publish port 3001 on the host; let Coolify's proxy route the domain.
- **Build time:** the six public `VITE_FIREBASE_*` values.
- **Runtime:** `OPENROUTER_API_KEY`, the three `CLOUDINARY_*` values, `TRUST_PROXY_HOPS`, optional `OPENROUTER_MODEL`, plus `VITE_FIREBASE_PROJECT_ID`.
- Local development: `npm run dev` runs Vite and the API server (restarts only when `src/server` changes).

- **Fails fast:** the Docker build stops if any of the six `VITE_FIREBASE_*` build arguments is empty, and the server exits at startup if `VITE_FIREBASE_PROJECT_ID` or a `CLOUDINARY_*` value is missing. A missing `OPENROUTER_API_KEY` only logs a warning; AI features return an error until it's set.

## Structure

Backend code lives in `src/server`. Vite never imports it, so it isn't part of the browser bundle.

| Path | Responsibility |
| --- | --- |
| `src/server/index.js` | Starts the server and shuts it down gracefully. |
| `src/server/app.js` | Express app: security headers, `/health`, `/api`, and in production the built site with SPA fallback. |
| `src/server/routes/index.js` | Mounts `/api`. Sign-in is checked once here, before every file and AI route. |
| `src/server/routes/ai.js` | The six AI routes, with the per-user AI quota. File-based routes take a `fileId` owned by the caller. |
| `src/server/routes/files.js` | Résumé upload tickets, upload confirmation, 5-minute view/download links, delete, avatar upload tickets, and deleting a replaced copied photo (60 requests per user every 15 minutes). |
| `src/server/storage/cloudinary.js` | Cloudinary client: signs only server-chosen upload parameters and checks ownership by path (`resumate/resumes/<uid>/…`). |
| `src/server/middleware/auth.js` | Verifies Firebase ID tokens with Google's public keys: RS256 signature, issuer, audience, required `exp`/`iat`/`auth_time`/`sub`, 30-second clock tolerance, UID up to 128 characters. Returns `503` when Google's key service is unreachable. |
| `src/server/middleware/rateLimit.js` | In-memory limits: 120 requests per IP and 30 AI requests per user every 15 minutes. |
| `src/server/ai/openrouter.js` | OpenRouter `fetch` client: shared deadline, one retry when time allows, strict JSON schemas, output shape check. |
| `src/server/ai/prompts.js`, `schema.js` | System prompts, JSON schemas, and the output validator. |
| `src/server/ai/resumeAI.js` | The six AI features, resume-to-prompt conversion and response normalisation. |
| `src/server/lib/resumeFiles.js` | Downloads the caller's own résumé through a 2-minute signed Cloudinary link (redirects only to Cloudinary hosts) and handles PDF/DOC/DOCX/TXT. |
| `src/server/lib/wordWorker.js` | Reads DOC/DOCX text in a worker thread capped at 256 MB and stopped after 15 seconds, so a bad file can't stall the server. |
| `src/server/lib/html.js` | Single-pass HTML-to-text conversion and the "has real content" check. |
| `src/server/lib/limits.js` | 85-second request deadline and concurrency caps (12 AI jobs, 4 file jobs). |
| `src/server/lib/http.js`, `errors.js` | Request validation and safe error responses. |
| `src/utils/api.js` | Frontend API client. Sends the user's Firebase ID token with every request and returns errors with their HTTP status. |
| `src/utils/ai.js` | AI calls. File features send the résumé's `fileId`. |
| `src/services/fileStorage.js` | Browser side of Cloudinary: upload ticket → direct upload → confirm, 5-minute view/download links, delete, profile photo. |
| `src/utils/resumeImport.js` | Maps parsed resumes to the builder format and keeps only http(s) links. |
| `src/utils/sanitize.js` | The one HTML policy for AI-written text: basic formatting tags, no attributes. |

## Behaviour

- **Structured output:** JSON features use strict JSON schemas, so responses always match the shape the UI reads. Scores are clamped to 0–100 on the server.
- **Files:** PDFs are sent to Claude natively, so it sees both text and layout. DOC and DOCX are converted to text with `word-extractor`, including headers and text boxes. TXT is decoded as UTF-8.
- **Reasoning effort:** `low` for bullet enhancement and resume parsing, `medium` for ATS and job-fit analysis.
- **ATS sections:** the model returns a list of sections. The server merges duplicates, drops empty ones and returns the existing `sectionWiseFeedback` object.
- **Prompts:** each prompt defines a scoring rubric and what each field should contain, forbids invented facts and metrics, and treats resume and job description text as untrusted data.
- **Errors:** user-facing messages for 4xx errors; generic messages for 5xx. Logs never include resume content or model output.
- **Access:** every `/api` route requires a signed-in Firebase user. Requests without a valid token get `401` before the body is read, files are downloaded or the AI is called.
- **Cost and load:** 30 AI requests per user every 15 minutes, at most 12 AI jobs (4 with files) at once, and an 85-second deadline per request (under Cloudflare's 100-second limit).
- **Model output:** JSON is checked against its schema before use; wrong shapes return `502`, and an empty parse result returns `422` instead of a blank resume.
- **Input limits:** text fields up to 5,000 characters, job descriptions up to 20,000, resume JSON up to 100 KB, file URLs up to 2,048. Word and TXT resumes over 60,000 characters are rejected with a 413 rather than silently truncated.
- **Privacy:** builder analyses never send the candidate's name or contact values. ATS receives only which contact fields are filled in.
- **File safety:** downloads refuse redirects. DOCX archives are checked before extraction (at most 1,000 entries and 50 MB unzipped). Enhanced and imported text is sanitized with DOMPurify, and imported links must be http(s).

## Fixes made along the way

- Résumé import read `website`, `duration` and `link`, so website URLs, experience dates and project links were lost. The new parse schema uses the builder's own field names.
- Job fit now includes education.
- Frontend AI helpers now throw on API errors, so the existing error toasts appear instead of empty results.
- Removed browser console logs that printed file URLs and full AI responses.

## File storage (Cloudinary)

- **Upload:** the browser uploads straight to Cloudinary as a **private** raw file at `resumate/uploads/<firebase-uid>/<uuid>.<ext>`. The server signs a fixed set of parameters (`public_id`, `type: private`, `overwrite: false`, `timestamp`); nothing the browser sends is signed, and a ticket can't replace an existing file.
- **Confirm:** `/api/files/resume-confirm` first reads the pending upload with `explicit` (Upload API, so no Admin API budget) and deletes it if it's empty or over 10 MB. Only then is it renamed to `resumate/resumes/<firebase-uid>/<uuid>.<ext>`. Retrying after a lost response returns the already-confirmed file. If saving to Firestore fails, the browser deletes the file.
- **Ownership:** only files in the caller's own `resumes/` folder can be opened, analysed or deleted. Anything else, including the caller's unconfirmed uploads, gets `404 File not found` before any download, storage call or AI call.
- **Cleanup:** once an hour, the server deletes unconfirmed uploads older than 3 hours, of every file type (raw, image, video), following up to 10 result pages.
- **Links:** résumés open through signed `private_download_url` links that expire after 5 minutes and aren't cached on the CDN.
- **Firestore:** each `users/{uid}.uploadedResumes[]` entry stores the Cloudinary file ID as `id` (plus `fileName`, `fileSize`, `fileType`, `uploadedAt`, `userId`). No link is stored; the Dashboard asks the server for one when the user views or downloads a file. Deleting removes the Cloudinary file first, then the entry.
- **Avatars:** one public image per user at `resumate/avatars/<firebase-uid>/avatar`. A new upload replaces the old one. JPG, PNG and WebP only, resized to at most 800×800. Photos copied from Appwrite (`appwrite-<id>`) are deleted through `/api/files/avatar-delete-old` once the user saves a résumé with a new photo; only the caller's own copied photos qualify.
- **Media Library folders (display only):** `Resumate/resumes/<uid>`, `Resumate/photos/<uid>` and `Resumate/unlinked`. Set with `asset_folder` in signed tickets; file IDs and links don't depend on them.
- **Word files:** a DOCX is unzipped once before parsing, counting the real decompressed bytes (50 MB cap, 5-second limit), so zip bombs are rejected even when they lie about their size. At most 2 Word extractions run at once (each worker can use about 300 MB). Give the Coolify container at least 1 GB of memory.
- **Account switches:** AI-created résumés are only saved if the same account is still signed in, and uploads are only saved to the account that uploaded them.
- **API key:** needs the **Master Admin** role (Settings → API Keys). A Viewer key can read but every upload fails with `403 missing permissions (actions=["create"])`.
- **Free plan:** files are capped at 10 MB. Private PDF links work without "Allow delivery of PDF and ZIP files" (checked live).

## Moving old files from Appwrite (`npm run migrate:storage`)

Runs on a developer machine only. It reads `VITE_APPWRITE_*`, `APPWRITE_API_KEY` (`files.read` + `files.write` only), the `CLOUDINARY_*` values and `GOOGLE_APPLICATION_CREDENTIALS` (a Firebase service account JSON kept outside the repo) from `.env`. `firebase-admin` is a dev dependency, so it isn't in the Docker image.

| Command | What it does |
|---|---|
| `npm run migrate:storage` | Dry run. Lists Appwrite, reads every Firestore document, prints the plan. Changes nothing. |
| `npm run migrate:storage -- --apply` | Copies files, then switches each user's Firestore links in one transaction. |
| `npm run migrate:storage -- --verify` | Re-downloads every Cloudinary copy and compares its MD5 with Appwrite's checksum; checks every migrated Firestore link. |
| `npm run migrate:storage -- --cleanup-appwrite` | Lists the Appwrite files that are safe to delete. Deletes nothing. |
| `npm run migrate:storage -- --cleanup-appwrite --confirm` | Deletes those files from Appwrite. |

- **Where files go:**
  - Résumés: private `resumate/resumes/<uid>/appwrite-<appwriteId>.<ext>`. The Firestore entry keeps its fields, drops `fileUrl` and gains `legacyAppwriteId`.
  - Profile photos: public `resumate/avatars/<uid>/appwrite-<appwriteId>`. `users/{uid}.imgUrl` and `users/{uid}/resume/data.imgUrl` are updated.
  - Files no account links to: private `resumate/orphans/appwrite-<appwriteId>.<ext>`.
- **Safety:**
  - Every download is checked against Appwrite's size and MD5, and every stored copy is read back and compared before Firestore changes.
  - Copies never overwrite, so re-running is safe. Failed files leave that user's Firestore untouched and are retried on the next run.
  - Cleanup deletes an Appwrite file only when no Firestore field links to it, every Cloudinary copy matches its MD5, and every Firestore link to its copy works.
- **Output:** reports and a backup of every Firestore value changed go to `.migration/` (gitignored, owner-only).
- **Fails closed:** `--verify` fails, and cleanup refuses to delete anything, while any file is not migrated, any copy or link is broken, or any problem or unknown Appwrite link is reported.
- **Status (21 Dec 2026):** applied and verified: 134 files (42 résumés for 27 users, 4 photos, 88 unlinked), 49 Firestore links. Appwrite cleanup not run yet.
- **Order at cutover:** deploy → `--apply` → `--verify` → check the app → `--cleanup-appwrite` → `--cleanup-appwrite --confirm` → delete the Appwrite API key.
