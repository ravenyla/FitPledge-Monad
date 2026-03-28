"use client";

import { useState } from "react";
import { useWriteContract } from "wagmi";
import { parseEther, keccak256, toHex } from "viem";
import { FIT_PLEDGE_ADDRESS, FIT_PLEDGE_ABI } from "@/lib/contract";
import { parseGoogleMapsUrl } from "@/lib/maps";

interface RegisterFormProps {
  onSuccess: () => void;
}

export default function RegisterForm({ onSuccess }: RegisterFormProps) {
  const [gymName, setGymName] = useState("");
  const [gymLat, setGymLat] = useState<number | null>(null);
  const [gymLng, setGymLng] = useState<number | null>(null);
  const [weeklyGoal, setWeeklyGoal] = useState(4);
  const [stakeAmount, setStakeAmount] = useState("30");
  const [status, setStatus] = useState<string | null>(null);
  const [mapsLink, setMapsLink] = useState("");
  const [locationMethod, setLocationMethod] = useState<"none" | "gps" | "link">("none");

  const { writeContractAsync, isPending } = useWriteContract();

  const locationSet = gymLat !== null && gymLng !== null;

  // ─── GPS ile konum al ───
  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setStatus("❌ GPS desteklenmiyor");
      return;
    }
    setStatus("📍 Konum alınıyor...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGymLat(pos.coords.latitude);
        setGymLng(pos.coords.longitude);
        setLocationMethod("gps");
        setStatus("✅ Konum başarıyla alındı!");
      },
      (err) => {
        setStatus("❌ Konum alınamadı: " + err.message);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // ─── Google Maps linkinden konum al ───
  const handleParseMapsLink = () => {
    if (!mapsLink.trim()) {
      setStatus("❌ Lütfen bir Google Maps linki yapıştırın");
      return;
    }
    const coords = parseGoogleMapsUrl(mapsLink);
    if (coords) {
      setGymLat(coords.lat);
      setGymLng(coords.lng);
      setLocationMethod("link");
      setStatus(`✅ Konum alındı: ${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`);
    } else {
      setStatus("❌ Geçersiz Google Maps linki. Lütfen geçerli bir link yapıştırın.");
    }
  };

  // ─── Kayıt ───
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gymName || gymLat === null || gymLng === null || !stakeAmount) {
      setStatus("❌ Lütfen tüm alanları doldurun");
      return;
    }

    if (parseFloat(stakeAmount) < 30) {
      setStatus("❌ Minimum 30 MON kilitlemelisiniz.");
      return;
    }

    try {
      setStatus("⏳ Kayıt işlemi gönderiliyor...");

      const gymIdStr = `${gymName}:${gymLat.toFixed(6)}:${gymLng.toFixed(6)}`;
      const gymId = keccak256(toHex(gymIdStr));

      await writeContractAsync({
        address: FIT_PLEDGE_ADDRESS,
        abi: FIT_PLEDGE_ABI,
        functionName: "register",
        args: [gymId, weeklyGoal],
        value: parseEther(stakeAmount),
      });

      setStatus("✅ Kayıt başarılı!");

      localStorage.setItem(
        "fitpledge_gym",
        JSON.stringify({
          gymId: gymIdStr,
          gymIdHash: gymId,
          gymName,
          lat: gymLat,
          lng: gymLng,
        })
      );

      setTimeout(onSuccess, 2000);
    } catch (err: any) {
      setStatus(`❌ Hata: ${err?.shortMessage || err?.message || "Bilinmeyen hata"}`);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl p-6 max-w-lg mx-auto">
      <div className="text-center mb-6">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-br from-purple-500 to-violet-700 flex items-center justify-center shadow-lg shadow-purple-500/30">
          <span className="text-2xl">🏋️</span>
        </div>
        <h2 className="text-2xl font-bold text-white">{"FitPledge'e Kayıt Ol"}</h2>
        <p className="text-sm text-slate-400 mt-2">
          {"Spor salonunu kaydet, haftalık hedefini belirle ve MON kilitle"}
        </p>
      </div>

      <form onSubmit={handleRegister} className="space-y-5">
        {/* Gym Name */}
        <div>
          <label className="block text-sm font-medium text-slate-400 mb-1.5">
            {"🏢 Spor Salonu Adı"}
          </label>
          <input
            type="text"
            value={gymName}
            onChange={(e) => setGymName(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3.5 text-white focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors"
            placeholder="ör: Gold Gym Ankara"
            required
          />
        </div>

        {/* Location — 2 Options */}
        <div>
          <label className="block text-sm font-medium text-slate-400 mb-3">
            {"📍 Spor Salonu Konumu"}
          </label>

          <div className="space-y-3">
            {/* Option 1: GPS */}
            <button
              type="button"
              onClick={handleGetLocation}
              className={`w-full py-3.5 rounded-xl font-medium transition-all cursor-pointer border ${
                locationMethod === "gps"
                  ? "bg-purple-950/50 border-purple-500/50 text-purple-300"
                  : "bg-slate-800 border-slate-700 text-slate-300 hover:border-purple-500/30"
              }`}
            >
              {locationMethod === "gps" && locationSet
                ? `📍 GPS Konumu Alındı (${gymLat!.toFixed(4)}, ${gymLng!.toFixed(4)})`
                : "📍 Mevcut Konumumu Kullan (GPS)"}
            </button>

            {/* Divider */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-slate-700" />
              <span className="text-xs text-slate-500">veya</span>
              <div className="flex-1 h-px bg-slate-700" />
            </div>

            {/* Option 2: Google Maps Link */}
            <div
              className={`rounded-xl border p-3 transition-all ${
                locationMethod === "link"
                  ? "bg-purple-950/50 border-purple-500/50"
                  : "bg-slate-800 border-slate-700"
              }`}
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={mapsLink}
                  onChange={(e) => setMapsLink(e.target.value)}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-white text-sm focus:outline-none focus:border-purple-500 transition-colors"
                  placeholder="Google Maps linkini yapıştırın..."
                />
                <button
                  type="button"
                  onClick={handleParseMapsLink}
                  className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-sm rounded-lg font-medium transition-all cursor-pointer whitespace-nowrap"
                >
                  {"Kaydet"}
                </button>
              </div>
              {locationMethod === "link" && locationSet && (
                <p className="text-xs text-purple-400 mt-2">
                  {`✅ Konum: ${gymLat!.toFixed(4)}, ${gymLng!.toFixed(4)}`}
                </p>
              )}
            </div>
          </div>

          {/* Location status indicator */}
          {locationSet && (
            <div className="mt-3 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-400" />
              <span className="text-xs text-green-400">{"Konum kaydedildi"}</span>
            </div>
          )}
        </div>

        {/* Weekly Goal */}
        <div>
          <label className="block text-sm font-medium text-slate-400 mb-1.5">
            {`🎯 Haftalık Hedef: ${weeklyGoal} gün`}
          </label>
          <input
            type="range"
            min={3}
            max={6}
            value={weeklyGoal}
            onChange={(e) => setWeeklyGoal(Number(e.target.value))}
            className="w-full accent-purple-500"
          />
          <div className="flex justify-between text-xs text-slate-600 mt-1">
            {[3, 4, 5, 6].map((n) => (
              <span
                key={n}
                className={n === weeklyGoal ? "text-purple-400 font-bold" : ""}
              >
                {n}
              </span>
            ))}
          </div>
        </div>

        {/* Stake Amount */}
        <div>
          <label className="block text-sm font-medium text-slate-400 mb-1.5">
            {"💰 Kilitlenecek MON Miktarı"}
          </label>
          <input
            type="number"
            step="0.01"
            min="30"
            value={stakeAmount}
            onChange={(e) => setStakeAmount(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3.5 text-white focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors"
            placeholder="Minimum 30 MON"
            required
          />
          <p className="text-xs text-slate-500 mt-1.5">
            {"Hedefinizi karşılamazsanız kilitli MON'larınızdan ceza kesilir"}
          </p>
        </div>

        {/* Status */}
        {status && (
          <div className="bg-slate-800 border border-purple-700/30 rounded-xl p-3 text-sm text-slate-300">
            {status}
          </div>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={isPending || !locationSet}
          className="w-full py-4 bg-gradient-to-r from-purple-600 to-violet-700 hover:from-purple-500 hover:to-violet-600 disabled:opacity-50 text-white rounded-xl font-bold transition-all transform hover:scale-[1.01] shadow-lg shadow-purple-500/20 cursor-pointer"
        >
          {isPending
            ? "⏳ Cüzdanda Onay Bekleniyor..."
            : !locationSet
            ? "📍 Önce salon konumunu seçin"
            : "🚀 Kayıt Ol & MON Kilitle"}
        </button>
      </form>
    </div>
  );
}
