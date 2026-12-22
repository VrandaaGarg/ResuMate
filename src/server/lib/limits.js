import { ServiceError } from "./errors.js";

// Stays under Cloudflare's 100 s proxy timeout, so the app answers before the proxy gives up.
const REQUEST_BUDGET_MS = 85_000;

// cancelled: optional signal that also ends the work, such as the browser disconnecting.
export function startDeadline(ms = REQUEST_BUDGET_MS, cancelled) {
  const endsAt = Date.now() + ms;
  return {
    signal: cancelled ? AbortSignal.any([AbortSignal.timeout(ms), cancelled]) : AbortSignal.timeout(ms),
    remaining: () => endsAt - Date.now(),
    check() {
      if (cancelled?.aborted) throw new ServiceError("Request cancelled", 499);
      if (Date.now() >= endsAt) throw new ServiceError("The request took too long. Please try again.", 504, { expose: true });
    },
  };
}

// Caps paid AI work running at once in this process. Extra requests fail fast instead of queueing.
function createSlots(max) {
  let active = 0;
  return async (task) => {
    if (active >= max) throw new ServiceError("ResuMate is busy right now. Please try again in a minute.", 503, { expose: true });
    active++;
    try {
      return await task();
    } finally {
      active--;
    }
  };
}

const aiSlots = createSlots(12);
const fileSlots = createSlots(4);
const wordSlots = createSlots(2);

export const runAiJob = (task) => aiSlots(task);
// File jobs hold an AI slot and a file slot, because each keeps a whole file in memory.
export const runFileJob = (task) => aiSlots(() => fileSlots(task));
// Word workers are the memory-heavy part: two at most, so a busy server stays well under 1 GB.
export const runWordJob = (task) => wordSlots(task);
