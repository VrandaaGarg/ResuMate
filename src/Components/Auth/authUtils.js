// Shared auth helpers: post-auth destinations, friendly Firebase errors, password rules.

// Only these values of location.state.next are honoured, so no caller can redirect elsewhere.
const DESTINATIONS = {
  "/resume": { to: "/resume" },
  "/resume-form": { to: "/resume-form" },
  // Dashboard opens its upload dialog from router state, not the query string.
  "/dashboard?upload=1": { to: "/dashboard", state: { openUpload: true } },
  "/dashboard": { to: "/dashboard" },
  // Portfolio opens its website import the same way.
  "/portfolio?import=1": { to: "/portfolio", state: { openImport: true } },
};

export const readNext = (state) =>
  typeof state?.next === "string" && Object.hasOwn(DESTINATIONS, state.next) ? state.next : null;

export const goToNext = (navigate, next) => {
  const { to, state } = DESTINATIONS[next] ?? DESTINATIONS["/dashboard"];
  navigate(to, { replace: true, state });
};

// Router state for links between auth pages, carrying only what is safe.
export const carryState = (next, extra) => {
  const state = { ...(next ? { next } : {}), ...extra };
  return Object.keys(state).length ? state : undefined;
};

export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

// Guidance only: Firebase decides what it accepts, so none of these block submission.
export const PASSWORD_TIPS = [
  { id: "length", label: "12 or more characters", test: (v) => v.length >= 12 },
  { id: "mix", label: "Upper and lowercase letters", test: (v) => /[A-Z]/.test(v) && /[a-z]/.test(v) },
  { id: "number", label: "A number or symbol", test: (v) => /[^A-Za-z\s]/.test(v) },
];

// Shared new-password checks: present and confirmed. Strength is left to Firebase.
export const validateNewPassword = (password, confirm) => ({
  password: password ? "" : "Enter a password.",
  confirm: !confirm ? "Re-enter the password." : confirm !== password ? "Passwords don’t match." : "",
});

const MESSAGES = {
  "auth/invalid-credential": "That email and password don’t match. Check both and try again.",
  "auth/invalid-login-credentials": "That email and password don’t match. Check both and try again.",
  "auth/wrong-password": "That email and password don’t match. Check both and try again.",
  "auth/user-not-found": "That email and password don’t match. Check both and try again.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/missing-email": "Enter your email address.",
  "auth/missing-password": "Enter your password.",
  "auth/email-already-in-use": "An account already uses this email. Sign in instead.",
  "auth/weak-password": "That password is too short. Use at least 6 characters.",
  "auth/password-does-not-meet-requirements": "That password doesn’t meet this site’s requirements.",
  "auth/user-disabled": "This account has been disabled. Contact support for help.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes, then try again.",
  "auth/network-request-failed": "Can’t reach the server. Check your connection and try again.",
  "auth/expired-action-code": "This reset link has expired.",
  "auth/invalid-action-code": "This reset link is invalid or was already used.",
};

// AuthContext returns only error.message ("Firebase: Error (auth/…)"), so the code is read from either.
export const authErrorCode = (error) => {
  const source = typeof error === "string" ? error : `${error?.code ?? ""} ${error?.message ?? ""}`;
  return source.match(/auth\/[a-z0-9-]+/)?.[0] ?? null;
};

export const friendlyAuthError = (error, fallback = "Something went wrong. Please try again.") => {
  const code = authErrorCode(error);
  if (code === "auth/password-does-not-meet-requirements") {
    // Firebase lists the project's policy as "[Password must …, Password must …]".
    const message = typeof error === "string" ? error : error?.message ?? "";
    const policy = message.match(/\[([^\]]+)\]/)?.[1]?.trim();
    if (policy) return policy.replace(/\.?$/, ".");
  }
  return MESSAGES[code] ?? fallback;
};

export const WEAK_PASSWORD_CODES = new Set(["auth/weak-password", "auth/password-does-not-meet-requirements"]);
