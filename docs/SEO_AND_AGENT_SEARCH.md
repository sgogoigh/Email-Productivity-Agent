# Search and agent discovery

How the Email Productivity Agent is made readable to traditional search (Google, Bing), AI search (ChatGPT Search, Perplexity, Claude, Google AI Overviews, Exa) and autonomous agents. It follows the portfolio's *Agent Search & SEO Playbook*, adapted from a personal profile site to a product app: the entity is a `WebApplication`, and the person is the hub's `https://sunnygogoi.in/#person`, referenced and never redefined.

Decisions (recorded 2027-01-02): canonical origin `https://email-agent.sunnygogoi.in` as the default of `NEXT_PUBLIC_SITE_URL`; because `/` is a client-rendered app, a server-rendered `/about` carries the readable description and the FAQ; AI training crawlers are allowed.

## One source, many outputs

`frontend/src/lib/seo/site.ts` holds every fact (title, description, summary, features, FAQ, repository, author); `exports.ts` builds the outputs from it.

| Output | File | Notes |
| --- | --- | --- |
| `/about` | `src/app/about/page.tsx` | Server Component, static. h1 with the entity, summary, how it works, features, visible FAQ, source and author links. Canonical `/about`; linked from the sidebar ("About this app") |
| `/` | `src/app/page.tsx` | Server wrapper around the client inbox (`src/components/InboxApp.tsx`): JSON-LD in the first response, a `<noscript>` summary linking `/about` |
| JSON-LD `@graph` | `exports.ts` `jsonLdGraph()` | `WebSite`, `WebApplication`, `SoftwareSourceCode`, `Person` (hub `@id`); `FAQPage` only on `/about`, mirroring its visible FAQ |
| Site-wide metadata | `src/app/layout.tsx` | `metadataBase`, title (52 chars), description (150 to 160), `googleBot` max previews, OpenGraph (existing `opengraph-image.png`), Twitter card, Markdown link tags, `rel="author"` |
| `/llms.txt`, `/llms-full.txt` | `src/app/llms.txt/route.ts`, `src/app/llms-full.txt/route.ts` | llmstxt.org directory and the single-fetch dossier (features, how it works, stack, FAQ); `text/markdown; charset=utf-8`; no phone or email |
| `/.well-known/agent.json` | `src/app/.well-known/agent.json/route.ts` | Identity, capabilities, read-only resources, `markdown_on_root: true`, the no-send safety rule, no actions, CORS `*` |
| `Accept: text/markdown` on `/` | `src/middleware.ts`, `src/lib/seo/negotiate.ts` | RFC 9110 q-value parsing (ties go to HTML), rewrite to `/llms-full.txt`, `Vary: Accept` and an RFC 8288 `Link` header on both |
| `/robots.txt`, `/sitemap.xml` | `src/app/robots.ts`, `src/app/sitemap.ts` | Crawlers named and allowed, `/api/` disallowed; sitemap lists `/`, `/about` (with image) and the Markdown files |
| `/manifest.webmanifest` | `src/app/manifest.ts` | SVG, PNG and maskable icons (`src/app/icons/[variant]/route.tsx`, the pigeonhole mark from `icon.svg`) |
| WebMCP | `src/components/seo/WebMcpProvider.tsx` | `get_app_overview`, `list_features`, `search_faq`, read-only; no-op without `navigator.modelContext` |
| Hygiene | `frontend/next.config.ts` | Existing CSP and headers, plus `trailingSlash: false` and `compress` |

Next.js here is 15, so negotiation lives in `middleware.ts` (the playbook's `proxy.ts` is the Next 16 name).

## Verification

- Unit (`npm test`): `seo_negotiation.test.ts`, `seo_exports.test.tsx`, `seo_about.test.tsx`.
- Live HTTP: `npm run build && npm start`, then `node scripts/check-seo.mjs http://127.0.0.1:3000` (works against a deploy too).

## After deploy (off-page, by hand)

1. Point `email-agent.sunnygogoi.in` at the frontend and set `NEXT_PUBLIC_SITE_URL` if the URL differs.
2. Google Search Console and Bing Webmaster Tools: verify, submit `/sitemap.xml`; ping IndexNow on deploys.
3. Keep CDN "Block AI scrapers" off for `OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot`, `ExaBot`, `Googlebot`, `Bingbot`.
4. Link the live URL from the GitHub "About" box and the portfolio's projects page.
5. Validate `/about` in the Rich Results Test and the Schema.org validator.
