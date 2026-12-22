import { auth } from "../firebase";

const API_BASE = import.meta.env.VITE_API_BASE || "/api";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// POSTs JSON to the ResuMate API with the signed-in user's Firebase ID token.
export async function postJson(path, body = {}, { signal, onHeaders } = {}) {
  const user = auth.currentUser;
  if (!user) throw new ApiError("Please sign in to continue", 401);

  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify(body),
    signal,
  });
  if (res.ok) onHeaders?.(res.headers);
  const data = await res.json().catch((error) => {
    // WebKit can report a dropped stream as a parse error after the initial whitespace.
    if (error.name === "SyntaxError" && !res.headers.has("X-Import-Pages")) return null;
    throw error;
  });
  if (!res.ok) throw new ApiError(data?.error || `Request failed (${res.status})`, res.status);
  if (!data || typeof data !== "object") throw new ApiError("Invalid response from the server", res.status);
  return data;
}
