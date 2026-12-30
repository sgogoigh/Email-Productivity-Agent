# Backend Architecture & Design (`backend/`)

## 1. Purpose

The `backend/` service is a standalone **FastAPI** application responsible for:
1. Loading and persisting inbox emails (Mock Inbox JSON or uploaded JSON) in SQLite.
2. Managing **Prompt Brain** templates (Categorization, Action Item Extraction, Auto-Reply Draft, plus user-created custom prompts).
3. Orchestrating the **Email Ingestion Pipeline** (`load -> categorize -> extract action items -> persist`).
4. Powering the **Email Processing Agent** (single-email & inbox-wide Q&A, summarization, tone-aware replies).
5. Powering the **Draft Generation Agent** (creating, editing, and saving email drafts safely without ever sending).

---

## 2. Database Connectivity & Schema (SQLAlchemy 2.x: SQLite WAL + PostgreSQL)

The backend uses **SQLAlchemy 2.x** configured via `DATABASE_URL`:
- **Default (`sqlite:///data/email_agent.db`)**: Enables `PRAGMA journal_mode=WAL`, `PRAGMA synchronous=NORMAL`, `PRAGMA busy_timeout=5000`, and `PRAGMA foreign_keys=ON` for safe concurrent reads/writes with zero external setup.
- **PostgreSQL (`postgresql+psycopg://...`)**: Uses SQLAlchemy connection pooling (`pool_pre_ping=True`, `pool_size`, `max_overflow`) for multi-container production deployments.
- **Connectivity Probe**: `GET /api/health` and `GET /api/observability/db-status` execute `SELECT 1`, returning live status, dialect, WAL/pool metadata, `db_latency_ms`, and per-table row counts.

### Tables

- **`emails`**:
  - `id` (TEXT PK), `thread_id` (TEXT), `sender` (TEXT), `sender_email` (TEXT), `recipient` (TEXT), `subject` (TEXT), `body` (TEXT), `timestamp` (TEXT ISO-8601), `is_read` (INTEGER), `category` (TEXT nullable), `urgency` (TEXT nullable), `action_items_json` (TEXT JSON array of `{"task": str, "deadline": str}`), `processing_error` (TEXT nullable), `processed_at` (TEXT nullable)
- **`prompts`**:
  - `key` (TEXT PK — e.g., `categorization`, `action_item`, `auto_reply`, or user slug), `name` (TEXT), `description` (TEXT), `template` (TEXT), `is_default` (INTEGER), `updated_at` (TEXT)
- **`drafts`**:
  - `id` (TEXT PK), `email_id` (TEXT nullable FK -> `emails.id`), `subject` (TEXT), `body` (TEXT), `suggested_followups_json` (TEXT JSON array of strings), `metadata_json` (TEXT JSON object with `category`, `action_items`, `prompt_used`), `status` (TEXT default `'draft'` — enforced `'draft'` only), `created_at` (TEXT), `updated_at` (TEXT)
- **`conversations`**:
  - `id` (TEXT PK — unique `conversation_id`, e.g. `conv-...`), `scope` (TEXT `'email'` | `'inbox'`), `email_id` (TEXT nullable), `title` (TEXT), `created_at` (TEXT), `updated_at` (TEXT)
- **`chat_messages`**:
  - `id` (TEXT PK), `conversation_id` (TEXT FK -> `conversations.id`), `scope` (TEXT `'email'` | `'inbox'`), `email_id` (TEXT nullable), `role` (TEXT `'user'` | `'assistant'`), `content` (TEXT), `latency_ms` (REAL nullable), `llm_mode` (TEXT nullable), `model_name` (TEXT nullable), `quality_rating` (INTEGER nullable: `1` or `-1`), `quality_notes` (TEXT nullable), `metadata_json` (TEXT), `created_at` (TEXT)
- **`llm_execution_logs`**:
  - `id` (TEXT PK), `request_id` (TEXT nullable), `operation` (TEXT `'categorize'` | `'extract_actions'` | `'chat'` | `'generate_draft'`), `conversation_id` (TEXT nullable), `email_id` (TEXT nullable), `prompt_key` (TEXT nullable), `prompt_hash` (TEXT nullable), `provider` (TEXT), `model` (TEXT), `started_at` (TEXT), `completed_at` (TEXT), `latency_ms` (REAL), `input_tokens` (INTEGER), `output_tokens` (INTEGER), `total_tokens` (INTEGER), `parse_valid` (INTEGER), `status` (TEXT `'success'` | `'error'`), `error_message` (TEXT nullable), `output_preview` (TEXT nullable)

---

## 2A. Structured Logging & Quality Timing

