"use client";

import { useEffect } from "react";
import { EmptyRack } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main" className="flex min-h-screen flex-col items-center justify-center gap-6 bg-surface-page p-8 text-center">
      <EmptyRack />
      <div className="flex max-w-[44ch] flex-col gap-2">
        <h1 className="text-title">This screen stopped working</h1>
        <p className="text-small text-ink-2">
          Nothing was sent or deleted. Try again, and if it keeps happening, reload the page.
        </p>
        {error.digest && <p className="font-mono text-meta text-ink-3">{error.digest}</p>}
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={() => window.location.reload()} className="btn btn-quiet">
          Reload
        </button>
        <button type="button" onClick={reset} className="btn btn-primary">
          Try again
        </button>
      </div>
    </main>
  );
}
