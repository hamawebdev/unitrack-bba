// Lightweight in-app event bus for cross-component refresh signals.
// Used so the header's unread-alert badge can refresh when the alerts
// engine runs or an alert is marked read elsewhere.

export const ALERTS_CHANGED = "unitrack:alerts-changed";

export function emitAlertsChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(ALERTS_CHANGED));
  }
}

export function onAlertsChanged(handler: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(ALERTS_CHANGED, handler);
  return () => window.removeEventListener(ALERTS_CHANGED, handler);
}
