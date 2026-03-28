"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Html5Qrcode } from "html5-qrcode";

interface QRScannerProps {
  onScanSuccess: (gymData: {
    gymId: string;
    gymName: string;
    lat: number;
    lng: number;
  }) => void;
  onClose: () => void;
}

export default function QRScanner({ onScanSuccess, onClose }: QRScannerProps) {
  const [error, setError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerRef = useRef<string>("qr-reader-" + Date.now());

  const stopScanner = useCallback(async () => {
    if (scannerRef.current && isScanning) {
      try {
        await scannerRef.current.stop();
      } catch {
        // ignore
      }
      setIsScanning(false);
    }
  }, [isScanning]);

  useEffect(() => {
    const startScanner = async () => {
      try {
        const scanner = new Html5Qrcode(containerRef.current);
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
          },
          (decodedText) => {
            // Parse QR: FITPLEDGE:gymId:lat:lng:gymName
            const parts = decodedText.split(":");
            if (parts.length >= 5 && parts[0] === "FITPLEDGE") {
              const gymData = {
                gymId: parts[1],
                lat: parseFloat(parts[2]),
                lng: parseFloat(parts[3]),
                gymName: parts.slice(4).join(":"),
              };
              stopScanner();
              onScanSuccess(gymData);
            } else {
              setError("Geçersiz QR kod. FitPledge QR kodu olmalı.");
            }
          },
          () => {
            // ignore scan failure (no QR in frame)
          }
        );
        setIsScanning(true);
      } catch (err: any) {
        setError(
          err?.message || "Kamera erişim hatası. Lütfen kamera izni verin."
        );
      }
    };

    startScanner();

    return () => {
      stopScanner();
    };
  }, [onScanSuccess, stopScanner]);

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4">
      <div className="bg-slate-900 rounded-2xl border border-purple-800/50 p-6 w-full max-w-md">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-white">
            {"📷 QR Kod Tara"}
          </h3>
          <button
            onClick={() => {
              stopScanner();
              onClose();
            }}
            className="text-slate-400 hover:text-white text-2xl cursor-pointer"
          >
            ✕
          </button>
        </div>

        <p className="text-sm text-slate-400 mb-4">
          {"Spor salonunun girişindeki FitPledge QR kodunu kameraya gösterin."}
        </p>

        <div
          id={containerRef.current}
          className="w-full rounded-xl overflow-hidden bg-black"
          style={{ minHeight: "280px" }}
        />

        {error && (
          <div className="mt-4 bg-red-950/50 border border-red-500/30 text-red-300 rounded-xl p-3 text-sm">
            {error}
          </div>
        )}

        <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
          <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          {isScanning ? "Kamera aktif, QR kod bekleniyor..." : "Kamera başlatılıyor..."}
        </div>
      </div>
    </div>
  );
}