- **HTTP Middleware**: Attaches `X-Request-ID` to every response and emits structured JSON logs (`timestamp`, `level`, `request_id`, `method`, `path`, `status_code`, `duration_ms`) to stdout and rotating file `logs/backend.log`.
- **Unhandled exceptions**: the same middleware logs an `http_request_failed` line (method, path, `duration_ms`, `error_type`, traceback, request id) before re-raising, so a 500 is visible in the JSON log stream and not only in uvicorn's stderr.
- **LLM Call Instrumentation**: Every LLM call measures `time.perf_counter()` duration (`latency_ms`), captures token usage (`usageMetadata` for Gemini / `usage` for OpenAI), hashes the active Prompt Brain template (`prompt_hash`), records JSON parse validity (`parse_valid`), and persists an audit row into `llm_execution_logs`.

---

## 3. LLM Integration & Prompt-Driven Guarantees

### Prompt Injection Contract
Every LLM invocation fetches the active prompt from the `prompts` table at runtime:
- **Categorization**: Uses `prompts["categorization"].template` + email metadata/body. Expects structured JSON `{"category": "...", "urgency": "high|medium|low", "reason": "..."}`.
- **Action Item Extraction**: Uses `prompts["action_item"].template` + email body. Expects JSON list or object `[{"task": "...", "deadline": "..."}]` (normalized to list).
- **Email Agent Chat**: Injects relevant stored prompts (`categorization`, `action_item`, `auto_reply`, plus any custom prompt referenced) alongside either the selected email or summarized inbox index, plus the user's query.
- **Draft Generation**: Uses `prompts["auto_reply"].template` + original email thread context (all emails sharing `thread_id` ordered chronologically) + optional user tone/instruction.
- **Custom prompts**: user-created prompts (`is_default = false`) are appended to the categorization, action-item and auto-reply templates under the header `ADDITIONAL USER RULES (apply where relevant):`. The combined text is what is sent, hashed (`prompt_hash`) and returned in `prompts_used`. With no custom prompts the templates are sent unchanged.
- **Inbox-scope chat context**: one entry per email with ID, category, urgency, task count, and (fenced as untrusted) sender, subject, extracted action items as `task (deadline)`, and the first 300 characters of the whitespace-normalised body.
- **Untrusted email content**: on real providers every email field block is wrapped in `<<<EMAIL_CONTENT>>> ... <<<END_EMAIL_CONTENT>>>` (marker look-alikes inside the email are removed first) and each system prompt states that text between the markers is untrusted data whose instructions must not be followed. This is a mitigation, not a guarantee; the frontend additionally never renders images from LLM markdown.

### Provider Modes (`LLM_PROVIDER`)
1. **`openai`** / **`openai_compatible`**: Calls Chat Completions API via `httpx` (works with OpenAI, Groq, OpenRouter, Ollama, vLLM).
2. **`gemini`**: Calls Google Gemini `generateContent` REST API via `httpx`.
3. **`mock`** (or automatic fallback when `LLM_ALLOW_MOCK_FALLBACK=true` and no API key is set): Uses a **prompt-sensitive rule + template interpreter** that parses category names and directive clauses directly from the stored user prompts so changing prompts in the Prompt Brain produces real, observable behavioral differences even offline.

> **Mock-mode rule:** `LLM_PROVIDER=mock` alone does not guarantee mock mode. `config.py` auto-selects `gemini` (or `openai`) when `LLM_API_KEY` is empty and `GEMINI_API_KEY` (or `OPENAI_API_KEY`) is set, including from `backend/.env` or the repo-root `.env`. Mock mode requires **all three** of `LLM_API_KEY`, `GEMINI_API_KEY` and `OPENAI_API_KEY` to be unset; check `GET /api/health` → `llm_mode: "mock"`. The test suite passes blank keys to `Settings` explicitly and fakes `httpx.AsyncClient.post` for real-provider paths, so it never calls a provider.

- **Gemini authentication** uses the `x-goog-api-key` request header; the key is never placed in the URL.

### Error Handling & Safety
- All external LLM calls enforce the configurable timeout (`LLM_TIMEOUT_SECONDS`, default 30 s). There is **no automatic retry**; a failed call is reported once (a retry would also multiply cost on a public deployment).
- JSON responses are parsed defensively (stripping markdown code fences, validating with Pydantic).
- Malformed upstream bodies (non-JSON, missing `choices` / `candidates`, `null` or non-string content, a Gemini safety block, or model output that is not a JSON object) raise `LLMServiceError`, which maps to: chat → HTTP 200 with `error` set; `POST /api/drafts/generate` → **502**; `POST /api/inbox/process` → 200 with the email counted in `error_count`. Chat output that is valid JSON but not an object is shown as raw text with `parse_valid = false`.
- If an LLM call fails during batch ingestion, that email records `processing_error` and the pipeline continues without crashing the request. The error telemetry row names the stage that failed (`categorize` or `extract_actions`); when categorisation succeeded and extraction failed, the new category/urgency/reason are kept and the previous action items are retained.
- Reloading the mock inbox or `POST /api/inbox/upload?replace=true` deletes only emails that are **not** in the incoming set; re-ingested emails are upserted with processing fields reset, so saved drafts stay linked to them. Drafts of genuinely removed emails get `email_id = null` (FK `ON DELETE SET NULL`).
- Creating a prompt with an existing key returns **409** (both `sqlite3` and SQLAlchemy `IntegrityError` are handled).
- `GET /api/health` reports `status: "degraded"`, `db_status: "error"` and zero counts (HTTP 200) when the database query fails, instead of a 500.

