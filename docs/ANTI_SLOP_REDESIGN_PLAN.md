# Email Productivity Agent: anti-slop redesign plan ("Obsidian Instrument")

Status: plan only, nothing in `frontend/` changed yet. Written 2027-01-02. Supersedes `docs/DESIGN_REVAMP_PLAN.md` ("Aurora Night").
Mockup: `docs/mockups/anti-slop/mockup.html`. Renders: `antislop-inbox.png`, `antislop-drafts.png`, `antislop-observability.png` in the same folder.
Sources: the Design Artifacts folder (`.agents/skills/anti-slop-design`, `repos/anti-slop/hallmark`, `repos/anti-slop/unslop`, `repos/agent-ui/*`, `repos/charts-analytics/bklit-ui`, `repos/visuals-motion/hairline`).

## 1. Direction lock

| Axis | Locked choice | What it means on screen |
|---|---|---|
| Name | Keep "Email Productivity Agent" for now. Candidates: **Nightsort** (recommended), **Sortroom**, **Frankline**. Each needs a trademark and domain check. Avoid Postmark, Superhuman, Hey, Spark and Front. Pigeonhole is ruled out because Pigeonhole Live exists. | The working name wraps to two lines in the 232px sidebar (visible in the renders). A one-word name fixes that without any layout change. |
| Offer | Sort the inbox with your own prompts, summarize threads, and draft replies you approve before they are saved. Nothing is ever sent. | First-load primary: **Load mock inbox**. Before the first sort: **Sort 16 emails**. After that, each view's primary names its job: **Draft reply**, **Save draft**, **Save prompt**. |
| Character | Nocturnal, exact, instrument-grade. | Figures in mono, past-tense receipts, no adjectives in the UI. |
| World | A night-shift mail sorting room: pigeonhole racks, franking marks. | A 3×2 pigeonhole mark with one lit cell. A category "rack" in the sidebar. A franking line under each sorted email ("Sorted 09:41:07, 2 calls, 1.10 s, 812 tokens"). Empty state: an empty rack. |
| Palette | Obsidian Instrument, dark by default. Amber `#E5A93B` is the single accent at 5% of the viewport or less. Light mode uses the palette's light values. | No lime, teal, violet or gradients. Categories are quiet text. |
| Type | IBM Plex Sans plus IBM Plex Mono via `next/font/google`. No display serif. | Mono only for figures, times, IDs, hashes, operation names and code. |
| Evidence | Compact tool-call rows, with reasoning, trace and JSON behind expanders. The drafted reply is an approvable card. Observability: 4 KPIs with real baselines, one primary chart, one ranked list. | See §5. |
| Nav | Sidebar with 4 destinations: Inbox, Drafts, Prompt brain, Observability. Agent chat opens as a drawer. | Replaces IconRail plus TabStrip (currently two navs for the same four places). |

## 2. Baseline

Command: `node <hallmark>/scripts/sloplint.mjs frontend/src --scope app`. Result: **29 FAIL, 16 REFLEX, 9 WARN across 13 files.**

Worst tells (file:line):
- `globals.css:31-39`: tokens under `html.dark`. Sloplint does not treat that as a token block, so 15 gate-48 FAILs follow, including the teal-to-violet gradient and glow on `.btn-primary` (`:155-160`) and `busy-pulse` (`:189`).
- `globals.css:93-94` `.kicker`: tracked uppercase mono as label voice (gates 67 and 64). The same voice appears in `ObservabilityPanel.tsx:99,107,115,200`, `EmailAgentChat.tsx:215` ("YOU"/"AGENT") and `PromptBrainPanel.tsx:263` ("Core").
- `Shell.tsx:31,35`: a conic-gradient logo with glow plus hard-coded hex colours (gates 29 and 48).
- `InboxViewer.tsx:253,295`: hex text colour, and a "From · to" eyebrow (gate 54). The "✦ Agent brief" gradient box has no evidence behind it.
- `ObservabilityPanel.tsx:185`: `transition-all`. Also `:73`, the long button "Ping DB & Refresh Metrics" (gate 49).
- `page.tsx:449`: two filled buttons side by side (F4). `page.tsx:392-400`: greeting headline with an italic serif teal word.
- `globals.css:107,125,128,152`: raw padding values off the scale (24b). No `:active` states anywhere (26b).

