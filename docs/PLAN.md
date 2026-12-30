# Email Productivity Agent — Master Implementation & Integration Plan

## 1. Overview

This repository implements an intelligent, prompt-driven **Email Productivity Agent** in a split-service architecture designed for independent deployment:

- **`backend/`**: FastAPI + SQLite + modular LLM provider service (Python)
- **`frontend/`**: Next.js (App Router, TypeScript, Tailwind CSS) web UI
- **`docs/`**: System-wide architecture, API integration contract, implementation checklists, and end-to-end test scenarios

All LLM operations (categorization, action-item extraction, inbox/email chat, and draft generation) are dynamically driven by user-editable prompts stored in the **Prompt Brain** database. Drafts are **never** sent automatically; they are persisted strictly in `draft` state for human review.

---

## 2. Repository Structure

```text
Email-Productivity-Agent/
├── README.md                         # Root setup, run, Docker, prompt config & usage guide
├── .gitignore
├── docs/
│   ├── PLAN.md                       # Master plan, integration contracts, checklists & scenarios
│   └── DEPLOYMENT_PLAN.md            # Live production deployment, Postgres, env, smoke & rollback plan
├── backend/
│   ├── Dockerfile                    # Standalone FastAPI container image
│   ├── .dockerignore
│   ├── .env.example
│   ├── requirements.txt
│   ├── docs/
│   │   └── BACKEND_DESIGN.md         # Backend architecture, DB schema, LLM & pipeline specs
│   ├── data/
│   │   ├── mock_inbox.json           # 16 realistic mock emails across all required categories
│   │   └── default_prompts.json      # Default Prompt Brain templates
│   ├── app/
│   │   ├── main.py                   # FastAPI entrypoint, CORS, lifespan, error handlers
│   │   ├── config.py                 # Environment settings (LLM provider, DB path, CORS)
│   │   ├── database.py               # SQLite connection & schema initialization
│   │   ├── models/                   # Pydantic request/response & domain schemas
│   │   ├── repositories/             # Persistence layer (emails, prompts, drafts, chat)
│   │   ├── services/                 # Ingestion pipeline, LLM client, agent & draft services
│   │   └── routers/                  # REST API endpoints (/health, /inbox, /prompts, /agent, /drafts)
│   └── tests/                        # Pytest unit, integration, and API E2E tests
└── frontend/
    ├── Dockerfile                    # Standalone Next.js multi-stage container image
    ├── .dockerignore
    ├── .env.example
    ├── package.json
    ├── docs/
    │   └── FRONTEND_DESIGN.md        # UI architecture, state flow, components & UX checklist
    ├── src/
    │   ├── app/                      # Next.js App Router pages & layout
    │   ├── components/               # InboxViewer, PromptBrainPanel, EmailAgentChat, DraftEditor
    │   ├── lib/                      # Typed API client & helpers
    │   └── types/                    # Shared TypeScript interfaces matching backend schemas
    └── tests/                        # Component / Playwright or integration tests
```

---

## 3. System Integration & Data Flow

```text
+-------------------+       REST / JSON (CORS)       +------------------------+
|   Next.js UI      | <----------------------------> |   FastAPI Backend      |
|  (frontend/)      |   NEXT_PUBLIC_API_BASE_URL     |     (backend/)         |
+-------------------+                                +-----------+------------+
                                                                 |
                         +---------------------------------------+---------------------------------------+
                         |                                       |                                       |
                         v                                       v                                       v
               +-------------------+                   +-------------------+                   +-------------------+
               |  SQLite Database  |                   |  Ingestion &      |                   |  LLM Gateway      |
               |  - emails         |                   |  Agent Services   |                   |  - OpenAI /       |
               |  - prompts        |                   |  - Categorizer    |                   |    Gemini /       |
               |  - action_items   |                   |  - ActionExtract  |                   |    OpenAI-Compat  |
               |  - drafts         |                   |  - Chat Agent     |                   |  - Deterministic  |
               |  - chat_history   |                   |  - Draft Agent    |                   |    Mock Fallback  |
               +-------------------+                   +-------------------+                   +-------------------+
```

### Core Integration Contracts (Frontend <-> Backend)

