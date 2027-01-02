/**
 * Single source of truth for everything a search engine or an AI agent reads about the app:
 * page metadata, the Schema.org graph, /llms.txt, /llms-full.txt, /.well-known/agent.json,
 * robots, sitemap, manifest and the /about page. Change copy here, never in the outputs.
 */

const DEFAULT_SITE_URL = "https://email-agent.sunnygogoi.in";

/** Canonical origin with no trailing slash. NEXT_PUBLIC_SITE_URL overrides it per deploy. */
export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim() || DEFAULT_SITE_URL;
  try {
    return new URL(raw).origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export const SITE = {
  name: "Email Productivity Agent",
  /** Under 60 characters so the SERP shows it whole. */
  title: "Email Productivity Agent: prompt-driven inbox triage",
  /** 150 to 160 characters so the SERP does not cut it mid-sentence. */
  description:
    "Sort an inbox with prompts you write, pull out tasks and deadlines, ask questions across threads and draft replies you review. It never sends an email itself.",
  /** The answer capsule: what it is, how it works, what you get, in the first 60 words. */
  summary:
    "Email Productivity Agent is an open-source inbox assistant. Prompts you edit in its Prompt Brain decide how each email is categorized, which tasks and deadlines are extracted, and how replies are drafted. You can chat about one email or the whole inbox. Drafts are saved for review and never sent, and every LLM call is logged with latency and tokens.",
  category: "CommunicationApplication",
  locale: "en_US",
  language: "en",
  updated: "2027-01-02",
  repository: "https://github.com/sgogoigh/Email-Productivity-Agent",
  license: "https://github.com/sgogoigh/Email-Productivity-Agent/blob/main/LICENSE",
  languages: ["TypeScript", "Python"],
  stack: [
    "Next.js 15 (App Router)",
    "React 19",
    "FastAPI (Python 3.12)",
    "SQLAlchemy 2 Core",
    "SQLite (WAL) or PostgreSQL",
    "OpenAI, Gemini or any OpenAI-compatible model, with an offline mock engine",
  ],
  keywords: [
    "email productivity agent",
    "AI inbox triage",
    "prompt-driven email categorization",
    "action item extraction",
    "AI reply drafts",
    "human-in-the-loop email",
    "LLM observability",
  ],
} as const;

/** The portfolio hub owns the Person entity; every satellite points at the same @id. */
export const AUTHOR = {
  id: "https://sunnygogoi.in/#person",
  name: "Sunny Gogoi",
  url: "https://sunnygogoi.in",
  sameAs: ["https://github.com/sgogoigh"],
} as const;

export const FEATURES: ReadonlyArray<{ name: string; detail: string }> = [
  {
    name: "Prompt Brain",
    detail:
      "Three editable templates drive the agent: categorization, action-item extraction and reply drafting. Custom prompts are added as extra rules, and re-processing the inbox applies them at once.",
  },
  {
    name: "Categorization",
    detail:
      "Each email is sorted into the categories your prompt names, such as Important, To-Do, Newsletter or Spam, and the sidebar rack counts them.",
  },
  {
    name: "Tasks and deadlines",
    detail: "Action items come back as structured JSON (task and deadline) for every email that asks something of you.",
  },
  {
    name: "Inbox chat",
    detail:
      "Ask about the selected email or the entire inbox: summarize it, list what you need to do, or show every urgent message. Each turn is rated and timed.",
  },
  {
    name: "Reply drafts you review",
    detail:
      "Thread-aware replies with subject, body and suggested follow-ups. Drafts are stored with status draft for you to edit; nothing is ever sent automatically.",
  },
  {
    name: "Observability",
    detail:
      "Every LLM call is logged with prompt hash, tokens and latency; the Observability tab shows metrics, conversations, database health and the trace log.",
  },
  {
    name: "Guards",
    detail:
      "Optional API token, per-client rate limits on LLM routes, a daily budget for paid model calls, email text fenced as untrusted data in prompts, and no CORS wildcard.",
  },
];

export const FAQ: ReadonlyArray<{ q: string; a: string }> = [
  {
    q: "Does the agent ever send an email?",
    a: "No. Replies are saved as drafts with status draft for you to review and edit. There is no send action anywhere in the app or the API.",
  },
  {
    q: "How do I change how emails are sorted?",
    a: "Edit the categorization prompt in the Prompt Brain, save it, and re-process the inbox. Categories and action items update according to the new rules.",
  },
  {
    q: "Which language models does it support?",
    a: "OpenAI, Google Gemini, or any OpenAI-compatible endpoint. Without a key it runs a deterministic, prompt-aware mock engine, so every feature works offline.",
  },
  {
    q: "Can I try it without connecting my own mailbox?",
    a: "Yes. Load the mock inbox: 16 sample emails covering meeting requests, threads, tasks, project updates, newsletters and phishing. You can also import emails as JSON.",
  },
  {
    q: "Is it open source?",
    a: "Yes. The Next.js frontend and the FastAPI backend are on GitHub, each with its own Dockerfile, and the backend runs on SQLite or PostgreSQL.",
  },
];

/** Machine-readable endpoints, listed in llms.txt, agent.json, the sitemap and the Link header. */
export const ENDPOINTS = {
  llms: "/llms.txt",
  llmsFull: "/llms-full.txt",
  agent: "/.well-known/agent.json",
} as const;

/** The server-rendered page that carries the visible FAQ (and so the FAQPage JSON-LD). */
export const ABOUT_PATH = "/about";

/** No signed-in screens: the inbox is the app at /, backed by a separate API host. */
export const PRIVATE_PATHS: readonly string[] = [];