Four-line read: this is the generic "AI dashboard" kit. Aurora SVG backdrops, glass cards, gradient CTAs, rainbow category pills, uppercase mono kickers and a greeting headline. Nothing on screen says "mail", and nothing shows what the agent actually did. The one useful idea, agent output next to the email, is buried in a gradient box.

## 3. The 20 rules, before and after

| Pass | # | Before | After |
|---|---|---|---|
| A | 1 | Generated aurora SVG backgrounds (`public/backgrounds/aurora-*.svg`) | No images. The mark and the empty rack are CSS or inline SVG. Optional Hairline "Lockers" figure (open decision 3). |
| A | 2 | Teal-to-violet gradient on the primary button, conic logo, gradient stat bars | Solid amber fill with dark ink. No gradients anywhere. |
| A | 5 | Aurora bleeds behind glass panels | Flat surfaces on a 4-step ramp (deep, page, card, raised). |
| A | 8 | Teal, violet, coral, amber, sky and lime used as accents | Amber only: primary button, focus ring, active-nav bar, p95 line, unread dot. Measured amber pixels in the renders: inbox 0.46%, drafts 0.50%, observability 0.18%. |
| A | 11 | Translucent ink, glass text | Three solid ink roles with measured ratios (§4). |
| B | 3 | IconRail and TabStrip both navigate to the same 4 places | One sidebar with 4 entries plus counts. |
| B | 6 | "Core" badge, live-dot glow, "Safe Storage Mode" badge | Built-in prompts marked "Built-in" in muted text. The live dot becomes the text "live" with a real ping time. |
| B | 7 | Coloured icons on every prompt and card, Sparkles on CTAs | Icons only in nav (lucide, 16px, ink-secondary) and on toolbar buttons that have no room for a label. |
| B | 9 | "Load mock inbox" plus filled "Process inbox" side by side | One filled button per view. The others are quiet. |
| B | 10 | "Inbox & Agent", "Email Agent Copilot" | Offer line in the empty state. Views named for their jobs. |
| C | 4 | Glass card inside glass panel inside page | List pane and reading pane separated by a single hairline. Cards only for the suggested reply and KPIs. |
| C | 13 | Stat tiles, greeting and buttons on different baselines | A 4px grid. Pane headers share one 56px baseline. |
| C | 14 | `llm_mode` and `db` tags in the header, "Safe Storage Mode" | Model and DB shown once, in the sidebar footer, as facts ("gemini-2.0-flash live", "SQLite ping 4 ms"). |
| C | 17 | Chat sits next to DraftsStudio on the Drafts tab, and separately in a drawer | One drawer, docked on Drafts and overlaid on Inbox. |
| C | 19 | Full trace-log table always visible, JSON dumped inline | Tool rows collapsed by default. Reasoning, prompt, raw JSON and trace open on demand via `<details>`. |
| D | 12 | Geist, Geist Mono and Newsreader italic; 9 sizes | Plex Sans and Plex Mono, 7 sizes, 3 weights. |
| D | 15 | "Analyzing with Prompt Brain...", "Telemetry, Quality & System Health" | "Reading 1 email with 2 prompts", then "Read 1 email with 2 prompts, 1.38 s". |
| D | 16 | StatsRow "Processed / Important / Extracted Tasks / Drafts ready" as percentages of nothing | Sidebar rack counts, plus Observability KPIs with baselines ("p95 2.18 s, avg 1.19 s across 58 calls"). |
| D | 18 | "✦ Agent brief" with no source | Tool rows carry latency, tokens and prompt hash. The franking line sits under the subject. |
| D | 20 | Sample company `acme-corp.io` | Fictional domain in the mockup. Backend data change is open decision 4. |
| E | — | `transition-all`, busy-pulse, glows, no reduced-motion handling | One easing curve at 120 or 200 ms on opacity, transform and colour only. `prefers-reduced-motion` removes movement. Visible amber focus ring. `:active` states added. |

## 4. Tokens

Live in `globals.css` under `:root` (dark, default) and `[data-theme="light"]`. The theme script sets **both** `data-theme` and the `dark` class, so Tailwind `dark:` and the existing tests keep working. Tokens keyed on `html.dark` fail sloplint gate 48.

