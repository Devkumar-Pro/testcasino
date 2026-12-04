/**
 * Cross-tab auth events over BroadcastChannel (same-origin only by design).
 * Messages are validated before use; they carry no tokens or user data.
 */
export type AuthEvent =
  | { type: "refreshed"; at: number }
  | { type: "logged-in" }
  | { type: "logged-out" };

const CHANNEL_NAME = "casino-auth";
let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  channel ??= new BroadcastChannel(CHANNEL_NAME);
  return channel;
}

export function parseAuthEvent(data: unknown): AuthEvent | null {
  if (typeof data !== "object" || data === null) return null;
  const { type, at } = data as { type?: unknown; at?: unknown };
  if (type === "refreshed" && typeof at === "number" && Number.isFinite(at)) {
    return { type, at };
  }
  if (type === "logged-in" || type === "logged-out") return { type };
  return null;
}

export function postAuthEvent(event: AuthEvent) {
  getChannel()?.postMessage(event);
}

/** Subscribe to events from OTHER tabs (a channel never receives its own messages). */
export function subscribeAuthEvents(listener: (event: AuthEvent) => void): () => void {
  const ch = getChannel();
  if (!ch) return () => {};
  const onMessage = (e: MessageEvent) => {
    const event = parseAuthEvent(e.data);
    if (event) listener(event);
  };
  ch.addEventListener("message", onMessage);
  return () => ch.removeEventListener("message", onMessage);
}
