import { llmsFullTxt } from "@/lib/seo/exports";

export const dynamic = "force-static";
export const revalidate = 86400;

// `/` with `Accept: text/markdown` is rewritten here by middleware.ts, so the body varies on Accept there.
export function GET() {
  return new Response(llmsFullTxt(), {
    headers: { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept" },
  });
}
