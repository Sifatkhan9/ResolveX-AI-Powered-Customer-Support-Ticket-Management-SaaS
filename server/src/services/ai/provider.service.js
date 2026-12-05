import env from "../../config/env.js";
import HttpError from "../../utils/httpError.js";

// Test hook so automated tests can mock AI responses, timeouts, and 429s without paid API calls.
let customTransport = null;

export function setAiTransportForTesting(transportFn) {
  customTransport = transportFn;
}

export function isAiConfigured() {
  return Boolean(customTransport || env.aiApiKey);
}

/*
  Centralized OpenAI-compatible Chat Completions caller.
  Reads API key, base URL, model, and timeout from env.js; never logs secrets.
*/
export async function requestAiCompletion({ messages, expectJson = false, temperature = 0.2 }) {
  if (!isAiConfigured()) {
    throw new HttpError(
      503,
      "AI features are currently unavailable. Configure AI_API_KEY on the server to enable them."
    );
  }

  if (customTransport) {
    return customTransport({ messages, expectJson, temperature, model: env.aiModel });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.aiTimeoutMs);

  try {
    const response = await fetch(`${env.aiBaseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.aiApiKey}`,
      },
      body: JSON.stringify({
        model: env.aiModel,
        temperature,
        messages,
        ...(expectJson && { response_format: { type: "json_object" } }),
      }),
      signal: controller.signal,
    });

    if (response.status === 429) {
      throw new HttpError(429, "AI provider rate limit reached. Please try again shortly.");
    }
    if (!response.ok) {
      console.error(`AI provider HTTP error: status=${response.status} model=${env.aiModel}`);
      throw new HttpError(502, "AI provider could not complete the request. Please try again.");
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      throw new HttpError(502, "AI provider returned an unexpected payload");
    }

    return { content, model: data?.model || env.aiModel };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error.name === "AbortError") {
      throw new HttpError(504, "AI request timed out. Please try again.");
    }
    console.error("AI provider network failure:", error.message);
    throw new HttpError(502, "Failed to reach AI provider");
  } finally {
    clearTimeout(timer);
  }
}
