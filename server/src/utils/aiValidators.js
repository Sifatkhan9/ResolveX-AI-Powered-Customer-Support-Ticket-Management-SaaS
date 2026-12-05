import HttpError from "./httpError.js";
import { VALID_PRIORITIES } from "./ticketValidators.js";

export const VALID_SENTIMENTS = ["POSITIVE", "NEUTRAL", "NEGATIVE"];
export const VALID_FRUSTRATIONS = ["LOW", "MEDIUM", "HIGH"];

const MAX_REASON_LEN = 300;
const MAX_PROMPT_FIELD_LEN = 2000;

export function truncateForPrompt(text, maxLen = MAX_PROMPT_FIELD_LEN) {
  return String(text || "").trim().slice(0, maxLen);
}

function clampConfidence(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.min(1, Math.round(num * 100) / 100));
}

function parseJsonSafely(rawText) {
  if (typeof rawText !== "string" || !rawText.trim()) {
    throw new HttpError(502, "AI provider returned an empty response");
  }
  // Strip optional markdown code fences if a model wraps JSON in ```json ... ```
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Expected a JSON object");
    }
    return parsed;
  } catch {
    throw new HttpError(502, "AI provider returned invalid JSON output");
  }
}

/*
  Validates untrusted AI analysis output against the organization's real categories
  and allowed enum values. Unknown/invented categories are rejected (set to null).
*/
export function validateAiAnalysisOutput(rawText, orgCategories = []) {
  const parsed = parseJsonSafely(rawText);

  // Match category strictly against the organization's configured categories.
  let suggestedCategoryId = null;
  let suggestedCategoryName = null;
  let categoryConfidence = clampConfidence(parsed.categoryConfidence);

  if (typeof parsed.category === "string" && parsed.category.trim()) {
    const requested = parsed.category.trim().toLowerCase();
    const matched = orgCategories.find((c) => c.name.trim().toLowerCase() === requested);
    if (matched) {
      suggestedCategoryId = matched.id;
      suggestedCategoryName = matched.name;
    } else {
      // Reject invented or cross-organization categories.
      categoryConfidence = null;
    }
  }

  const recommendedPriority =
    typeof parsed.recommendedPriority === "string" &&
    VALID_PRIORITIES.includes(parsed.recommendedPriority.toUpperCase())
      ? parsed.recommendedPriority.toUpperCase()
      : null;

  if (!recommendedPriority) {
    throw new HttpError(502, "AI provider returned an invalid priority recommendation");
  }

  const sentiment =
    typeof parsed.sentiment === "string" &&
    VALID_SENTIMENTS.includes(parsed.sentiment.toUpperCase())
      ? parsed.sentiment.toUpperCase()
      : "NEUTRAL";

  const frustrationLevel =
    typeof parsed.frustrationLevel === "string" &&
    VALID_FRUSTRATIONS.includes(parsed.frustrationLevel.toUpperCase())
      ? parsed.frustrationLevel.toUpperCase()
      : "LOW";

  return {
    suggestedCategoryId,
    suggestedCategoryName,
    categoryConfidence,
    recommendedPriority,
    priorityConfidence: clampConfidence(parsed.priorityConfidence),
    priorityReason:
      typeof parsed.priorityReason === "string"
        ? parsed.priorityReason.trim().slice(0, MAX_REASON_LEN) || null
        : null,
    sentiment,
    frustrationLevel,
    sentimentReason:
      typeof parsed.sentimentReason === "string"
        ? parsed.sentimentReason.trim().slice(0, MAX_REASON_LEN) || null
        : null,
  };
}

export function validateAiReplyDraft(rawText) {
  const cleaned = String(rawText || "").trim();
  if (!cleaned) {
    throw new HttpError(502, "AI provider returned an empty reply draft");
  }
  return cleaned.slice(0, 4000);
}
