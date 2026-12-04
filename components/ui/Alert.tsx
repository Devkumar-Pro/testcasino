import type { ReactNode } from "react";

/** Form-level message. role="alert" so screen readers announce it. Renders text only. */
export function Alert({
  tone = "error",
  children,
}: {
  tone?: "error" | "info";
  children: ReactNode;
}) {
  const styles =
    tone === "error"
      ? "border-red-700 bg-red-950/50 text-red-200"
      : "border-zinc-700 bg-zinc-900 text-zinc-200";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-md border px-3 py-2 text-sm ${styles}`}>
      {children}
    </div>
  );
}
