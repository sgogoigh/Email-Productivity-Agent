/**
 * Every machine-readable output, built from site.ts so humans, crawlers and agents read the same facts.
 */
import { ABOUT_PATH, AUTHOR, ENDPOINTS, FAQ, FEATURES, SITE, siteUrl } from "./site";

const abs = (path: string) => `${siteUrl()}${path}`;

export const HOW_IT_WORKS = [
  "Load the mock inbox, or import emails as JSON.",
  "Process the inbox: the categorization and action-item prompts run on every email.",
  "Edit any prompt in the Prompt Brain and re-process to see categories and tasks change.",
  "Chat about one email or the whole inbox, or generate a thread-aware reply.",
  "Review, edit and save the reply as a draft. Nothing is sent.",
] as const;

/** llmstxt.org directory: H1, blockquote summary, then link sections. */
export function llmsTxt(): string {
  return [
    `# ${SITE.name}`,
    "",
    `> ${SITE.summary}`,
    "",
    `${SITE.name} is by ${AUTHOR.name} (${AUTHOR.url}). The inbox at / is the app itself; everything below is public and read-only.`,
    "",
    "## Docs",
    "",
    `- [Full product dossier](${abs(ENDPOINTS.llmsFull)}): features, export details, stack and FAQ in one Markdown file`,
    `- [Agent manifest](${abs(ENDPOINTS.agent)}): identity, capabilities and read-only resources as JSON`,
    `- [About](${abs(ABOUT_PATH)}): what it does, how it works and the FAQ, as HTML`,
    `- [App](${abs("/")}): the inbox; send \`Accept: text/markdown\` to get the dossier instead`,
    "",
    "## Source",
    "",
    `- [GitHub repository](${SITE.repository}): Next.js frontend and FastAPI backend`,
    `- [License](${SITE.license})`,
    "",
    "## Optional",
    "",
    `- [Author](${AUTHOR.url}): ${AUTHOR.name}'s portfolio, with the other projects`,
    "",
  ].join("\n");
}

/** The single-fetch dossier: everything an answer engine needs without following links. */
export function llmsFullTxt(): string {
  return [
    `# ${SITE.name}: product dossier`,
    "",
    `> ${SITE.summary}`,
    "",
    `- Site: ${siteUrl()}`,
    `- Source: ${SITE.repository}`,
    `- Author: ${AUTHOR.name}, ${AUTHOR.url}`,
    `- Category: ${SITE.category}`,
    `- Updated: ${SITE.updated}`,
    "",
    "## Features",
    "",
    ...FEATURES.map((f) => `- **${f.name}.** ${f.detail}`),
    "",
    "## How it works",
    "",
    ...HOW_IT_WORKS.map((step, i) => `${i + 1}. ${step}`),
    "",
    "## Stack",
    "",
    ...SITE.stack.map((s) => `- ${s}`),
    "",
    "## FAQ",
    "",
    ...FAQ.flatMap((f) => [`### ${f.q}`, "", f.a, ""]),
  ].join("\n");
}

export function agentJson() {
  return {
    schema_version: "1.0",
    name: SITE.name,
    description: SITE.summary,
    url: siteUrl(),
    type: "web_application",
    author: { name: AUTHOR.name, url: AUTHOR.url, "@id": AUTHOR.id },
    source_code: SITE.repository,
    license: SITE.license,
    updated: SITE.updated,
    capabilities: FEATURES.map((f) => f.name),
    resources: [
      { name: "llms.txt", url: abs(ENDPOINTS.llms), type: "text/markdown", access: "read" },
      { name: "llms-full.txt", url: abs(ENDPOINTS.llmsFull), type: "text/markdown", access: "read" },
      { name: "about", url: abs(ABOUT_PATH), type: "text/html", access: "read" },
      { name: "app", url: abs("/"), type: "text/html", access: "read" },
    ],
    content_negotiation: { markdown_on_root: true, markdown_url: abs(ENDPOINTS.llmsFull) },
    safety: "Drafts are stored for human review and never sent. The app exposes no send action.",
    actions: [],
  };
}

/**
 * One Schema.org @graph; the Person is referenced by the hub's @id, never redefined.
 * `faq` adds the FAQPage, only on the page whose visible FAQ it mirrors (/about).
 */
export function jsonLdGraph({ faq = false }: { faq?: boolean } = {}) {
  const url = siteUrl();
  const person = { "@id": AUTHOR.id };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${url}/#website`,
        url,
        name: SITE.name,
        description: SITE.description,
        inLanguage: SITE.language,
        publisher: person,
      },
      {
        "@type": "WebApplication",
        "@id": `${url}/#app`,
        name: SITE.name,
        url,
        description: SITE.summary,
        applicationCategory: SITE.category,
        operatingSystem: "Any (web browser)",
        browserRequirements: "Requires JavaScript",
        featureList: FEATURES.map((f) => f.name),
        keywords: SITE.keywords.join(", "),
        image: `${url}/opengraph-image.png`,
        isAccessibleForFree: true,
        author: person,
        creator: person,
        dateModified: SITE.updated,
        sameAs: [SITE.repository],
      },
      {
        "@type": "SoftwareSourceCode",
        "@id": `${url}/#source`,
        name: `${SITE.name} source code`,
        codeRepository: SITE.repository,
        programmingLanguage: SITE.languages,
        license: SITE.license,
        author: person,
        targetProduct: { "@id": `${url}/#app` },
      },
      {
        "@type": "Person",
        "@id": AUTHOR.id,
        name: AUTHOR.name,
        url: AUTHOR.url,
        sameAs: AUTHOR.sameAs,
      },
      ...(faq
        ? [
            {
              "@type": "FAQPage",
              "@id": `${url}${ABOUT_PATH}#faq`,
              url: `${url}${ABOUT_PATH}`,
              isPartOf: { "@id": `${url}/#website` },
              mainEntity: FAQ.map((f) => ({
                "@type": "Question",
                name: f.q,
                acceptedAnswer: { "@type": "Answer", text: f.a },
              })),
            },
          ]
        : []),
    ],
  };
}

/** RFC 8288 discovery header for `/`. */
export function linkHeader(): string {
  return [
    `<${ENDPOINTS.llms}>; rel="describedby"; type="text/markdown"`,
    `<${ENDPOINTS.llmsFull}>; rel="alternate"; type="text/markdown"`,
    `<${ENDPOINTS.agent}>; rel="service-desc"; type="application/json"`,
  ].join(", ");
}

/** Serialise JSON-LD for an inline script: escape `<` so the payload can never close the tag. */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