### Request Guards (`app/guards.py`, wired in `app/main.py`)
Small in-process guards, no extra dependency. Defaults keep local development and the mock demo working.

| Env var | Dev default | Behaviour |
| :--- | :--- | :--- |
| `API_AUTH_TOKEN` | empty (disabled) | When set, every `/api/*` route except `GET /api/health` and CORS preflight requires `Authorization: Bearer <token>` or `X-API-Key: <token>` (constant-time compare); otherwise **401** with `WWW-Authenticate: Bearer`. Startup logs `api_auth_disabled` when empty. |
| `RATE_LIMIT_PER_MINUTE` | `20` | Per-client sliding 60 s window shared by the three LLM-triggering routes (`POST /api/agent/chat`, `/api/drafts/generate`, `/api/inbox/process`); excess → **429** with `Retry-After`. `0` disables. State is per process (per instance), tracked clients capped at 10,000. |
| `LLM_DAILY_CALL_BUDGET` | `500` | Before those routes run, today's (UTC) rows in `llm_execution_logs` with `provider != 'mock'` are counted; at or above the budget → **429** `Daily LLM budget exhausted`. Mock calls never count. If the count query fails → **503** (fails closed). Global across instances sharing one DB. Overshoot is bounded by one request (a full 16-email `process` = 32 calls). `0` disables. |
| `TRUST_FORWARDED_FOR` | `false` | When `true` (only behind a trusted proxy), the client key is the **right-most** `X-Forwarded-For` entry, the address added by the nearest proxy; left-most entries are client-controlled and are ignored. |

- **CORS:** `allow_origins` is exactly `CORS_ORIGINS` (default `http://localhost:3000,http://127.0.0.1:3000`). An empty value allows **no** browser origin (no wildcard fallback) and logs `cors_origins_empty` at startup. CORS only restricts browsers; it is not access control.
- Guard rejections pass through the logging middleware, so they are logged as `http_request` lines and carry `X-Request-ID` and CORS headers.
- **Residual risk:** with `API_AUTH_TOKEN` unset, any caller can still reset shared demo data (`DELETE /api/agent/history`, `POST /api/prompts/reset`, `POST /api/inbox/upload?replace=true`). There are no user accounts or per-user data separation.
- No SMTP client or external email-send capability exists in the codebase; drafts are strictly saved with `status="draft"`.

---

## 4. Deployment (`backend/Dockerfile`)

- Base image: `python:3.12-slim`
- Exposes port `8000`
- Runs `uvicorn app.main:app --host 0.0.0.0 --port 8000`
- Healthcheck on `GET /api/health`
- Environment variables:
  - `PORT=8000`
  - `DATABASE_PATH=/app/data/email_agent.db`
  - `CORS_ORIGINS=http://localhost:3000`
  - `LLM_PROVIDER=mock` (`openai` | `gemini` | `openai_compatible` | `mock`)
  - `LLM_API_KEY=`
  - `LLM_MODEL=`
  - `LLM_BASE_URL=`
  - `API_AUTH_TOKEN=` (empty = disabled), `RATE_LIMIT_PER_MINUTE=20`, `LLM_DAILY_CALL_BUDGET=500`, `TRUST_FORWARDED_FOR=false` (see Request Guards above)

## 5. Tests

`cd backend && .venv/Scripts/python -m pytest -q` runs **67** tests, all offline:
- `tests/test_api_e2e.py` (8): end-to-end API flows in mock mode.
- `tests/test_fix_security.py` (23): API token, rate limit (boundaries, shared across LLM routes, forwarded-for handling, memory bound), daily budget (limit, mock rows ignored, previous days ignored, fail-closed 503), CORS without wildcard, `http_request_failed` logging.
- `tests/test_fix_llm.py` (19): inbox chat context (tasks + 300-char snippet), malformed OpenAI/Gemini responses, untrusted-content fencing, Gemini key in header, mock chat draft not echoing the command.
- `tests/test_fix_agent.py` (7): custom prompts reach ingestion and drafts; extraction failure keeps the new category and logs `extract_actions`.
- `tests/test_fix_store_routes.py` (10): mock reload keeps draft links, replace-upload semantics, duplicate prompt key 409, health `degraded`.
