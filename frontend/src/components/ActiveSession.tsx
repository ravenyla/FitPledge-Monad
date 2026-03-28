"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import {
  watchPosition,
  stopWatching,
  isWithinRadius,
  calculateDistance,
  isSuspiciousAccuracy,
  GYM_RADIUS,
  REQUIRED_MINUTES,
} from "@/lib/geo";
import {
  getActiveSession,
  updateSessionTime,
  completeSession,
  cancelSession,
} from "@/lib/session";
import {
  registerServiceWorker,
  sendToSW,
  onSWMessage,
  requestWakeLock,
  releaseWakeLock,
  setupBeforeUnload,
  requestNotificationPermission,
  showNotification,
} from "@/lib/background";

interface ActiveSessionProps {
  gymName: string;
  gymLat: number;
  gymLng: number;
  onComplete: () => void;
  onCancel: () => void;
}

export default function ActiveSession({
  gymName,
  gymLat,
  gymLng,
  onComplete,
  onCancel,
}: ActiveSessionProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [distance, setDistance] = useState(0);
  const [gpsStatus, setGpsStatus] = useState<
    "checking" | "ok" | "outside" | "error" | "suspicious" | "background"
  >("checking");
  const [isBackgrounded, setIsBackgrounded] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const cleanupBeforeUnloadRef = useRef<(() => void) | null>(null);
  const cleanupSWRef = useRef<(() => void) | null>(null);
  const completedRef = useRef(false);

  const totalSeconds = REQUIRED_MINUTES * 60;
  const progress = Math.min((elapsedSeconds / totalSeconds) * 100, 100);
  const remainingSeconds = Math.max(totalSeconds - elapsedSeconds, 0);
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;

  const handleCancel = useCallback(() => {
    if (completedRef.current) return;
    // Cleanup everything
    if (watchIdRef.current !== null) stopWatching(watchIdRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
    releaseWakeLock(wakeLockRef.current);
    cleanupBeforeUnloadRef.current?.();
    cleanupSWRef.current?.();
    sendToSW({ type: "STOP_TRACKING" });
    cancelSession();
    showNotification("FitPledge", "❌ Antrenman iptal edildi — salon dışına çıkıldı!");
    onCancel();
  }, [onCancel]);

  const handleComplete = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    // Cleanup everything
    if (watchIdRef.current !== null) stopWatching(watchIdRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
    releaseWakeLock(wakeLockRef.current);
    cleanupBeforeUnloadRef.current?.();
    cleanupSWRef.current?.();
    sendToSW({ type: "STOP_TRACKING" });
    completeSession();
    showNotification("FitPledge", "✅ 45 dakika tamamlandı! Antrenmanın kaydediliyor.");
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    // ─── 1. Restore from localStorage ───
    const session = getActiveSession();
    if (session) {
      setElapsedSeconds(session.elapsedSeconds);
    }

    // ─── 2. Request Notification Permission ───
    requestNotificationPermission();

    // ─── 3. Acquire Wake Lock (prevent screen sleep) ───
    requestWakeLock().then((lock) => {
      wakeLockRef.current = lock;
    });

    // ─── 4. Setup beforeunload warning ───
    cleanupBeforeUnloadRef.current = setupBeforeUnload();

    // ─── 5. Register Service Worker ───
    registerServiceWorker().then(() => {
      sendToSW({ type: "START_TRACKING" });
    });

    // ─── 6. Listen for SW messages (background GPS requests) ───
    cleanupSWRef.current = onSWMessage((data) => {
      if (data.type === "GPS_CHECK_REQUEST") {
        // SW is asking us to check GPS — this means we're still alive
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const { latitude, longitude, accuracy } = pos.coords;
            if (isSuspiciousAccuracy(accuracy)) {
              handleCancel();
              return;
            }
            const dist = calculateDistance(latitude, longitude, gymLat, gymLng);
            if (!isWithinRadius(latitude, longitude, gymLat, gymLng, GYM_RADIUS)) {
              handleCancel();
            }
          },
          () => {
            // GPS error in background — don't cancel, it might be temporary
          },
          { enableHighAccuracy: true, timeout: 10000 }
        );
      }
    });

    // ─── 7. Visibility Change Handler ───
    const handleVisibility = () => {
      if (document.hidden) {
        setIsBackgrounded(true);
        setGpsStatus("background");
        // App went to background — SW takes over GPS checks
        showNotification(
          "FitPledge — Antrenman Devam Ediyor",
          `⏱️ ${gymName}'da antrenman sürüyor. Uygulamayı kapatmayın!`
        );
      } else {
        setIsBackgrounded(false);
        // App came back to foreground — re-acquire wake lock
        requestWakeLock().then((lock) => {
          wakeLockRef.current = lock;
        });
        // Recalculate elapsed from localStorage
        const savedSession = getActiveSession();
        if (savedSession) {
          setElapsedSeconds(savedSession.elapsedSeconds);
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    // ─── 8. Start GPS Watching ───
    const watchId = watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;

        if (isSuspiciousAccuracy(accuracy)) {
          setGpsStatus("suspicious");
          handleCancel();
          return;
        }

        const dist = calculateDistance(latitude, longitude, gymLat, gymLng);
        setDistance(Math.round(dist));

        if (isWithinRadius(latitude, longitude, gymLat, gymLng, GYM_RADIUS)) {
          setGpsStatus("ok");
        } else {
          setGpsStatus("outside");
          handleCancel();
        }
      },
      (err) => {
        console.error("GPS error:", err);
        setGpsStatus("error");
      }
    );
    watchIdRef.current = watchId;

    // ─── 9. Timer ───
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => {
        const newVal = prev + 1;
        if (newVal % 10 === 0) {
          updateSessionTime(10);
        }
        if (newVal >= totalSeconds) {
          handleComplete();
        }
        return newVal;
      });
    }, 1000);
    timerRef.current = timer;

    return () => {
      if (watchIdRef.current !== null) stopWatching(watchIdRef.current);
      if (timerRef.current) clearInterval(timerRef.current);
      releaseWakeLock(wakeLockRef.current);
      cleanupBeforeUnloadRef.current?.();
      cleanupSWRef.current?.();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [gymLat, gymLng, gymName, totalSeconds, handleCancel, handleComplete]);

  return (
    <div className="bg-slate-900 border border-purple-800/50 rounded-2xl shadow-xl p-6 space-y-6">
      {/* Header */}
      <div className="text-center">
        <h3 className="text-xl font-bold text-white mb-1">
          {"⏱️ Antrenman Devam Ediyor"}
        </h3>
        <p className="text-sm text-purple-400">{gymName}</p>
      </div>

      {/* Background Warning */}
      {isBackgrounded && (
        <div className="bg-yellow-950/50 border border-yellow-500/30 text-yellow-300 rounded-xl p-3 text-sm text-center animate-pulse">
          {"📱 Uygulama arka planda — GPS takibi devam ediyor"}
        </div>
      )}

      {/* Big Timer */}
      <div className="relative w-48 h-48 mx-auto">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="rgba(139, 92, 246, 0.2)"
            strokeWidth="6"
          />
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="url(#timerGradient)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${progress * 2.83} 283`}
          />
          <defs>
            <linearGradient id="timerGradient">
              <stop offset="0%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#22c55e" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-4xl font-mono font-bold text-white">
            {String(minutes).padStart(2, "0")}:
            {String(seconds).padStart(2, "0")}
          </span>
          <span className="text-xs text-slate-400 mt-1">{"kalan süre"}</span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-slate-800 rounded-full h-3 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-purple-500 to-green-500 rounded-full transition-all duration-1000"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* GPS Status */}
      <div className="bg-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">{"📍 GPS Durumu"}</span>
          <div className="flex items-center gap-2">
            <div
              className={`w-2.5 h-2.5 rounded-full animate-pulse ${
                gpsStatus === "ok"
                  ? "bg-green-400"
                  : gpsStatus === "checking" || gpsStatus === "background"
                  ? "bg-yellow-400"
                  : "bg-red-500"
              }`}
            />
            <span
              className={`text-sm font-medium ${
                gpsStatus === "ok"
                  ? "text-green-400"
                  : gpsStatus === "checking"
                  ? "text-yellow-400"
                  : gpsStatus === "background"
                  ? "text-yellow-400"
                  : "text-red-400"
              }`}
            >
              {gpsStatus === "ok" && "Salonda ✓"}
              {gpsStatus === "checking" && "Kontrol ediliyor..."}
              {gpsStatus === "background" && "Arka planda takip ediliyor..."}
              {gpsStatus === "outside" && "Salon dışında!"}
              {gpsStatus === "error" && "GPS hatası"}
              {gpsStatus === "suspicious" && "Sahte konum tespit edildi!"}
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{"Salona mesafe"}</span>
          <span className="font-mono">
            {distance}m / {GYM_RADIUS}m max
          </span>
        </div>
      </div>

      {/* Protection indicators */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="bg-slate-800/50 rounded-lg p-2">
          <div className="text-lg mb-0.5">🔒</div>
          <div className="text-[10px] text-slate-500">Wake Lock</div>
        </div>
        <div className="bg-slate-800/50 rounded-lg p-2">
          <div className="text-lg mb-0.5">⚙️</div>
          <div className="text-[10px] text-slate-500">Service Worker</div>
        </div>
        <div className="bg-slate-800/50 rounded-lg p-2">
          <div className="text-lg mb-0.5">📍</div>
          <div className="text-[10px] text-slate-500">GPS Aktif</div>
        </div>
      </div>

      {/* Cancel button */}
      <button
        onClick={handleCancel}
        className="w-full py-3 bg-slate-800 hover:bg-red-950/50 border border-slate-700 hover:border-red-500/30 text-slate-400 hover:text-red-400 rounded-xl font-medium transition-all cursor-pointer"
      >
        {"❌ Antrenmanı İptal Et"}
      </button>
    </div>
  );
}
