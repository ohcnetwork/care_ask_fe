import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import ChatBox from "./ChatBox";
import type { EncounterRead } from "@/types";
import "./Button.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, refetchOnWindowFocus: false, retry: 1 },
  },
});

interface AskCareButtonProps {
  className?: string;
  encounter: EncounterRead;
}

function AskCareButton(props: AskCareButtonProps) {
  const [open, setOpen] = useState(false);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="care-ask-root">
      {open && (
        <ChatBox onClose={() => setOpen(false)} encounter={props.encounter} />
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Close Ask CARE" : "Open Ask CARE"}
        className="care-ask-button"
      >
        <Sparkles className="size-5" aria-hidden="true" />
        <span>Ask CARE</span>
      </button>
    </div>,
    document.body,
  );
}

export default function HelloButton(props: AskCareButtonProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <AskCareButton {...props} />
    </QueryClientProvider>
  );
}
