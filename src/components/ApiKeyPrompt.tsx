import { KeyRound, Loader2 } from "lucide-react";
import { useState } from "react";
import {
  encodeApiKey,
  useAskCarePreferences,
} from "@/hooks/useAskCarePreferences";

export default function ApiKeyPrompt(props: { onSaved?: () => void }) {
  const { preferences, save, isSaving } = useAskCarePreferences();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      setError("Please paste a valid API key.");
      return;
    }
    if (!trimmed.startsWith("sk-")) {
      setError('OpenAI keys typically start with "sk-".');
      return;
    }
    try {
      await save({
        ...preferences,
        openai_api_key_b64: encodeApiKey(trimmed),
      });
      props.onSaved?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save key.");
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center"
    >
      <div className="rounded-full bg-orange-100 p-3">
        <KeyRound className="size-6 text-orange-700" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-gray-900">
        Connect your OpenAI key
      </h3>
      <p className="text-xs text-gray-500">
        Saved to your CARE profile. Required once per account.
      </p>
      <input
        type="password"
        autoFocus
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          if (error) setError(null);
        }}
        placeholder="sk-..."
        autoComplete="off"
        spellCheck={false}
        disabled={isSaving}
        className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 disabled:opacity-60"
      />
      {error && (
        <p className="text-xs text-red-500" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={isSaving}
        className="care-ask-button h-9 px-4 text-sm disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSaving ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Saving…
          </>
        ) : (
          "Save key"
        )}
      </button>
      <p className="text-[10px] text-gray-400">
        Stored as base64 in your user preferences. Revoke from your OpenAI
        dashboard if compromised.
      </p>
    </form>
  );
}
