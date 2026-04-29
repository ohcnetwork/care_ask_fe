import {
  AlertCircle,
  ChevronDown,
  KeyRound,
  Loader2,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { cn } from "@/utils/utils";
import { useEncounterContext } from "@/hooks/useEncounterContext";
import type { EncounterRead } from "@/types";
import { callOpenAI, type ChatMessage } from "@/utils/openai";
import {
  decodeApiKey,
  useAskCarePreferences,
} from "@/hooks/useAskCarePreferences";
import ApiKeyPrompt from "./ApiKeyPrompt";
import Markdown from "./Markdown";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

interface ChatBoxProps {
  onClose: () => void;
  encounter: EncounterRead;
}

export default function ChatBox(props: ChatBoxProps) {
  const encounter = useEncounterContext({ encounter: props.encounter });
  const { preferences, save, isSaving } = useAskCarePreferences();
  const apiKey = decodeApiKey(preferences);
  const hasKey = Boolean(apiKey);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Hi! I'm CARE. How can I help you today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [contextOpen, setContextOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (hasKey) inputRef.current?.focus();
  }, [hasKey]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  const systemPrompt = useMemo(
    () => buildSystemPrompt(encounter.data),
    [encounter.data],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    const userMessage: Message = {
      id: `${Date.now()}-u`,
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setSending(true);

    const history: ChatMessage[] = [
      { role: "system", content: systemPrompt },
      ...messages
        .filter((m) => m.id !== "welcome")
        .map<ChatMessage>((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: trimmed },
    ];

    try {
      const reply = await callOpenAI(apiKey, history);
      setMessages((prev) => [
        ...prev,
        { id: `${Date.now()}-a`, role: "assistant", content: reply },
      ]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to reach OpenAI.";
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-e`,
          role: "assistant",
          content: `⚠️ ${message}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleResetKey = async () => {
    try {
      await save({ ...preferences, openai_api_key_b64: undefined });
    } catch {
      // Ignore — preferences will resync on next page load.
    }
  };

  return (
    <div role="dialog" aria-label="Ask CARE chat" className="care-ask-chatbox">
      <header className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-gray-900">Ask CARE</h2>
          <button
            type="button"
            onClick={() => setContextOpen((v) => !v)}
            aria-expanded={contextOpen}
            aria-controls="care-ask-context-panel"
            className={cn(
              "mt-0.5 inline-flex items-center gap-1 text-xs",
              encounter.error
                ? "text-red-500 hover:text-red-600"
                : "text-gray-500 hover:text-gray-700",
            )}
          >
            <span
              className={cn(
                "inline-block size-1.5 rounded-full",
                encounter.isLoading
                  ? "animate-pulse bg-gray-400"
                  : encounter.error
                    ? "bg-red-500"
                    : "bg-emerald-500",
              )}
              aria-hidden="true"
            />
            {encounter.isLoading
              ? "Loading context..."
              : encounter.error
                ? "Context partially loaded"
                : "Context ready"}
            <ChevronDown
              className={cn(
                "size-3 transition-transform",
                contextOpen && "rotate-180",
              )}
              aria-hidden="true"
            />
          </button>
        </div>
        <div className="flex items-center gap-1">
          {hasKey && (
            <button
              type="button"
              onClick={handleResetKey}
              disabled={isSaving}
              aria-label="Reset OpenAI key"
              title="Reset OpenAI key"
              className="rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <KeyRound className="size-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={props.onClose}
            aria-label="Close chat"
            className="rounded-full p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {contextOpen && (
        <div
          id="care-ask-context-panel"
          className="border-b border-gray-200 bg-gray-50 px-4 py-2.5"
        >
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[11px] font-medium tracking-wide text-gray-500 uppercase">
              Encounter context
            </span>
            <button
              type="button"
              onClick={() => encounter.refetch()}
              disabled={encounter.isFetching}
              aria-label="Reload context"
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px]",
                "text-gray-500 hover:bg-gray-200/60 hover:text-gray-700",
                "disabled:cursor-not-allowed disabled:opacity-60",
              )}
            >
              <RefreshCw
                className={cn("size-3", encounter.isFetching && "animate-spin")}
                aria-hidden="true"
              />
              <span>{encounter.isFetching ? "Reloading" : "Reload"}</span>
            </button>
          </div>
          <ul className="divide-y divide-gray-200/70">
            <ContextRow label="Symptoms" query={encounter.symptoms} />
            <ContextRow label="Allergies" query={encounter.allergies} />
            <ContextRow label="Diagnoses" query={encounter.diagnoses} />
            <ContextRow
              label="Medication requests"
              query={encounter.medicationRequests}
            />
            <ContextRow
              label="Administrations"
              query={encounter.medicationAdministrations}
            />
            <ContextRow
              label="Questionnaire responses"
              query={encounter.questionnaireResponses}
            />
          </ul>
        </div>
      )}

      {!hasKey ? (
        <ApiKeyPrompt />
      ) : (
        <>
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto bg-gray-50 px-4 py-3"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={cn(
                  "flex",
                  m.role === "user" ? "justify-end" : "justify-start",
                )}
              >
                <div
                  className={cn(
                    "max-w-[80%] rounded-2xl px-3 py-2 text-sm",
                    m.role === "user"
                      ? "care-ask-bubble-user"
                      : "rounded-bl-sm bg-white text-gray-900 shadow-sm",
                    m.role === "user" && "rounded-br-sm",
                  )}
                >
                  {m.role === "assistant" ? (
                    <Markdown text={m.content} />
                  ) : (
                    <span className="whitespace-pre-wrap">{m.content}</span>
                  )}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-xs text-gray-500 shadow-sm">
                  <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                  Thinking…
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-gray-200 bg-white px-3 py-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={sending ? "Waiting for reply…" : "Type a message..."}
              disabled={sending}
              className="flex-1 rounded-full border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none focus:border-gray-400 focus:bg-white disabled:opacity-60"
            />
            <button
              type="submit"
              aria-label="Send message"
              disabled={!input.trim() || sending}
              className="care-ask-send inline-flex size-9 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-4" aria-hidden="true" />
              )}
            </button>
          </form>
        </>
      )}
    </div>
  );
}

