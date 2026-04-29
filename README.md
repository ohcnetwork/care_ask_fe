# Ask CARE

> A CARE plugin that adds an LLM-powered clinical assistant to the patient encounter view.

Ask CARE drops a floating **Ask CARE** button onto every encounter page. Clicking it opens a chat panel that:

- Pulls the encounter's clinical context (diagnoses, medications, observations, questionnaire responses, etc.) from CARE's APIs.
- Sends that context plus the clinician's question to OpenAI.
- Streams back the model's answer rendered as Markdown inside the chat.

The OpenAI API key is captured once on first use and persisted in the user's CARE profile via `POST /api/v1/users/set_preferences/` under the `ask_care_preferences` key, so the same key follows the user across devices.

## Architecture

This is a federated remote built with `@originjs/vite-plugin-federation`. It exposes `./manifest` from `src/manifest.tsx`, which the host CARE app dynamically imports at runtime.

The plugin uses the host's runtime helpers exposed on `window` (see [`docs/care-apps-architecture-note.md`](../../docs/care-apps-architecture-note.md)):

- `window.CARE_API_URL` — backend base URL.
- `window.AuthUserContext` — host React context for the auth user (used as a fallback only; preferences are read via the `getcurrentuser` query).
- `window.localStorage["care_access_token"]` — JWT used for backend calls.

Markdown rendering for assistant replies uses a small in-house renderer (`src/components/Markdown.tsx`) — no extra runtime dependencies.

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the dev server (builds the federated remote in watch mode + serves the preview):

   ```bash
   npm run dev
   ```

## Setting up the plugin in CARE

Make sure you have CARE running locally. Then either:

**Option A — auto-discovery (recommended for local dev).** Place this folder under `apps/care_ask_fe/` inside the host CARE checkout. The host dev server auto-discovers any `apps/*/src/manifest.tsx` and loads it directly through the host Vite graph — no admin config needed.

**Option B — admin config.**

1. Open the CARE Admin Dashboard (e.g. `http://localhost:4000/admin`).
2. Navigate to **Apps** → **Add New Config**.
3. Use this Meta:

   ```json
   {
     "url": "http://localhost:4173/assets/remoteEntry.js",
     "name": "care_ask"
   }
   ```

4. Save and reload CARE.

Open any patient encounter — the **Ask CARE** button should appear at the bottom-right of the page. The first click prompts you for an OpenAI API key, which is then stored in your CARE user preferences.

## Manifest

`src/manifest.tsx` exposes a single component slot:

```tsx
components: {
  PatientInfoCardQuickActions: lazy(() => import("./components/Button")),
}
```

CARE injects this component into the `PatientInfoCardQuickActions` slot on the patient encounter card. The component receives `{ encounter: EncounterRead }` and renders the floating button + chat UI via a portal to `document.body`.

## Project layout

```
src/
  components/
    Button.tsx          Floating "Ask CARE" button
    ChatBox.tsx         Chat panel + message rendering
    ApiKeyPrompt.tsx    First-run OpenAI key form
    Markdown.tsx        Lightweight markdown renderer
  hooks/
    useAskCarePreferences.ts   Read/write `ask_care_preferences` via /set_preferences/
    useEncounterContext.ts     Aggregate encounter clinical data
  utils/
    api.ts              fetchJson + paginated helper, JWT, base URL
    openai.ts           callOpenAI(apiKey, messages, options)
  manifest.tsx          Federated entry point
```

## Notes on secret storage

The OpenAI key is stored base64-encoded in the user's CARE preferences. **Base64 is encoding, not encryption** — the key is recoverable by anyone who can read the user's profile. For production deployments, prefer a server-side proxy that holds the key.
