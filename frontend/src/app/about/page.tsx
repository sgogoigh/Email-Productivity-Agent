import type { Metadata } from "next";
import Link from "next/link";

import { Mark } from "@/components/ui";
import { HOW_IT_WORKS, jsonLdGraph, jsonLdScript } from "@/lib/seo/exports";
import { ABOUT_PATH, AUTHOR, FAQ, FEATURES, SITE } from "@/lib/seo/site";

// Server-rendered and static: the readable, indexable description of the client app at `/`.
export const revalidate = 86400;

const TITLE = "How the Email Productivity Agent works";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: SITE.description,
  alternates: { canonical: ABOUT_PATH },
  openGraph: { title: TITLE, description: SITE.description, url: ABOUT_PATH },
};

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-6 border-t border-line pt-8 lg:grid-cols-[240px_minmax(0,1fr)]">
      <h2 id={id} className="text-title">
        {title}
      </h2>
      <div>{children}</div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <main id="main" className="min-h-screen bg-surface-page text-ink">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLdGraph({ faq: true })) }} />
      <div className="mx-auto flex max-w-[1040px] flex-col gap-12 px-4 py-8 sm:px-8 lg:py-16">
        <header className="flex items-center gap-3">
          <Mark />
          <span className="text-body font-medium">{SITE.name}</span>
          <Link href="/" className="btn btn-primary ml-auto">
            Open the inbox
          </Link>
        </header>

        <div className="flex flex-col gap-4">
          <h1 className="max-w-[22ch] text-subject lg:text-figure">Email Productivity Agent sorts an inbox with prompts you write</h1>
          <p className="max-w-[68ch] text-read text-ink-2">{SITE.summary}</p>
        </div>

        <Section id="how-title" title="How it works">
          <ol>
            {HOW_IT_WORKS.map((step, i) => (
              <li key={step} className="grid grid-cols-[32px_minmax(0,1fr)] gap-2 border-b border-line py-3 text-read">
                <span className="font-mono text-meta text-ink-3">{i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="features-title" title="What it does">
          <dl className="grid gap-x-8 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.name} className="border-b border-line py-4">
                <dt className="text-body font-medium">{f.name}</dt>
                <dd className="mt-1 text-small text-ink-2">{f.detail}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section id="faq-title" title="Questions">
          <div className="border-t border-line-2">
            {FAQ.map((f) => (
              <details key={f.q} className="group border-b border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 text-body font-medium [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span aria-hidden="true" className="font-mono text-ink-3 group-open:hidden">
                    +
                  </span>
                  <span aria-hidden="true" className="hidden font-mono text-ink-3 group-open:inline">
                    &minus;
                  </span>
                </summary>
                <p className="max-w-[68ch] pb-4 text-small text-ink-2">{f.a}</p>
              </details>
            ))}
          </div>
        </Section>

        <footer className="flex flex-wrap justify-between gap-4 border-t border-line pt-6 text-small text-ink-3">
          <p>
            {SITE.name} is open source.{" "}
            <a href={SITE.repository} rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
              Source on GitHub
            </a>
          </p>
          <p>
            Built by{" "}
            <a href={AUTHOR.url} rel="author" className="underline underline-offset-2 hover:text-ink">
              {AUTHOR.name}
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}
