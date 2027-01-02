import { NextResponse, type NextRequest } from "next/server";

import { linkHeader } from "@/lib/seo/exports";
import { prefersMarkdown } from "@/lib/seo/negotiate";
import { ENDPOINTS } from "@/lib/seo/site";

/**
 * `/` negotiates on Accept (RFC 9110): an agent that prefers text/markdown gets /llms-full.txt
 * under the same URL; browsers and crawlers get the HTML. Both carry `Vary: Accept` so a CDN
 * never serves the cached Markdown to a browser, and an RFC 8288 Link header for discovery.
 */
export function middleware(request: NextRequest) {
  const markdown = prefersMarkdown(request.headers.get("accept"));
  const response = markdown
    ? NextResponse.rewrite(new URL(ENDPOINTS.llmsFull, request.url))
    : NextResponse.next();
  response.headers.set("Vary", "Accept");
  response.headers.set("Link", linkHeader());
  return response;
}

export const config = { matcher: "/" };
