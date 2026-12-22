import "dotenv/config";
import process from "node:process";
import { createApp } from "./app.js";
import { sweepPendingUploads } from "./storage/cloudinary.js";

const production = process.env.NODE_ENV === "production";

// Refuse to start without the settings sign-in and file storage need, so a misconfigured
// deploy fails its health check instead of serving a broken app.
const missing = ["VITE_FIREBASE_PROJECT_ID", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"].filter(
  (name) => !process.env[name]
);
if (production && missing.length) {
  console.error(`Missing environment variables: ${missing.join(", ")}`);
  process.exit(1);
}
if (!process.env.OPENROUTER_API_KEY) console.warn("OPENROUTER_API_KEY is not set: AI features will return an error.");
if (!process.env.EXA_API_KEY) console.warn("EXA_API_KEY is not set: website import only accepts pasted text.");
const port = Number(process.env.PORT) || 3001;
const host = production ? "0.0.0.0" : "localhost";

const server = createApp().listen(port, host, () => {
  console.log(`ResuMate listening on http://${host}:${port}`);
});

// Removes résumé uploads that were never confirmed.
const sweep = setInterval(() => {
  sweepPendingUploads().catch((error) => console.error("Pending upload cleanup failed:", error?.message ?? error?.name));
}, 60 * 60 * 1000);
sweep.unref();

process.once("SIGTERM", () => {
  server.close(() => process.exit(0));
  setTimeout(() => server.closeAllConnections(), 9000).unref();
});
