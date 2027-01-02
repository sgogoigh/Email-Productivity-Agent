import { agentJson } from "@/lib/seo/exports";

export const dynamic = "force-static";
export const revalidate = 86400;

export function GET() {
  return Response.json(agentJson(), {
    headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=3600" },
  });
}
