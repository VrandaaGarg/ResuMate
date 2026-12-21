import process from "node:process";
import { createRemoteJWKSet, errors, jwtVerify } from "jose";

const FIREBASE_KEYS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
  { timeoutDuration: 5_000 }
);
const CLOCK_TOLERANCE_S = 30;
const MAX_UID_LENGTH = 128;

// Google's key service failed (network, timeout, bad response); the token itself wasn't judged.
const isKeyServiceError = (error) =>
  !(error instanceof errors.JOSEError) ||
  error instanceof errors.JWKSTimeout ||
  error instanceof errors.JWKSInvalid ||
  error.code === "ERR_JOSE_GENERIC";

async function verifyFirebaseToken(token, projectId) {
  const { payload } = await jwtVerify(token, FIREBASE_KEYS, {
    algorithms: ["RS256"],
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
    requiredClaims: ["exp", "iat", "auth_time", "sub"],
    clockTolerance: CLOCK_TOLERANCE_S,
    // Also rejects an `iat` in the future. Firebase ID tokens last one hour.
    maxTokenAge: "1h",
  });

  const now = Math.floor(Date.now() / 1000);
  const { sub, auth_time: authTime } = payload;
  if (typeof sub !== "string" || !sub || sub.length > MAX_UID_LENGTH) {
    throw new errors.JWTClaimValidationFailed("Invalid subject", payload, "sub");
  }
  if (!Number.isFinite(authTime) || authTime > now + CLOCK_TOLERANCE_S) {
    throw new errors.JWTClaimValidationFailed("Invalid auth_time", payload, "auth_time");
  }
  return sub;
}

// Accepts only requests from signed-in users, verified with Firebase ID tokens.
export async function requireUser(req, res, next) {
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID;
  if (!projectId) return res.status(503).json({ error: "Sign-in is not configured" });

  const token = /^Bearer (\S+)$/.exec(req.get("authorization") ?? "")?.[1];
  if (!token) return res.status(401).json({ error: "Please sign in to continue" });

  let userId;
  try {
    userId = await verifyFirebaseToken(token, projectId);
  } catch (error) {
    if (isKeyServiceError(error)) {
      console.error("Firebase key lookup failed:", error?.name);
      return res.status(503).json({ error: "Sign-in check is unavailable. Please try again in a minute." });
    }
    return res.status(401).json({ error: "Your session has expired. Please sign in again." });
  }
  req.userId = userId;
  return next();
}
