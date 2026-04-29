/**
 * Backend-persisted user preferences for the Ask CARE plugin.
 *
 * Reads the current user (and their preferences) from
 * `GET /api/v1/users/getcurrentuser/` via TanStack Query so we can
 * invalidate/refetch on demand. Writes go to
 * `POST /api/v1/users/set_preferences/`.
 *
 * Note: the OpenAI API key is stored base64-encoded — encoding only, not
 * encryption. It is exposed to anyone who can read the user's profile
 * (e.g. the user themselves on any device they sign in to). For production
 * use, prefer a server-side proxy that holds the key.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/utils/api";

const PREFERENCE_KEY = "ask_care_preferences";
const PREFERENCE_VERSION = "0.0.1";

const CURRENT_USER_QUERY_KEY = ["ask-care", "current-user"] as const;

export interface AskCarePreferences {
  /** OpenAI API key, base64-encoded. */
  openai_api_key_b64?: string;
}

interface CurrentUser {
  username?: string;
  preferences?: Record<string, unknown> | null;
}

async function fetchCurrentUser(signal?: AbortSignal) {
  return fetchJson<CurrentUser>("/api/v1/users/getcurrentuser/", { signal });
}

async function setPreference(value: AskCarePreferences) {
  return fetchJson<CurrentUser | undefined>("/api/v1/users/set_preferences/", {
    method: "POST",
    body: {
      preference: PREFERENCE_KEY,
      version: PREFERENCE_VERSION,
      value,
    },
  });
}

/**
 * Reads + writes the Ask CARE preference object via the backend.
 */
export function useAskCarePreferences() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: CURRENT_USER_QUERY_KEY,
    queryFn: ({ signal }) => fetchCurrentUser(signal),
    staleTime: 5 * 60_000,
  });

  const preferences = (query.data?.preferences?.[PREFERENCE_KEY] ??
    {}) as AskCarePreferences;

  const mutation = useMutation({
    mutationFn: (next: AskCarePreferences) => setPreference(next),
    onSuccess: (data) => {
      // The endpoint sometimes returns the updated user, sometimes 204.
      // If we got the user back, seed the cache; otherwise refetch.
      if (data && typeof data === "object" && "preferences" in data) {
        queryClient.setQueryData(CURRENT_USER_QUERY_KEY, data);
      } else {
        queryClient.invalidateQueries({ queryKey: CURRENT_USER_QUERY_KEY });
      }
      // Best-effort nudge for the host app's own currentUser cache.
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
    },
  });

  return {
    preferences,
    isReady: !query.isLoading,
    isLoading: query.isLoading,
    error: query.error,
    save: (next: AskCarePreferences) => mutation.mutateAsync(next),
    isSaving: mutation.isPending,
  };
}

export function decodeApiKey(prefs: AskCarePreferences): string | null {
  if (!prefs.openai_api_key_b64) return null;
  try {
    return atob(prefs.openai_api_key_b64);
  } catch {
    return null;
  }
}

export function encodeApiKey(key: string): string {
  return btoa(key);
}
