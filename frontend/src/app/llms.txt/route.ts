import { llmsTxt } from "@/lib/seo/exports";

export const dynamic = "force-static";
export const revalidate = 86400;

export function GET() {
  return new Response(llmsTxt(), {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "X-Robots-Tag": "noindex" },
  });
}