| Role | Dark | Light | Tailwind name |
|---|---|---|---|
| surface deep / page / card / raised | `#090B0E` `#0E1116` `#141920` `#1D242E` | `#E9EDF1` `#F3F5F7` `#FCFDFE` `#E7EBF0` | `surface-deep`, `surface-page`, `surface-card`, `surface-raised` |
| ink primary | `#ECEFF4` | `#101419` | `ink` (name kept) |
| ink secondary | `#9AA3B2` | `#495260` | `ink-2` |
| ink muted | `#8690A2` (palette `#747E8F` fails) | `#5F6979` (palette `#6B7585` fails) | `ink-3` |
| hairline / strong | ink at 8% / 14% | ink at 9% / 16% | `line`, `line-2` |
| field edge (3:1 non-text) | `#646E7F` | `#7F8896` | `edge` |
| accent / hover / ink on accent | `#E5A93B` / `#F0B74D` / `#111315` | same fill and ink | `accent`, `accent-hover`, `accent-ink` |
| accent as text or focus ring | `#E5A93B` | `#8A5A0C` | `accent-text`, ring `focus` |
| positive / negative | `#4CC38A` / `#EF6B6E` | `#16794C` / `#B42A23` | `positive`, `negative` |

Measured WCAG ratios (`contrast.mjs` in the scratchpad; each ratio is against deep / page / card / raised):
- Dark, ink primary: 17.09 / 16.41 / 15.31 / 13.56.
- Dark, ink secondary: 7.75 / 7.43 / 6.94 / 6.14.
- Dark, ink muted `#8690A2`: 6.12 / 5.88 / 5.48 / 4.85.
- Dark, accent-ink on amber: 8.93. Amber on page, card and raised: 9.07 / 8.46 / 7.49. Positive on card: 7.97. Negative on card: 5.88 (Radix `#E5484D` is only 4.51, so it is rejected). Edge on card and raised: 3.43 / 3.03.
- Light, ink primary: 15.71 / 16.91 / 18.48 / 15.44.
- Light, ink secondary: 6.71 / 7.23 / 7.90 / 6.60.
- Light, ink muted `#5F6979`: 4.72 / 5.08 / 5.55 / 4.64.
- Light, accent text `#8A5A0C` on page, card and raised: 5.42 / 5.92 / 4.94. Amber as a ring on the light page is only 1.91, which is why `focus` switches colour. Positive on page and raised: 4.96 / 4.53. Negative on page and card: 5.83 / 6.37. Edge on card and page: 3.58 / 3.28.

Other decisions:
- **Light accent.** The palette lists `#C84314` (vermilion) as the light accent. That moves the hue between modes, which Hallmark `dark-mode.md` forbids. The plan keeps the amber fill in both modes and adds `accent-text` for amber as text in light mode.
- **Categories.** Plain text in ink-secondary. "Important" is set at weight 500 in ink. "Urgent" uses `negative`. Spam and Unprocessed use ink-3. No pills, dots or colours: decorative dots trip gate 63, and rainbow pills were the old tell.
- **Spacing.** 4px base: `space-1..12` = 4, 8, 12, 16, 20, 24, 32, 40, 48.
- **Radii** (concentric: inner = outer minus padding): xs 4 (tags, kbd), sm 6 (buttons, inputs), md 8 (tool rows, menus), lg 12 (cards, drawer panel), xl 16 (modal).
- **Motion.** One curve, `--ease-out: cubic-bezier(0.22,1,0.36,1)`, at 120 ms (hover, press) or 200 ms (drawer, expander).
- **Type scale.** 12 meta / 13 small / 14 body / 15 reading / 20 title / 24 subject / 32 figure. Weights 400, 500 and 600. Tabular numerals on every figure.
- **Tailwind.** Remove `teal`, `violet`, `coral`, `amber` (as a colour), `sky`, `lime`, `glass`, `field`, `base`, `backdropBlur.glass`, `fontFamily.newsreader` and `radius.panel`. Fonts become `sans: var(--font-plex-sans)` and `mono: var(--font-plex-mono)`.

## 5. Screens and states

**Shell.** A 232px sidebar containing:
- The mark and wordmark.
- Nav: Inbox 16, Drafts 3, Prompt brain 3, Observability. The active item uses the raised surface plus a 2px accent-text inset bar and `aria-current="page"`.
- The category rack: All, Important, To-Do, Newsletter, Spam, Unprocessed, with counts. It filters the list, and its active state is text weight only.
- A footer with model, DB ping and the theme toggle.

