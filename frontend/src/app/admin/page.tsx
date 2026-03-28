"use client";

import { useState, useRef } from "react";
import QRCode from "qrcode";
import { keccak256, toHex } from "viem";

export default function AdminPage() {
  const [gymName, setGymName] = useState("");
  const [gymLat, setGymLat] = useState("");
  const [gymLng, setGymLng] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrText, setQrText] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gymName || !gymLat || !gymLng) return;

    const gymIdStr = `${gymName}:${gymLat}:${gymLng}`;
    const gymId = keccak256(toHex(gymIdStr));

    // QR format: FITPLEDGE:gymId:lat:lng:gymName
    const qrContent = `FITPLEDGE:${gymId}:${gymLat}:${gymLng}:${gymName}`;
    setQrText(qrContent);

    try {
      const dataUrl = await QRCode.toDataURL(qrContent, {
        width: 400,
        margin: 2,
        color: {
          dark: "#1e1b4b",
          light: "#ffffff",
        },
      });
      setQrDataUrl(dataUrl);
    } catch (err) {
      console.error("QR generation error:", err);
    }
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.download = `fitpledge-qr-${gymName.replace(/\s+/g, "_")}.png`;
    link.href = qrDataUrl;
    link.click();
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 py-12 px-4">
      <div className="max-w-lg mx-auto space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-400 to-violet-500 bg-clip-text text-transparent">
            {"🔧 Admin — QR Kod Üretici"}
          </h1>
          <p className="text-sm text-slate-400 mt-2">
            {"Spor salonları için FitPledge QR kodları oluşturun"}
          </p>
        </div>

        <form
          onSubmit={handleGenerate}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5"
        >
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1.5">
              {"🏢 Salon Adı"}
            </label>
            <input
              type="text"
              value={gymName}
              onChange={(e) => setGymName(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3.5 text-white focus:outline-none focus:border-purple-500 transition-colors"
              placeholder="ör: Gold Gym Ankara"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">
                {"📍 Enlem (Lat)"}
              </label>
              <input
                type="number"
                step="0.000001"
                value={gymLat}
                onChange={(e) => setGymLat(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3.5 text-white focus:outline-none focus:border-purple-500 transition-colors"
                placeholder="39.9208"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">
                {"📍 Boylam (Lng)"}
              </label>
              <input
                type="number"
                step="0.000001"
                value={gymLng}
                onChange={(e) => setGymLng(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3.5 text-white focus:outline-none focus:border-purple-500 transition-colors"
                placeholder="32.8541"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-4 bg-gradient-to-r from-purple-600 to-violet-700 hover:from-purple-500 hover:to-violet-600 text-white rounded-xl font-bold transition-all cursor-pointer"
          >
            {"🔲 QR Kod Oluştur"}
          </button>
        </form>

        {/* Generated QR */}
        {qrDataUrl && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-4">
            <h3 className="text-lg font-bold text-white">{gymName}</h3>
            <div className="bg-white rounded-xl p-4 inline-block mx-auto">
              <img
                src={qrDataUrl}
                alt={`QR Code for ${gymName}`}
                className="w-64 h-64"
              />
            </div>
            <p className="text-xs text-slate-500 font-mono break-all">
              {qrText}
            </p>
            <button
              onClick={handleDownload}
              className="w-full py-3 bg-green-600 hover:bg-green-500 text-white rounded-xl font-semibold transition-all cursor-pointer"
            >
              {"⬇️ QR Kodu İndir (PNG)"}
            </button>
          </div>
        )}

        <canvas ref={canvasRef} className="hidden" />

        <div className="text-center">
          <a
            href="/"
            className="text-sm text-purple-400 hover:text-purple-300 underline underline-offset-4"
          >
            {"← Ana Sayfaya Dön"}
          </a>
        </div>
      </div>
    </main>
  );
}
