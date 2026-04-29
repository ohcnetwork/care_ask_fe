export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
const MODEL = "gpt-5.4";

export class MissingOpenAIKeyError extends Error {
  constructor() {
    super("OpenAI API key is not configured.");
    this.name = "MissingOpenAIKeyError";
  }
}

/**
 * Calls OpenAI's chat completion endpoint with the configured model.
 *
 * The API key is supplied by the caller — the chatbox reads it via the
 * `useAskCarePreferences` hook so updates propagate reactively.
 */
export async function callOpenAI(
  apiKey: string | null,
  messages: ChatMessage[],
  options?: { signal?: AbortSignal; temperature?: number },
): Promise<string> {
  if (!apiKey) throw new MissingOpenAIKeyError();

  const res = await fetch(OPENAI_URL, {
    method: "POST",
    signal: options?.signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages,
      temperature: options?.temperature ?? 0.3,
    }),
  });

  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      if (body?.error?.message) detail = body.error.message;
    } catch {
      // ignore body parse failures
    }
    throw new Error(`OpenAI request failed: ${detail}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };

  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("OpenAI returned an empty response.");
  return content;
}