Below 1024px the sidebar collapses to a top bar with a menu sheet. The agent drawer is 400px: overlaid on Inbox, docked on Drafts.

**Inbox** (mockup `#inbox`). A 384px list pane and a reading pane.
- List row: unread dot (accent, the only dot on the page), sender, mono time, subject with a one-line preview, category as text.
- Reading pane: subject, then a byline. Quiet "Summarize" and primary "Draft reply D".
- Agent block: tool rows "Sorted as Important, urgency high 612 ms" and "Extracted 2 tasks 488 ms". The second opens to a task checklist, which keeps "Confirm Thursday slot" as text.
- Then the franking line, the body, and the ask bar (kept).

| State | Treatment |
|---|---|
| Empty (first load) | An empty rack drawn in hairline strokes. "Sort the inbox with your own prompts, then draft replies you approve. Nothing is sent." Primary: **Load mock inbox**. |
| Loaded, not sorted | "16 emails, none sorted." Primary: **Sort 16 emails**. Rows show "Unprocessed". |
| Sorting | Run row "Sorting 7 of 16" with a determinate count from the stream. No shimmer. Rows update as results land. |
| Sorted | Run row "Sorted 15 of 16, 6 to reply, 1 failed, 11.4 s". Its expander lists each call. "Re-sort R" turns quiet. |
| Error | Inline `role="alert"` naming the operation and the fix ("categorize timed out after 30 s on email-008. Retry"). |
| No selection | "Pick an email, or press J." |

**Drafts and approval** (mockup `#drafts`). A 256px draft list headed "3 saved, none sent".
- Editor: To and Subject fields, a provenance tool row "Drafted from the thread, answers both tasks 1.42 s", the body, and a line diff "Your edits since the last save +2 −1".
- Footer: "Nothing is sent from here", Delete (quiet), Copy to mail client, **Save draft S**.
- The drawer shows the suggested-reply card: "Not saved yet", then "Save and edit" (quiet) and **Save as draft**.

States:
- Empty: "No drafts yet. Open an email and press D."
- Saving: button label "Saving" with the button disabled.
- Saved: "Saved 10:34, not sent". Shown only after the PUT resolves (gate 70).
- Unsaved edits: diff disclosure visible, plus a `beforeunload` guard.
- Delete: inline confirmation, then a toast with Undo, since delete has no backend trash.

**Prompt brain** (not mocked, same grammar):
- Left, the list of prompts (name, "Built-in" in muted text, last edited).
- Right, a template editor in mono at 14px. Its aria-label `${name} template` is kept.
- Footer: "Unsaved edits" note, Reset defaults (quiet), **Save prompt**.
- After a save: a quiet button "Re-sort inbox with these prompts" and a preview tool row showing the prompt hash change (`3f9a21c → 8d04e11`).

**Observability** (mockup `#observability`).
- Header sentence: "58 LLM calls since 09:12 today on gemini-2.0-flash. SQLite in WAL mode, 6 tables." with a quiet Refresh button.
- KPIs, each with a baseline:
  - p95 2.18 s (avg 1.19 s across 58 calls).
  - 98.3% succeeded (1 of 58 failed, a categorize timeout).
  - 38,320 tokens (661 per call).
  - 82% rated helpful (9 of 11).
- Primary chart: latency per call, in order, with a p95 reference line, the timeout as one negative point, and phase labels. It has a "View as table" toggle.
- Ranked list: slowest operations by p95.
- Tabs: Calls / Conversations. Filter by operation and status. The "Open" button is kept.

States:
- No calls: "No LLM calls yet. Sort the inbox to see latency here."
- DB down: header sentence turns negative with the error, and KPIs show "—".

## 6. Component sourcing (artifact files read) and dependencies