| Domain | Endpoint | Method | Purpose |
| :--- | :--- | :--- | :--- |
| Health | `/api/health` | `GET` | Service status, DB connectivity & latency, active LLM mode |
| Inbox | `/api/inbox/load-mock` | `POST` | Load/reset mock inbox (16 emails) into DB |
| Inbox | `/api/inbox/upload` | `POST` | Ingest custom JSON array of emails |
| Inbox | `/api/inbox/emails` | `GET` | List emails with optional `category`, `search`, `processed` filters |
| Inbox | `/api/inbox/emails/{id}` | `GET` | Full email detail, thread context, extracted actions, linked drafts |
| Ingestion | `/api/inbox/process` | `POST` | Run Prompt Brain pipeline (categorize + extract actions) with per-call timing & logging |
| Prompts | `/api/prompts` | `GET` | List all stored Prompt Brain configurations |
| Prompts | `/api/prompts` | `POST` | Create a new custom prompt template |
| Prompts | `/api/prompts/{key}` | `PUT` | Update an existing prompt template (`categorization`, `action_item`, `auto_reply`, or custom) |
| Prompts | `/api/prompts/reset` | `POST` | Restore default prompt templates |
| Agent Chat | `/api/agent/chat` | `POST` | Chat with Email Agent (scoped to `email_id` + `conversation_id` or `inbox`), logging timing & quality |
| Agent Chat | `/api/agent/history` | `GET` | Retrieve chat turns filtered by `conversation_id`, `email_id`, or `scope` |
| Drafts | `/api/drafts` | `GET` | List all saved drafts |
| Drafts | `/api/drafts/generate` | `POST` | Generate a reply or new email draft using Auto-Reply Prompt + thread context |
| Drafts | `/api/drafts` | `POST` | Save a manually composed draft |
| Drafts | `/api/drafts/{id}` | `PUT` | Edit subject, body, suggested follow-ups, or metadata of an existing draft |
| Drafts | `/api/drafts/{id}` | `DELETE` | Delete a draft |
| Observability | `/api/observability/db-status` | `GET` | Live DB connectivity check (`SELECT 1`), dialect, pool info, ping `latency_ms`, table counts |
| Observability | `/api/observability/metrics` | `GET` | Aggregated timing (`avg`/`p95` `latency_ms`), token usage, error rate, and quality scores |
| Observability | `/api/observability/logs` | `GET` | Query `llm_execution_logs` by `conversation_id`, `email_id`, `operation`, `status` |
| Observability | `/api/observability/conversations` | `GET` | List logged conversations with unique `conversation_id`, `email_id`, turn counts & avg latency |
| Observability | `/api/observability/messages/{id}/feedback` | `POST` | Record quality rating (`1` / `-1`) and optional notes on any assistant turn |

---

## 3A. Database Selection & Observability Architecture

### Chosen Database Strategy: **SQLite (WAL Mode) Default + PostgreSQL (`DATABASE_URL`) via SQLAlchemy 2.x**

| Candidate | Fit for This Project | Decision |
| :--- | :--- | :--- |
| **SQLite (WAL Mode)** | Zero-config, single-file ACID database; `PRAGMA journal_mode=WAL` supports concurrent FastAPI reads/writes in single-container deployments and local dev. | **Selected Default** (`sqlite:///data/email_agent.db`) |
| **PostgreSQL (via `DATABASE_URL`)** | Production multi-worker/horizontal scale with full connection pooling (`pool_pre_ping`), concurrent writes, and independent container deployment. | **Supported Production Target** (`postgresql+psycopg://...`) |
| **DuckDB** | Analytical OLAP queries, weaker OLTP row-level concurrency for transactional chat/draft writes. | Not selected |
| **MongoDB / NoSQL** | Flexible JSON docs, but requires a separate daemon locally and loses strict FK integrity between `conversations`, `emails`, `drafts`, and `llm_execution_logs`. | Not selected |

### Timing, Quality & Conversation Logging Rules
1. **Unique Identifiers:** Every chat session receives a UUID-backed `conversation_id` (`conv-...`) linked to `email_id` (when email-scoped). Every LLM invocation receives a `log_id` (`log-...`) plus the SHA-256 short `prompt_hash` of the active Prompt Brain template.
2. **Timing Instrumentation:** All HTTP requests emit structured JSON logs with `X-Request-ID` and `duration_ms`. All LLM calls measure monotonic `time.perf_counter()` execution latency (`latency_ms`) plus `started_at` / `completed_at` UTC timestamps, and DB health probes measure `SELECT 1` `db_latency_ms`.
3. **Quality Observation:** Tracks JSON schema parse validity (`parse_valid`), upstream error/fallback status, token counts (`input_tokens`, `output_tokens`, `total_tokens`), `avg`/`p95` latency per operation, and explicit user quality ratings (`+1` / `-1` + notes) per conversation turn.

