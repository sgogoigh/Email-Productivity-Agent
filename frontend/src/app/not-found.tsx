import Link from "next/link";
import { EmptyRack } from "@/components/ui";

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-screen flex-col items-center justify-center gap-6 bg-surface-page p-8 text-center">
      <EmptyRack />
      <div className="flex max-w-[44ch] flex-col gap-2">
        <h1 className="text-title">No page at this address</h1>
        <p className="text-small text-ink-2">Your inbox, drafts and prompts are where you left them.</p>
      </div>
      <Link href="/" className="btn btn-primary">
        Back to the inbox
      </Link>
    </main>
  );
}