| Need | Pattern source (read) | How it lands here |
|---|---|---|
| Tool-call row | `repos/agent-ui/21st-agent-elements/lib/agent-ui/components/tools/tool-row-base.tsx`, `tool-group.tsx`, `thinking-tool.tsx`; `repos/agent-ui/prompt-kit/components/prompt-kit/tool.tsx` | `ToolRow.tsx` on native `<details>`. Drops `@base-ui` Collapsible, TextShimmer and `transition-all`. Group summary counts come from `tool-group.tsx`. |
| Trace verbs | `repos/agent-ui/kokonutui/components/kokonutui/ai-tool-approval.tsx` (TraceLine) | Present tense while running, past tense when done ("Reading" / "Read", "Saving" / "Saved", "Failed"). No `motion`. |
| Approval card | the same kokonutui file (ApprovalCard); `tool-approval-footer.tsx` | `SuggestedReplyCard` inside `EmailAgentChat.tsx`. Its decision state maps to real saves only. |
| Reasoning expander | `repos/agent-ui/prompt-kit/components/prompt-kit/reasoning.tsx`, `source.tsx` | `<details>` with a max height. Sources become referenced email IDs that link to the email. |
| Composer | `repos/agent-ui/prompt-kit/components/prompt-kit/prompt-input.tsx`, `21st-agent-elements/.../input-bar.tsx` | Autosizing textarea up to 240px. Enter sends, Shift+Enter adds a new line. |
| Line diff | `21st-agent-elements/.../tools/edit-tool.tsx` (uses `@pierre/diffs`) | A local LCS line diff in `lib/diff.ts` of about 40 lines. No dependency. |
| Chart | `repos/charts-analytics/bklit-ui/packages/ui/src/charts/bar-chart.tsx` (uses motion and d3), `chart-accessibility.tsx` | A hand-written SVG `LatencyChart.tsx`, plus bklit's pattern of a hidden data table and a "View as table" toggle. |
| Empty rack figure | `repos/visuals-motion/hairline/packages/hairline/src/figures/lockers.ts`, README | Inline SVG by default. Installing Hairline is open decision 3. |

**Zero new npm dependencies.** Everything above is built on React, lucide-react and `next/font` (already present). `motion`, `d3`, `@base-ui`, `@pierre/diffs` and Hairline are not installed.

## 7. What is kept, and copy changes

Kept as is:
- The API client, types, data flow, and drawer focus management.
- Security behaviour: `MarkdownContent` still disallows `img`, and API auth is untouched.
- Theme toggle wiring (localStorage `theme`, the `dark` class, and the "Switch to light mode" / "Switch to dark mode" labels).
- Test strings that survive unchanged: "Summarize this email", "Rate response helpful", "Reply tone", "Ask the agent about this email", "Ask", "Close chat" (focus), "Open agent chat", complementary "Agent chat", title "Start a fresh conversation ID", aria-labels `${name} template`, `/^Open$/i`, `role="alert"`, "Confirm Thursday slot", "conv-abc123", "Summary:" as `strong`, "Q4 Roadmap" as `code`, the display value "Re: Meeting Request: Q4 Roadmap".
- Case-only changes that still match their regexes: "Save Draft" to "Save draft", "Save Prompt" to "Save prompt", "Reset Defaults" to "Reset defaults", "Prompt Brain" to "Prompt brain".

| Before | After | Test that must change |
|---|---|---|
| "Inbox & Agent" (rail + tab) | "Inbox" | `shell.test.tsx` `/Inbox & Agent/i`, TabStrip "Inbox & Agent 24" (TabStrip retired) |
| "Drafts Studio" | "Drafts" | `shell.test.tsx`, `app.test.tsx` `/Drafts Studio/i` → `/^Drafts/` |
| "Observability & DB" | "Observability" | `shell.test.tsx`, `app.test.tsx` → `/^Observability/` |
| "Drafts · Safe Storage Mode" | "Drafts" + "3 saved, none sent" | `app.test.tsx` `/Safe Storage Mode/i` → `/saved, none sent/` |
| "Database Connectivity" card | header sentence + sidebar "SQLite ping 4 ms" | `app.test.tsx` → `/SQLite ping/` |
| "Email Agent Copilot" | drawer heading "Agent" | `app.test.tsx` → heading `Agent` |
| StatsRow (Processed, Important, Extracted Tasks, Drafts ready) | rack counts + "Extracted 2 tasks" tool row | `app.test.tsx` "Extracted Tasks"; `shell.test.tsx` StatsRow block ("75% of 8", "not sent", "0% of 0") → rack count tests |
| CategoryBadge `pill-*` classes | text-only categories; Urgent `text-negative` | `shell.test.tsx` CategoryBadge block rewritten |
| Greeting + italic serif word | "Inbox" title + "16 emails, 6 to reply" | none |
| "Process inbox" (Sparkles) | "Sort 16 emails" / quiet "Re-sort" | none |
| "✦ Agent brief" | tool rows | none |
| "Generate Reply Draft" | "Draft reply" | none |
| "YOU" / "AGENT" | no label; the user bubble is right-aligned | none |
| "Analyzing with Prompt Brain..." | "Reading 1 email with 2 prompts" | none |
| "Draft Ready" / "Save as Draft (Not Sent)" | "Suggested reply", "Not saved yet" / "Save as draft" + "Save and edit" | none |
| "New Draft", "Generate with Auto-Reply Prompt", "Create Blank Draft" | "New draft", "Draft with auto_reply", "Blank draft" | none |
| lime "Saved as a draft" | "Saved 10:34, not sent" | none |
| "Re-Process Inbox with Current Prompts", "New Prompt", "Core" | "Re-sort inbox with these prompts", "New prompt", "Built-in" | none |
| "Telemetry, Quality & System Health", "Ping DB & Refresh Metrics" | "Observability", "Refresh" | none |
| placeholder `maya.lin@acme-corp.io` | `name@example.com` | none |