---

## 4. Phased Implementation Checklist

### Phase 0: Planning & Repo Foundation
- [x] Master architecture & integration plan (`docs/PLAN.md`)
- [x] Backend design spec (`backend/docs/BACKEND_DESIGN.md`)
- [x] Frontend design spec (`frontend/docs/FRONTEND_DESIGN.md`)
- [x] Verify root `.gitignore` covers Python venv, Node `node_modules`, `.next`, SQLite DBs, `.env`

### Phase 1: Backend Core, Assets & Prompt Brain (`backend/`)
- [x] Create Python virtual environment and install dependencies (`fastapi`, `uvicorn`, `pydantic-settings`, `httpx`, `pytest`, etc.)
- [x] Author `data/mock_inbox.json` (16 emails: meeting requests, newsletters, spam, task requests, project updates, multi-message thread)
- [x] Author `data/default_prompts.json` (Categorization, Action Item Extraction, Auto-Reply Draft)
- [x] Implement SQLite repository layer (`emails`, `prompts`, `drafts`, `chat_messages`)
- [x] Implement LLM Gateway with:
  - [x] Configurable real LLM provider (OpenAI / Gemini / OpenAI-compatible base URL, plus auto-detection of `GEMINI_API_KEY` / `OPENAI_API_KEY`)
  - [x] Graceful error handling (timeouts, rate limits, malformed JSON recovery)
  - [x] Deterministic prompt-aware mock engine when no API key is configured (so local/CI E2E tests and prompt-mutation demos work offline too)
- [x] Implement Ingestion Pipeline (`load -> categorize -> extract action items -> save state`)
- [x] Implement Agent Chat Service & Draft Generation Service (`status="draft"`, never auto-sends)
- [x] Add `backend/Dockerfile` *(note: Docker Desktop daemon was offline during local run; container build ready to run via `docker build`)*

### Phase 2: Frontend Application (`frontend/`)
- [x] Initialize Next.js (TypeScript + Tailwind CSS) in `frontend/`
- [x] Build typed API client (`src/lib/api.ts`) with clear error states
- [x] Build **Inbox Viewer** (Load Mock Inbox button, Run Ingestion Pipeline button, category filter chips, search, email list showing Sender / Subject / Timestamp / Category tags, detail drawer/pane with extracted JSON action items)
- [x] Build **Prompt Brain Panel** (View, create, edit, save, reset prompts for Categorization, Action Item Extraction, Auto-Reply Draft)
- [x] Build **Email Agent Chat** (Scope toggle: Selected Email vs. Entire Inbox; quick prompts like *"Summarize this email"*, *"What tasks do I need to do?"*, *"Draft a reply based on my tone"*, *"Show me all urgent emails"*; button to convert reply suggestion directly into a Draft)
- [x] Build **Drafts Studio** (Generate new draft, generate reply with thread context, edit Subject/Body/Follow-ups, inspect JSON metadata, save draft, explicit "Safe Storage Mode — Never Auto-Sent" badge)
- [x] Add `frontend/Dockerfile` (standalone Next.js build; `next build` standalone verified locally)

### Phase 3: Documentation & Verification
- [x] Write comprehensive root `README.md` (setup, running backend & UI, loading Mock Inbox, configuring prompts, usage examples, Docker deployment)
- [x] Backend unit & API integration tests (`pytest` — 67/67 passed, offline, as of 2026-12-30; was 8 before the fixes below)
- [x] Frontend typecheck, lint, unit/component tests (`vitest` — 17/17 passed as of 2026-12-30; was 3), and production `next build` (build not re-run after the 2026-12-30 fixes)
- [x] Live End-to-End verification against running FastAPI + Gemini API + Next.js servers (`E2E-1` through `E2E-8` verified; before the 2026-12-30 fixes, not re-run against a live provider since)

