import process from "node:process";
import { fileURLToPath } from "node:url";
import express from "express";
import compression from "compression";
import { rateLimit } from "./middleware/rateLimit.js";
import apiRouter from "./routes/index.js";

const dist = fileURLToPath(new URL("../../dist/", import.meta.url));

const securityHeaders = (_req, res, next) => {
  res.set({
    "Content-Security-Policy": "frame-ancestors 'none'",
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Strict-Transport-Security": "max-age=31536000",
  });
  next();
};

const noStore = (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
};

export function createApp({ serveFrontend = process.env.NODE_ENV === "production" } = {}) {
  const app = express();
  app.disable("x-powered-by");
  // Number of proxies in front of the app: 1 for Coolify (Traefik), 2 when Cloudflare proxies too.
  app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS ?? 1));
  app.use(securityHeaders);
  app.use(compression());

  app.get("/health", noStore, (_req, res) => res.json({ ok: true }));

  // The IP limit is a loose flood guard; per-user quotas live in the AI and file routers.
  app.use("/api", noStore, rateLimit({ windowMs: 15 * 60 * 1000, max: 120 }), apiRouter);
  app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));
  app.use("/api", (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status === 413 ? 413 : 400;
    res.status(status).json({ error: status === 413 ? "Request is too large" : "Invalid request body" });
  });

  // In development Vite serves the frontend and proxies /api here.
  if (serveFrontend) {
    app.use("/assets", express.static(`${dist}assets`, { immutable: true, maxAge: "1y", fallthrough: false }));
    app.use(express.static(dist, { index: false }));
    app.get("/{*path}", (req, res, next) => {
      if (req.path.includes(".")) return next();
      res.set("Cache-Control", "no-cache").sendFile("index.html", { root: dist });
    });
  }

  return app;
}
