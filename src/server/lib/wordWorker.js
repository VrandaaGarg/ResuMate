import { Buffer } from "node:buffer";
import { parentPort, workerData } from "node:worker_threads";
import WordExtractor from "word-extractor";

const { file, maxChars } = workerData;

try {
  const document = await new WordExtractor().extract(Buffer.from(file.buffer, file.byteOffset, file.byteLength));
  // Resumes often keep contact details in headers or text boxes.
  const text = [document.getHeaders(), document.getBody(), document.getTextboxes(), document.getFootnotes()]
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n\n");
  parentPort.postMessage(text.length > maxChars ? { tooLong: true } : { text });
} catch {
  parentPort.postMessage({ failed: true });
}