Also rewritten wholesale: `design_guard.test.ts` (asserts Geist, Newsreader, aurora) and `contrast.test.ts` (aurora backdrops, gradient label). Unchanged: `chat_drawer.test.tsx`, `fix_state.test.tsx`, `fix_api_auth.test.ts`, `fix_markdown.test.tsx`.

## 8. Files

Edit:
- `frontend/src/app/globals.css` (rewrite), `layout.tsx` (Plex fonts, theme script sets `data-theme`), `page.tsx`.
- `frontend/tailwind.config.ts`.
- `frontend/src/components/`: `Shell.tsx` (Sidebar replaces IconRail and TabStrip), `ui.tsx` (Glass, Kicker and Pill replaced by Panel, Tag and Kbd), `CategoryBadge.tsx`, `InboxViewer.tsx`, `EmailAgentChat.tsx`, `DraftsStudio.tsx`, `PromptBrainPanel.tsx`, `ObservabilityPanel.tsx`, `MarkdownContent.tsx` (link and code colours).
- `frontend/tests/`: `app.test.tsx`, `shell.test.tsx`, `design_guard.test.ts`, `contrast.test.ts`.
- `frontend/docs/FRONTEND_DESIGN.md` (point to this plan).

Create:
- `frontend/src/components/ToolRow.tsx`, `LatencyChart.tsx`, `LineDiff.tsx`.
- `frontend/src/lib/diff.ts`, `lib/shortcuts.ts`.
- `frontend/src/app/error.tsx`, `not-found.tsx`, `icon.svg`, `opengraph-image.tsx`.
- `frontend/tests/tokens.test.ts`, `tool_row.test.tsx`, `diff.test.ts`.

Retire (listed for the user to approve, not deleted by this plan):
- `frontend/public/backgrounds/aurora-dawn.svg`, `aurora-night.svg`.
- `frontend/src/components/StatsRow.tsx`.
- `docs/mockups/assets/aurora-night.svg`, `docs/mockups/revamp-mockup.html`, `revamp-inbox.png`, `revamp-agent.png`, `docs/mockups/implemented/*.png` (18 files).
- `docs/DESIGN_REVAMP_PLAN.md` (now marked superseded).

## 9. Verification

- **Sloplint.** Target 0 FAIL on `frontend/src --scope app`, down from 29. REFLEX items each get fixed or a written reason. Mockup today: `sloplint --scope page` gives **0 FAIL, 0 REFLEX, 0 WARN**. Its first CSS line carries the Hallmark stamp, because gate 20 requires one.
- **New design guard** (`design_guard.test.ts`) parses `globals.css` and the config, and asserts:
  - No `gradient(`, `backdrop-filter`, `transition: all` or `transition-all`.
  - No Geist or Newsreader, and Plex loaded via `next/font`.
  - Exactly one accent hue across both modes.
  - No `#fff` or `#000`.
  - Every spacing utility on the 4px scale.
  - No `uppercase` + `tracking-*` pairs in `src/`.
  - One easing curve.
  - A `prefers-reduced-motion` block is present.