### Phase 4: Review fixes (2026-12-30)
Fixes and additive guards from the 2026-12-30 code review; each has tests (see `backend/docs/BACKEND_DESIGN.md` §5 and `frontend/docs/FRONTEND_DESIGN.md` §3A).
- [x] Inbox-scope chat sends each email's extracted tasks and a 300-char body snippet, so *"What tasks do I need to do?"* works on a real LLM.
- [x] Malformed LLM responses (missing `choices`/`candidates`, `null` content, non-object JSON, Gemini safety block) are handled: chat 200 with `error`, draft 502, process counts an error; no more false 404 / 500.
- [x] Prompt-injection mitigation: email text fenced as untrusted data in every real-LLM prompt; LLM markdown never renders images (closes the auto-fetch exfiltration channel).
- [x] Abuse/cost guards: optional `API_AUTH_TOKEN`, per-client `RATE_LIMIT_PER_MINUTE` (default 20), global `LLM_DAILY_CALL_BUDGET` (default 500, non-mock calls only, fails closed), `TRUST_FORWARDED_FOR`; CORS no longer falls back to `*`.
- [x] Custom Prompt Brain prompts now affect ingestion and drafts (appended as "additional user rules").
- [x] Mock chat draft no longer pastes the chat command into the email body.
- [x] Reloading the mock inbox / replace-upload keeps saved drafts linked to re-ingested emails.
- [x] UI keeps unsaved prompt and draft edits when lists refresh; **New** conversation shows an empty transcript.
- [x] Duplicate prompt key returns 409 (was 500); design doc corrected: no automatic LLM retry.
- [x] Gemini API key sent in the `x-goog-api-key` header, not the URL.
- [x] Extraction failure logs `extract_actions` and keeps the new category.
- [x] `/api/health` reports `degraded` (not 500) on DB failure; unhandled exceptions emit an `http_request_failed` JSON log line.
- [ ] Demo video (5-10 min) covering load inbox, prompt edits, processing, chat and drafts — human task, not yet recorded.

---

## 5. End-to-End Verification Scenarios

| ID | Scenario | Steps | Expected Outcome |
| :--- | :--- | :--- | :--- |
| **E2E-1** | **Load Mock Inbox & Inspect** | Click **Load Mock Inbox** in UI (or `POST /api/inbox/load-mock`). | 16 emails appear with sender, subject, timestamp; unprocessed state clearly shown. |
| **E2E-2** | **Run Ingestion Pipeline** | Click **Process Inbox** (`POST /api/inbox/process`). | Every email receives a category tag (`Important`, `Newsletter`, `Spam`, `To-Do`) and JSON action items (`task`, `deadline`) persisted in SQLite. |
| **E2E-3** | **Prompt Brain Customization Changes Behavior** | Edit Categorization Prompt (e.g., add category `Urgent-Exec` or change To-Do rule) -> Save -> Re-run Process Inbox. | Stored prompt updates in DB and subsequent categorization/extraction outputs reflect the modified prompt instructions. |
| **E2E-4** | **Email-Scoped Agent Chat** | Select a meeting-request or task-request email -> Ask *"Summarize this email"* and *"What tasks do I need to do?"*. | Agent uses email text + stored prompts and returns accurate summary & task list. |
| **E2E-5** | **Inbox-Wide Agent Chat** | Switch chat scope to **Entire Inbox** -> Ask *"Show me all urgent emails"*. | Agent filters/analyzes inbox using stored prompts and lists urgent/important emails with references. |
| **E2E-6** | **Auto-Reply Draft & Thread Context** | Select a meeting request email -> Click **Generate Reply Draft** (or ask Agent to draft a reply). | Draft includes `Subject` (`Re: ...`), polite `Body` asking for an agenda (per Auto-Reply prompt), optional follow-ups, and JSON metadata; stored with `status: "draft"`. |
| **E2E-7** | **Create, Edit & Save New Draft** | Open **New Draft**, generate or write Subject/Body, edit text, click **Save Draft**, reload page. | Draft persists across reloads in SQLite; zero emails are ever sent. |
| **E2E-8** | **LLM Error Resilience** | Simulate invalid API key / upstream LLM timeout during ingestion or chat. | Backend returns structured non-crashing error payload; UI displays graceful retryable alert without losing existing state. |
| **E2E-9** | **Independent Docker Builds** | Build `backend/Dockerfile` and `frontend/Dockerfile` separately. | Both containers start cleanly, pass healthcheck, and communicate via `NEXT_PUBLIC_API_BASE_URL`. |
