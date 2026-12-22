import { Buffer } from "node:buffer";
import { Worker } from "node:worker_threads";
import yauzl from "yauzl";
import { MAX_RESUME_BYTES, resumeExtension, resumeLink } from "../storage/cloudinary.js";
import { ServiceError } from "./errors.js";
import { runWordJob } from "./limits.js";

const MAX_TEXT_CHARS = 60_000;
const MAX_DOCX_ENTRIES = 1000;
const MAX_DOCX_UNZIPPED_BYTES = 50 * 1024 * 1024;
const MAX_REDIRECTS = 2;
const UNREADABLE_WORD = "Could not read this Word document. Please upload a PDF instead.";
const TOO_MUCH_TEXT = "This resume has too much text to analyse. Please upload a shorter version or a PDF.";
const WORD_TIMEOUT_MS = 15_000;
const DOCX_CHECK_TIMEOUT_MS = 5_000;
const WORD_WORKER_LIMITS = { maxOldGenerationSizeMb: 256, maxYoungGenerationSizeMb: 32, stackSizeMb: 4 };

const startsWith = (buffer, bytes) =>
  buffer.length >= bytes.length && bytes.every((byte, index) => buffer[index] === byte);

const isCloudinaryUrl = (url) =>
  url.protocol === "https:" && (url.hostname === "cloudinary.com" || url.hostname.endsWith(".cloudinary.com"));

// The URL is built by the server; redirects are followed only to Cloudinary hosts.
async function fetchFromCloudinary(url, signal) {
  let current = new URL(url);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isCloudinaryUrl(current)) break;
    const response = await fetch(current, { redirect: "manual", signal });
    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location) return response;
    await response.body?.cancel();
    current = new URL(location, current);
  }
  throw new ServiceError("Could not download the resume file", 502);
}

async function download(url, deadline) {
  const tooLarge = new ServiceError("Resume file must be smaller than 10 MB", 413);
  const chunks = [];
  try {
    const signal = AbortSignal.any([deadline.signal, AbortSignal.timeout(20_000)]);
    const response = await fetchFromCloudinary(url, signal);
    if (response.status === 404) throw new ServiceError("File not found", 404);
    if (!response.ok) throw new ServiceError("Could not read the resume file", 422);
    if (Number(response.headers.get("content-length")) > MAX_RESUME_BYTES) throw tooLarge;

    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.byteLength;
      if (size > MAX_RESUME_BYTES) throw tooLarge;
      chunks.push(chunk);
    }
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    if (error?.name === "TimeoutError") throw new ServiceError("Downloading the resume timed out", 504);
    throw new ServiceError("Could not download the resume file", 502);
  }
  return Buffer.concat(chunks);
}

// Unzips a DOCX once, counting the real decompressed bytes, so a small zip can't expand into
// huge data inside the Word worker. Malformed archives can stall yauzl, so the check has a time limit.
function assertSafeDocx(buffer) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let archive = null;
    const done = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) {
        archive?.close();
        reject(new ServiceError(UNREADABLE_WORD, 422));
      } else resolve();
    };
    const timer = setTimeout(() => done(new Error("timed out")), DOCX_CHECK_TIMEOUT_MS);
    yauzl.fromBuffer(buffer, { lazyEntries: true }, (error, zip) => {
      if (error) return done(error);
      archive = zip;
      if (zip.entryCount > MAX_DOCX_ENTRIES) return done(new Error("too many entries"));

      let unzippedBytes = 0;
      zip.on("entry", (entry) => {
        if (/\/$/.test(entry.fileName)) return zip.readEntry();
        zip.openReadStream(entry, (streamError, stream) => {
          if (streamError) return done(streamError);
          stream.on("data", (chunk) => {
            unzippedBytes += chunk.length;
            if (unzippedBytes > MAX_DOCX_UNZIPPED_BYTES) {
              stream.destroy();
              done(new Error("too large"));
            }
          });
          stream.on("error", done);
          stream.on("end", () => zip.readEntry());
        });
      });
      zip.on("end", () => done());
      zip.on("error", done);
      zip.readEntry();
    });
  });
}

// Word parsing runs in a worker with a memory cap and is terminated when it runs too long,
// so a hostile document can't block or crash the server.
async function extractWordText(buffer, isDocx, deadline) {
  if (isDocx) await assertSafeDocx(buffer);

  return runWordJob(() => new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./wordWorker.js", import.meta.url), {
      workerData: { file: buffer, maxChars: MAX_TEXT_CHARS * 4 },
      resourceLimits: WORD_WORKER_LIMITS,
    });
    let settled = false;
    const finish = (error, text) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.terminate();
      if (error) reject(error);
      else resolve(text);
    };
    const timer = setTimeout(() => {
      try {
        deadline.check();
        finish(new ServiceError(UNREADABLE_WORD, 422));
      } catch (error) {
        finish(error);
      }
    }, Math.max(0, Math.min(WORD_TIMEOUT_MS, deadline.remaining())));

    worker.once("message", (result) => {
      if (typeof result?.text === "string") finish(null, result.text);
      else finish(new ServiceError(result?.tooLong ? TOO_MUCH_TEXT : UNREADABLE_WORD, result?.tooLong ? 413 : 422));
    });
    // Covers crashes and ERR_WORKER_OUT_OF_MEMORY.
    worker.once("error", () => finish(new ServiceError(UNREADABLE_WORD, 422)));
    worker.once("exit", () => finish(new ServiceError(UNREADABLE_WORD, 422)));
  }));
}

function decodeText(buffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    throw new ServiceError("Unsupported resume file type", 415);
  }
}

// Returns chat content parts: PDFs go to the model natively, other formats as text.
// resumeLink re-checks that the file belongs to this user before anything is downloaded.
export async function loadResumeContent(uid, fileId, deadline) {
  const { url } = resumeLink(uid, fileId, { ttlSeconds: 120 });
  const buffer = await download(url, deadline);

  if (startsWith(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return {
      kind: "pdf",
      parts: [
        {
          type: "file",
          file: {
            filename: "resume.pdf",
            file_data: `data:application/pdf;base64,${buffer.toString("base64")}`,
          },
        },
      ],
    };
  }

  let text;
  const isDocx = startsWith(buffer, [0x50, 0x4b, 0x03, 0x04]);
  if (isDocx || startsWith(buffer, [0xd0, 0xcf, 0x11, 0xe0])) {
    text = await extractWordText(buffer, isDocx, deadline);
  } else if (resumeExtension(fileId) === "txt") {
    text = decodeText(buffer);
  } else {
    throw new ServiceError("Unsupported resume file type. Upload a PDF, DOC, DOCX or TXT file.", 415);
  }

  deadline.check();
  text = text.replaceAll("\0", "").trim();
  if (!text) throw new ServiceError("No readable text was found in this resume", 422);
  if (text.length > MAX_TEXT_CHARS) throw new ServiceError(TOO_MUCH_TEXT, 413);
  return {
    kind: "text",
    parts: [{ type: "text", text: `<resume_document>\n${text}\n</resume_document>` }],
  };
}
