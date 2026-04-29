const STORAGE_KEY = "care_ask_openai_key";

/**
 * The user-supplied OpenAI API key is stored in localStorage as base64.
 * NOTE: base64 is encoding only — not encryption. Browser-resident secrets
 * are inherently exposed to extensions, XSS, and devtools.
 */
export function getOpenAIKey(): string | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return atob(raw);
  } catch {
    return null;
  }
}

export function setOpenAIKey(key: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, btoa(key));
}

export function clearOpenAIKey(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export function hasOpenAIKey(): boolean {
  return Boolean(getOpenAIKey());
}
