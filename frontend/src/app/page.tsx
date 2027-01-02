import Link from "next/link";

import InboxApp from "@/components/InboxApp";
import { jsonLdGraph, jsonLdScript } from "@/lib/seo/exports";
import { ABOUT_PATH, SITE } from "@/lib/seo/site";

/**
 * Server wrapper for the client inbox: the JSON-LD graph is in the first HTML response, and a
 * crawler that runs no JavaScript still gets the summary and a link to the server-rendered /about.
 */
export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLdGraph()) }} />
      <noscript>
        <p>
          {SITE.summary} <Link href={ABOUT_PATH}>About the {SITE.name}</Link>
        </p>
      </noscript>
      <InboxApp />
    </>
  );
}
