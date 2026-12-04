"use client";

import { Button } from "@/components/ui/Button";

/** Generic error UI. Never renders error.message: it could contain internals. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-zinc-400">Please try again. If the problem continues, sign in again.</p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
