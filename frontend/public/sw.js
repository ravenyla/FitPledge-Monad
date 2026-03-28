/// <reference lib="webworker" />

/**
 * FitPledge Service Worker
 * Handles background GPS tracking when the browser tab is hidden/minimized.
 * Uses periodic self-messaging to keep alive.
 */

const SW_VERSION = "1.0.0";
const PING_INTERVAL = 30000; // 30 seconds

let pingTimer: ReturnType<typeof setInterval> | null = null;

self.addEventListener("install", (event) => {
  console.log("[FitPledge SW] Installed v" + SW_VERSION);
  (self as any).skipWaiting();
});

self.addEventListener("activate", (event) => {
  console.log("[FitPledge SW] Activated");
  (event as any).waitUntil((self as any).clients.claim());
});

// Listen for messages from the main app
self.addEventListener("message", (event: MessageEvent) => {
  const { type, data } = event.data;

  if (type === "START_TRACKING") {
    console.log("[FitPledge SW] Start tracking");
    startPinging();
  }

  if (type === "STOP_TRACKING") {
    console.log("[FitPledge SW] Stop tracking");
    stopPinging();
  }

  if (type === "PING") {
    // Respond to keep-alive ping
    broadcastToClients({ type: "PONG", timestamp: Date.now() });
  }
});

function startPinging() {
  if (pingTimer) clearInterval(pingTimer);
  pingTimer = setInterval(() => {
    broadcastToClients({ type: "GPS_CHECK_REQUEST", timestamp: Date.now() });
  }, PING_INTERVAL);
}

function stopPinging() {
  if (pingTimer) {
    clearInterval(pingTimer);
    pingTimer = null;
  }
}

async function broadcastToClients(message: any) {
  const clients = await (self as any).clients.matchAll({ type: "window" });
  clients.forEach((client: any) => {
    client.postMessage(message);
  });
}

// Keep service worker alive via periodic sync (if available)
self.addEventListener("periodicsync", (event: any) => {
  if (event.tag === "fitpledge-gps-check") {
    event.waitUntil(broadcastToClients({ type: "GPS_CHECK_REQUEST", timestamp: Date.now() }));
  }
});