function ContextRow({
  label,
  query,
}: {
  label: string;
  query: UseQueryResult<{ count: number; results: unknown[] }>;
}) {
  let status: React.ReactNode;
  if (query.isLoading) {
    status = (
      <span className="inline-flex items-center gap-1 text-gray-400">
        <Loader2 className="size-3 animate-spin" aria-hidden="true" />
        <span className="sr-only">Loading</span>
      </span>
    );
  } else if (query.error) {
    status = (
      <span
        className="inline-flex items-center gap-1 text-red-500"
        title={(query.error as Error)?.message ?? "Request failed"}
      >
        <AlertCircle className="size-3" aria-hidden="true" />
        <span>Failed</span>
      </span>
    );
  } else {
    const count = query.data?.count ?? 0;
    status =
      count === 0 ? (
        <span className="text-gray-400 italic">None</span>
      ) : (
        <span className="font-medium text-gray-900 tabular-nums">{count}</span>
      );
  }

  return (
    <li className="flex items-center justify-between gap-3 py-1.5 text-xs">
      <span className="truncate text-gray-600">{label}</span>
      {status}
    </li>
  );
}

/**
 * Serialise the encounter context into a compact system prompt the model
 * can reason over. Each section is hard-capped so the prompt stays well
 * within token limits even on busy encounters.
 */
function buildSystemPrompt(
  data: ReturnType<typeof useEncounterContext>["data"],
): string {
  const sections: string[] = [
    "You are CARE, a clinical assistant embedded in an EMR.",
    "Use only the structured encounter context below to answer.",
    "If the context is insufficient, say so explicitly.",
    "Keep responses concise and clinically relevant.",
    "",
    "ENCOUNTER CONTEXT (JSON):",
    JSON.stringify(
      {
        symptoms: trimList(data.symptoms),
        allergies: trimList(data.allergies),
        diagnoses: trimList(data.diagnoses),
        medication_requests: trimList(data.medicationRequests),
        medication_administrations: trimList(data.medicationAdministrations),
        questionnaire_responses: trimList(data.questionnaireResponses),
      },
      null,
      2,
    ),
  ];
  return sections.join("\n");
}

function trimList(rows: unknown[], max = 25): unknown[] {
  return rows.slice(0, max);
}
