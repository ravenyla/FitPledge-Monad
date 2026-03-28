/**
 * Service Worker + Wake Lock + Visibility management
 * Ensures GPS tracking continues even when:
 * - Tab is in background
 * - Screen is locked
 * - Browser is minimized
 */

/** Register the Service Worker */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) {
    console.warn("Service Worker not supported");
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    console.log("[FitPledge] Service Worker registered");
    return registration;
  } catch (err) {
    console.error("[FitPledge] SW registration failed:", err);
    return null;
  }
}

/** Send message to Service Worker */
export function sendToSW(message: any) {
  if (navigator.serviceWorker?.controller) {
    navigator.serviceWorker.controller.postMessage(message);
  }
}

/** Listen for Service Worker messages */
export function onSWMessage(callback: (data: any) => void): () => void {
  const handler = (event: MessageEvent) => callback(event.data);
  navigator.serviceWorker?.addEventListener("message", handler);
  return () => navigator.serviceWorker?.removeEventListener("message", handler);
}

/** Request Wake Lock to prevent screen from sleeping */
export async function requestWakeLock(): Promise<WakeLockSentinel | null> {
  try {
    if ("wakeLock" in navigator) {
      const wakeLock = await (navigator as any).wakeLock.request("screen");
      console.log("[FitPledge] Wake Lock acquired");
      return wakeLock;
    }
  } catch (err) {
    console.warn("[FitPledge] Wake Lock failed:", err);
  }
  return null;
}

/** Release Wake Lock */
export async function releaseWakeLock(wakeLock: WakeLockSentinel | null) {
  if (wakeLock) {
    try {
      await wakeLock.release();
      console.log("[FitPledge] Wake Lock released");
    } catch {
      // ignore
    }
  }
}

/** Setup beforeunload warning during active session */
export function setupBeforeUnload(): () => void {
  const handler = (e: BeforeUnloadEvent) => {
    e.preventDefault();
    // Modern browsers show a generic message, custom text is ignored
    return "";
  };
  window.addEventListener("beforeunload", handler);
  return () => window.removeEventListener("beforeunload", handler);
}

/** Request Notification permission for background alerts */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  const result = await Notification.requestPermission();
  return result === "granted";
}

/** Show notification (when app is in background) */
export function showNotification(title: string, body: string) {
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, {
      body,
      icon: "/favicon.ico",
      badge: "/favicon.ico",
    });
  }
}
