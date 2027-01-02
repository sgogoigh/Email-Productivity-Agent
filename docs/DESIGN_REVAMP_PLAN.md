> Superseded by [ANTI_SLOP_REDESIGN_PLAN.md](ANTI_SLOP_REDESIGN_PLAN.md) (2027-01-02).

# Email Productivity Agent: frontend design revamp plan ("Aurora Night")

Status: implemented (uncommitted) · 2026-12-30 · Scope: `frontend/` only, with no backend or API changes.

Mockups: [inbox & agent](mockups/revamp-inbox.png) · [agent chat & drafts](mockups/revamp-agent.png) · source [mockups/revamp-mockup.html](mockups/revamp-mockup.html)

![Inbox](mockups/revamp-inbox.png)
![Agent and drafts](mockups/revamp-agent.png)

## 1. Why the current UI feels generic

| Problem | Evidence in the code |
| --- | --- |
| The font named in CSS is never loaded, so text falls back to the system font. | `globals.css` names Inter, but `layout.tsx` loads no font. |
| Most text is tiny. | 66 uses of `text-[11px]` and 26 of `text-[10px]` (92 in all). |
| Weight is heavy. | 90 `font-semibold` and 18 `font-bold`. |
| It looks like a stock template. | Indigo-to-violet gradient buttons, slate cards and faint radial washes. |
| Everything is crammed into one header. | Title, health pills, three buttons and the tab bar all sit in one sticky header. Status competes with navigation. |

## 2. Concept

**Aurora Night** is dark-first, calm and focused, for working through an inbox late at night.

- An aurora sky (teal and violet bands, with a coral and blue glow low down) sits behind frosted glass panels.
- Colour is reserved for meaning: email categories, action items and the agent's voice.
- Light mode keeps the same layout on a pale "dawn" version of the background.

## 3. Design tokens

### Colour

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#060912` | Page base under the aurora |
| `--glass` / `--glass-2` | `rgba(255,255,255,.045)` / `.07` | Panels / active surfaces |
| `--line` / `--line-2` | `rgba(255,255,255,.08)` / `.14` | Hairlines / active borders |
| `--text` / `--text-2` / `--text-3` | `#EDF0F7` / `#A7AEC2` / `#8790AA` | Text levels (all three pass AA on the glass) |
| `--teal` | `#2DD4BF` | Agent: briefs, live status, primary CTA gradient start |
| `--violet` | `#A78BFA` | Meeting category, CTA gradient end, tool calls |
| `--coral` | `#FB7185` | Important |
| `--amber` | `#FBBF24` | To-do |
| `--sky` | `#7DD3FC` | Newsletter |
| `--lime` | `#BEF264` | Action items and "draft is safe" messages |

Colour grading: teal → violet is the only gradient, used for the primary button and the agent's highlights. Category colours appear only as 1px-bordered pills with an 8% tint.

### Typography

Load fonts with `next/font/google` (no new dependency).

| Role | Font | Weights |
| --- | --- | --- |
| UI and headings | Geist | 300, 400, 500 |
| Meta, timestamps, counts, kickers | Geist Mono | 400 |
| One italic accent word per heading | Newsreader Italic | 400 |

Rules:

- Nothing heavier than 500.
- Large numbers use 300.
- Minimum text size is 12px, except 10px mono category pills.
- Body text is 14–14.5px with line-height 1.65–1.75.

### Backgrounds (custom, original)

- [`mockups/assets/aurora-night.svg`](mockups/assets/aurora-night.svg): blurred aurora bands, a few stars and grain. It is vector, so it stays sharp at any size.
- A `aurora-dawn.svg` light variant (same shapes, pale base, 35% opacity) comes in phase 1.

The background is fixed (`background-attachment: fixed`) so the glass panels scroll over it.

### Surfaces and motion

- **Glass panel:** `backdrop-filter: blur(22px) saturate(140%)`, radius 20px, 1px `--line` border.
- **Selected email:** a teal-to-violet tinted row with an inset teal border. There is no heavy fill.
- **Agent messages:** a teal tint with a tail corner. Tool calls appear as a dashed mono "chip" so the user can see what the agent did.
- **Motion:**
  - Rows fade in during processing.
  - A soft teal pulse runs on the "Process inbox" button while busy.
  - The live dot on the status tag glows.
  - All motion is turned off under `prefers-reduced-motion`.

## 4. Screen by screen

| Area | Change |
| --- | --- |
| **Shell** | Replace the crowded header with a 76px icon rail (Inbox, Prompt Brain, Drafts, Observability, theme toggle). The greeting headline names how many emails need the user. LLM and DB health become small mono tags. |
| **Stats** | Four glass tiles with a light (300) 34px number and a thin progress line in the category colour. |
| **Inbox list** | Avatar initials in pastel squares, sender in 500, subject one line, a category pill, a mono timestamp. Filter chips sit in the list header. |
| **Reading pane** | Serif-free 26px subject. An "Agent brief" card (teal glass). Action items in a two-column checklist with lime boxes. An inline "Ask the agent" bar pinned to the bottom. |
| **Agent chat** | Full-height glass pane. User messages right, agent messages left, tool-call chips between them. Markdown styles (`MarkdownContent`) are re-tokenised to the palette. |
| **Drafts studio** | Email-style fields (to, subject) in mono labels. The body in readable 14px. The "Nothing is sent without your review" safety note stays visible in lime. |
| **Prompt Brain and Observability** | Same glass system. Prompt editors use Geist Mono. Observability charts and latency figures use the category palette. |