- **Contrast** (`contrast.test.ts`) computes WCAG ratios from the token file itself: 3 inks times 4 surfaces in both modes, at least 4.5 (muted at least 4.5 on card and page); focus and edge at least 3; accent-ink on accent at least 4.5.
- **Tokens** (`tokens.test.ts`): every Tailwind colour name resolves to a CSS variable present in both `:root` and `[data-theme="light"]`.
- **Behaviour**: the full vitest suite, `tsc --noEmit`, `next lint`, `next build`.
- **Render.** Before and after PNGs at 1440×900 and 390×844, dark and light, for all four views. Captured from `next start` into a scratch folder (not the repo), then compared against the mockup. Amber coverage is measured at 5% or less per render.
- **Swap test.** Replace the name and the mark with a competitor's. If the screen still reads as theirs, the world is not doing its job. Today's mockup passes on the rack, the franking line and the "none sent" receipts.

### Result (implementation, phases 1 to 6)

- **Sloplint** `frontend/src --scope app`: 29 FAIL, 16 REFLEX, 9 WARN before; **0 FAIL, 0 REFLEX, 2 WARN** after. The two WARNs are kept on purpose:
  - Gate 49, "Re-sort inbox with these prompts" without nowrap (`PromptBrainPanel.tsx`). The button has `whitespace-nowrap`, and every `.btn` sets `white-space: nowrap` in `globals.css`; the gate does not read either.
  - Gate 70, "Sorted X of Y" with no request behind it (`InboxViewer.tsx`). The figures come from the `processInbox` response and from each email's `processed_at`, and the row only says "Sorted" after that response arrives.
- **Tests**: 14 vitest files, 84 tests (61 before), plus `tsc --noEmit`, `next lint` and `next build`, all green. The design guard scans all of `src/` (its rollout exclusion list is gone).
- **Renders**: 7 scenes in dark and light at 1440×900, plus reading, drafts and drawer at 390×844, captured from `next start` with mocked API responses into `docs/mockups/anti-slop/implemented/`.
- **Deviations from this plan**:
  - Sort progress is not streamed. The backend has one blocking `processInbox` call, so the run row shows "Sorting N emails" and then the result.
  - CSP keeps `'unsafe-inline'` in `script-src`. The app router inlines its bootstrap scripts, and a static build has no nonce middleware, so a hash for the theme script alone is not enough.
  - The OG image is a static `opengraph-image.png` rendered from the tokens, not `next/og`, so no colour literals live in `src/`.
  - Below 1024px the reading pane stacks under the list (2:3 split) instead of becoming a route; the drawer is a full-width sheet. The route version stays P2.
  - Retired files are unreferenced but not deleted (see `ANTI_SLOP_RETIRE.md`). `StatsRow.tsx` is an empty stub until then.

## 10. Beyond the 20 rules (deployment readiness, by priority)

1. **P0, honest states.** Stream sort progress. Add disabled and pending states on every mutating button. Never show "Saved" before the response arrives. Add `error.tsx` and `not-found.tsx` in the same visual language.
2. **P0, keyboard.** J/K move, Enter opens, D drafts a reply, S saves, R re-sorts, `/` searches, `?` shows a shortcut sheet, Esc closes the drawer. Shortcuts are shown as `kbd` hints on buttons and skip text inputs.
3. **P0, accessibility.**
   - Skip link.
   - The list becomes a `listbox` with `aria-activedescendant`.
   - Live region for sort progress.
   - Targets at least 24px (40px on touch).
   - Chart table fallback.
   - axe run in CI.
4. **P1, production headers.** `next.config.ts` has only `output: "standalone"`. Add CSP (no inline script besides the hashed theme script), `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy`.
5. **P1, metadata.** Favicon and `icon.svg` from the pigeonhole mark. OG image via `next/og`. Real `description` text. `theme-color` for both modes.
6. **P1, performance budget.** Lighthouse at least 95 for performance and accessibility on the inbox. Font `display: swap` with two weights each. No layout shift on first paint, since the theme script runs before paint.
7. **P1, CI.** The repo has no `.github/workflows`. Add lint, typecheck, vitest, build and sloplint on pull requests.
8. **P2, responsive.** Below 1024px the reading pane becomes a route (`?email=`) and the drawer becomes a full-height sheet.
9. **P2, backend follow-ups** (outside `frontend/`):
   - Store the original generated body so the diff can show "your edits vs the agent's draft".
   - Add a draft `approved_at` field, if a real approval state is wanted.
   - Replace `acme-corp.io` in `backend/data/mock_inbox.json` and `schemas.py:22`.

