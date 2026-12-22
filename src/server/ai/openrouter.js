import process from "node:process";
import { ServiceError } from "../lib/errors.js";
import { startDeadline } from "../lib/limits.js";
import { matchesSchema } from "./schema.js";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "anthropic/claude-sonnet-5.5";
// A retry is only worth it if a full answer can still arrive in time.
const MIN_RETRY_BUDGET_MS = 30_000;
const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function createCompletion(body, deadline = startDeadline()) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new ServiceError("AI service is not configured", 503);
  deadline.check();

  for (let attempt = 0; ; attempt++) {
    let response;
    try {
      response = await fetch(OPENROUTER_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://resumate.vrandagarg.in",
          "X-Title": "ResuMate",
        },
        body: JSON.stringify({
          model: process.env.OPENROUTER_MODEL || DEFAULT_MODEL,
          ...body,
        }),
        signal: deadline.signal,
      });
    } catch (error) {
      if (error?.name === "TimeoutError") {
        throw new ServiceError("The AI took too long to respond", 504);
      }
      throw new ServiceError("Could not reach the AI service", 502);
    }

    if (RETRYABLE_STATUSES.has(response.status) && attempt === 0 && deadline.remaining() > MIN_RETRY_BUDGET_MS) {
      await response.body?.cancel().catch(() => {});
      await wait(1500);
      continue;
    }
    if (!response.ok) {
      throw new ServiceError(`AI service returned ${response.status}`, 502);
    }

    let data;
    try {
      data = await response.json();
    } catch (error) {
      if (error?.name === "TimeoutError") throw new ServiceError("The AI took too long to respond", 504);
      throw new ServiceError("AI service returned an invalid response", 502);
    }
    const choice = data.choices?.[0];
    if (data.error || !choice || choice.finish_reason === "error") {
      throw new ServiceError("AI service returned an error", 502);
    }
    if (choice.finish_reason === "length") {
      throw new ServiceError("AI response was incomplete", 502);
    }

    const content = choice.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      throw new ServiceError("AI returned an empty response", 502);
    }
    return content.trim();
  }
}

export function generateText({ system, user, maxTokens, effort = "low", deadline }) {
  return createCompletion({
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    reasoning: { effort },
    max_tokens: maxTokens,
  }, deadline);
}

export async function generateJson({ system, user, schema, maxTokens, effort = "low", deadline, model }) {
  const content = await createCompletion({
    ...(model && { model }),
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    response_format: { type: "json_schema", json_schema: schema },
    provider: { require_parameters: true },
    reasoning: { effort },
    max_tokens: maxTokens,
  }, deadline);

  let result;
  try {
    result = JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    throw new ServiceError("AI returned an invalid response", 502);
  }
  if (!matchesSchema(result, schema.schema)) {
    throw new ServiceError("AI response did not match the expected format", 502);
  }
  return result;
}