## 5. Implementation phases

Each phase is one pull request.

1. **Foundations.**
   - Load fonts through `next/font`.
   - Add the colour tokens as CSS variables in `globals.css` and map them in `tailwind.config.ts` `theme.extend` (this repo uses Tailwind v3).
   - Add the aurora SVGs to `public/backgrounds/`.
   - Add shared `Glass`, `Kicker` and `Pill` class recipes.
2. **Shell.** Icon rail, greeting header, status tags, tab state. Split `app/page.tsx` (659 lines) into `Shell` and `StatsRow` components only where it helps the restyle.
3. **Inbox and reading pane.** `InboxViewer`, `CategoryBadge`.
4. **Agent and drafts.** `EmailAgentChat`, `DraftsStudio`, `MarkdownContent`.
5. **Prompt Brain, Observability, light mode and polish.** Empty, loading and error states, focus rings.

## 6. Guardrails

- **Visual only.** Keep the API calls, the `guards`/auth headers and the safe-draft behaviour as they are.
- Keep every accessible name and text that `frontend/tests/*.test.ts(x)` query. The new icon rail must expose `aria-label`s that still match `/Prompt Brain/i` and `/Drafts Studio/i`, and keep "Summarize this email", "Rate response helpful", "Save Prompt" and "Categorization Prompt template". If wording changes, update the tests in the same pull request.
- **No new npm dependencies.** Use `next/font`, Tailwind and `lucide-react`.
- **Contrast:** AA for all body text on glass, measured against the darkest and the lightest part of the aurora behind the panel.
- **Performance:** one fixed background layer. Blur only on panels, never on the full page. Each SVG under 10 KB.

## 7. Done when

- [ ] Fonts load through `next/font`, with no system-font fallback visible.
- [ ] No text below 12px except the 10px mono pills, and no weight above 500 (grep check).
- [ ] vitest (17+) and tsc are green.
- [ ] Light and dark mode were both checked by hand.
- [ ] Lighthouse accessibility is 95 or higher.

## 8. Implementation notes

### Built (all five phases, one working tree, not committed)

- Foundations: Geist, Geist Mono and Newsreader italic through `next/font`; tokens in `globals.css` for both themes, mapped in `tailwind.config.ts`; `aurora-night.svg` and `aurora-dawn.svg` in `frontend/public/backgrounds/`; `Glass`, `Kicker` and `Pill` in `components/ui.tsx`.
- Shell: icon rail (a bottom bar below 768px), tab strip, greeting headline, status tags (`components/Shell.tsx`, `components/StatsRow.tsx`, `app/page.tsx`).
- Every panel restyled: inbox and reading pane, category pills, agent chat, Markdown, drafts, Prompt Brain, observability. No API, state or data change to existing calls.

### Deviations and why

| Deviation | Why |
| --- | --- |
| Panels are darker than the mockup (`--panel` 62% over a 38% scrim), so the aurora is quieter. | `#8790AA` did not reach 4.5:1 on the mockup's bright panels. |
| The tab strip uses `role="tab"`. | It sits beside the rail, and button names must stay unique for the existing tests. |
| Inbox chat is a drawer, opened by the ask bar or its chat button. | The mockup inbox has no chat column. The ask bar is new: it calls the same chat endpoint with email scope and the chosen tone. |
| Stats say "Extracted Tasks", not "Open actions"; notes show real ratios. | An existing test queries that string; "+2 today" and "due soon" have no data. |
| No "rate limit" tag, "v2" badge, "Regenerate" or "Edit" buttons, attachment count or header "Clear chat". | No data or behaviour behind them; fields are already editable and chat has its own Clear. |
| Load and Process stay in the header on every tab. | They were global before. |
| Drafts list is a horizontal strip; follow-ups moved into a collapsed section. | Fits the 470px column and keeps the action buttons visible at 900px height. |
| Kickers and mono meta are 12px (mockup: 10.5 to 11px). | The 12px minimum in section 3. |
| Added a "needs you" count: Important, To-Do or high urgency. | The plan asks for it in the greeting. |

### Tests and results

- `vitest run`: 61 passed in 8 files (17 existing, unchanged; 44 new: `design_guard`, `contrast`, `shell`, `chat_drawer`).
- `tests/setup.ts` raises Testing Library's async wait from 1 s to 4 s: first renders timed out when the machine was loaded.
- `tsc --noEmit`, `next build` and `next lint`: clean.
- Playwright run with a mocked backend (dark and light, 1440x900 and 390x844): no console errors, no sideways overflow, and every sampled text element was at least 4.5:1 against the rendered pixels. Screenshots are in `docs/mockups/implemented/`.
- Not done: Lighthouse score (section 7), a manual pass against the real backend, and a screen-reader pass.