## 11. Phases (each ends at a commit point)

| Phase | Scope | Checks before the commit |
|---|---|---|
| 1. Tokens and type | `globals.css`, `tailwind.config.ts`, `layout.tsx` (Plex, `data-theme` script); new `tokens.test.ts`, `contrast.test.ts` and `design_guard.test.ts` | vitest (the old design guard is replaced in this commit), typecheck, build |
| 2. Shell | Sidebar with rack and footer; remove IconRail, TabStrip and StatsRow from rendering; update `shell.test.tsx` and the nav regexes in `app.test.tsx` | vitest, sloplint count drops, render of the shell |
| 3. Inbox | `ToolRow`, reading pane, franking line, empty, sorting and error states, CategoryBadge as text | vitest, `tool_row.test.tsx`, render vs `#inbox` |
| 4. Drafts and agent | Suggested-reply card with Save as draft / Save and edit (split `handleSaveSuggestedDraft`), `LineDiff`, drawer docked on Drafts, copy changes | vitest (`app.test.tsx` copy updates), `diff.test.ts`, render vs `#drafts` |
| 5. Prompt brain and Observability | Prompt editor restyle; KPIs with baselines, `LatencyChart` with a table toggle, ranked list, calls and conversations tabs | vitest, render vs `#observability` |
| 6. Finish | Shortcuts, reduced motion, `error.tsx` and `not-found.tsx`, icon, OG image, headers, mobile layouts | full suite, sloplint 0 FAIL, Lighthouse, before/after PNG set |
| 7. Cleanup | Retire approved files (§8) once the user signs off | build and vitest again |

## 12. Open decisions

1. **Name.** Nightsort, Sortroom or Frankline. *Recommend Nightsort:* it states the world and the job in one word, and fits the sidebar on one line. Run a trademark search (USPTO TESS and EUIPO) and a domain check before it lands in the UI. Until then, keep "Email Productivity Agent".
2. **"Approve".** The backend has no approval state (`DraftItem.status` is always `"draft"`), so an "Approve" button would claim a state that does not exist (gate 70). *Recommend* that approving means saving: **Save as draft** (primary on the card) and **Save and edit** (save, then open in Drafts). Add `approved_at` in the backend only if sending is ever planned.
3. **Hairline for the empty-rack figure.** Adds one MIT, zero-dependency package. *Recommend no:* draw the 3×2 rack in about 20 lines of inline SVG, which also becomes the favicon.
4. **Mock data domain.** `acme-corp.io` appears in `backend/data/mock_inbox.json`, `backend/app/models/schemas.py:22`, `DraftsStudio.tsx` and the tests. *Recommend* the reserved domain `fernhill.example` (RFC 2606 style, cannot belong to anyone) in one backend commit. The mockup shows `fernhill.io` for looks only.
5. **Light accent.** Palette vermilion `#C84314` versus amber. *Recommend amber in both modes,* with `#8A5A0C` for text and focus on light (reasons in §4).
6. **Sidebar versus top bar.** Hallmark says a sidebar is earned at about 7 or more destinations, and there are 4. *Recommend keeping the sidebar:* it also carries the category rack and the system footer, so it is doing the work of three bars.

## 13. Done when

- [ ] `sloplint frontend/src --scope app`: 0 FAIL, and every REFLEX resolved or justified in the PR.
- [ ] New design guard, contrast and token tests pass. Full vitest, typecheck, lint and build are green.
- [ ] No gradient, glass, glow, Geist, Newsreader or rainbow category left. Amber is the only accent and covers 5% of the viewport or less in every render.
- [ ] Sidebar has exactly 4 destinations. The agent chat is one drawer (overlaid on Inbox, docked on Drafts).
- [ ] Every view has empty, loading, error and success states. None of them claims a save or sort before the request returns.
- [ ] Tool rows show latency, tokens and prompt hash, with details on demand. The suggested reply saves via Save as draft or Save and edit.
- [ ] Observability shows 4 KPIs with baselines, one chart with a table fallback, and one ranked list.
- [ ] Light mode uses the measured light tokens. The theme toggle labels and localStorage behaviour are unchanged.
- [ ] Keyboard shortcuts work and are discoverable. Reduced motion is respected. The focus ring is visible in both modes.
- [ ] Before and after renders are saved. The swap test passes. Retire list approved or deferred by the user.
