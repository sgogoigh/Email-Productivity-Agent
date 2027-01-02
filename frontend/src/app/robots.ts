import type { MetadataRoute } from "next";

import { PRIVATE_PATHS, siteUrl } from "@/lib/seo/site";

export const dynamic = "force-static";

// Named so the intent per crawler is explicit. AI search and live fetchers cite the site;
// training crawlers are allowed too (decision S3), for the widest reach of a portfolio project.
const SEARCH_AND_LIVE = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Googlebot",
  "Bingbot",
  "Applebot",
  "ExaBot",
  "DuckAssistBot",
];
const TRAINING = ["GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "meta-externalagent", "CCBot"];

export default function robots(): MetadataRoute.Robots {
  const disallow = ["/api/", ...PRIVATE_PATHS];
  return {
    rules: [
      { userAgent: SEARCH_AND_LIVE, allow: "/", disallow },
      { userAgent: TRAINING, allow: "/", disallow },
      { userAgent: "*", allow: "/", disallow },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
