"use client";

import { useState, useCallback } from "react";
import {
  useAccount,
  useReadContract,
  useWriteContract,
  useConnect,
  useDisconnect,
  useBalance,
} from "wagmi";
import { formatEther, parseEther } from "viem";
import { monadTestnet } from "./Providers";
import { FIT_PLEDGE_ADDRESS, FIT_PLEDGE_ABI } from "@/lib/contract";
import { startSession, getActiveSession, clearSession } from "@/lib/session";
import RegisterForm from "./RegisterForm";
import QRScanner from "./QRScanner";
import ActiveSession from "./ActiveSession";
import WeeklyProgress from "./WeeklyProgress";

export default function Dashboard() {
  const { address, isConnected, chain } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const [showQR, setShowQR] = useState(false);
  const [activeSession, setActiveSession] = useState(getActiveSession());
  const [txStatus, setTxStatus] = useState<string | null>(null);

  const { data: balanceData, refetch: refetchBalance } = useBalance({
    address,
    query: { enabled: !!address },
  });

  const {
    data: profileData,
    refetch: refetchProfile,
    isLoading: isProfileLoading,
  } = useReadContract({
    address: FIT_PLEDGE_ADDRESS,
    abi: FIT_PLEDGE_ABI,
    functionName: "getUserProfile",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const { data: currentCycle } = useReadContract({
    address: FIT_PLEDGE_ADDRESS,
    abi: FIT_PLEDGE_ABI,
    functionName: "getCurrentCycle",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const cycleNum = currentCycle !== undefined ? Number(currentCycle) : 0;
  const { data: weeklyRecord, refetch: refetchWeekly } = useReadContract({
    address: FIT_PLEDGE_ADDRESS,
    abi: FIT_PLEDGE_ABI,
    functionName: "getWeeklyRecord",
    args: address ? [address, BigInt(cycleNum)] : undefined,
    query: { enabled: !!address && currentCycle !== undefined },
  });

  const { data: checkedToday, refetch: refetchCheckedToday } = useReadContract({
    address: FIT_PLEDGE_ADDRESS,
    abi: FIT_PLEDGE_ABI,
    functionName: "hasCheckedInToday",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const { data: daysRemaining } = useReadContract({
    address: FIT_PLEDGE_ADDRESS,
    abi: FIT_PLEDGE_ABI,
    functionName: "getDaysRemainingInCycle",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });
  
  // ─── Pool Data ───
  const { data: totalRewardPoolData, refetch: refetchPool } = useReadContract({
    address: FIT_PLEDGE_ADDRESS,
    abi: FIT_PLEDGE_ABI,
    functionName: "totalRewardPool",
    query: { enabled: !!address },
  });

  const { data: totalUnredeemedPointsData, refetch: refetchPoints } = useReadContract({
    address: FIT_PLEDGE_ADDRESS,
    abi: FIT_PLEDGE_ABI,
    functionName: "totalUnredeemedPoints",
    query: { enabled: !!address },
  });

  const { writeContractAsync, isPending } = useWriteContract();

  const profile = profileData as
    | [string, bigint, number, boolean, bigint, bigint, bigint, number]
    | undefined;
  const isRegistered = profile?.[3] ?? false;
  const stakedAmount = profile?.[1] ?? 0n;
  const weeklyGoal = profile?.[2] ?? 0;
  const cycleStart = profile?.[5] ?? 0n;
  const successPoints = Number(profile?.[6] ?? 0n);
  const currentStreak = Number(profile?.[7] ?? 0);

  const weekRecord = weeklyRecord as [number, boolean] | undefined;
  const checkInCount = weekRecord?.[0] ?? 0;
  const isSettled = weekRecord?.[1] ?? false;

  const totalRewardPool = totalRewardPoolData as bigint ?? 0n;
  const totalUnredeemedPoints = Number(totalUnredeemedPointsData ?? 0n);
  
  // Calculate point value: 1 point = pool / total points
  const pointValueBigInt = totalUnredeemedPoints > 0 
    ? totalRewardPool / BigInt(totalUnredeemedPoints) 
    : 0n;
  const pointValueFormatted = parseFloat(formatEther(pointValueBigInt)).toFixed(4);
  const potentialReward = parseFloat(formatEther(pointValueBigInt * BigInt(successPoints))).toFixed(4);

  // Bonus Multiplier Text
  let streakBonusText = "Normal Kazanım";
  if (currentStreak >= 8) streakBonusText = "🔥 +%10 KAZANÇ (Iron Chad)";
  else if (currentStreak >= 4) streakBonusText = "🔥 +%5 KAZANÇ (Chad)";

  const handleQRScan = useCallback(
    (gymData: { gymId: string; gymName: string; lat: number; lng: number }) => {
      setShowQR(false);

      const savedGym = localStorage.getItem("fitpledge_gym");
      if (savedGym) {
        const gym = JSON.parse(savedGym);
        const scannedGymIdStr = `${gymData.gymName}:${gymData.lat.toFixed(6)}:${gymData.lng.toFixed(6)}`;
        if (gym.gymId !== scannedGymIdStr) {
          setTxStatus("❌ Bu QR kod kayıtlı spor salonunuza ait değil!");
          setTimeout(() => setTxStatus(null), 4000);
          return;
        }
      }

      const session = startSession(
        gymData.gymId,
        gymData.gymName,
        gymData.lat,
        gymData.lng
      );
      setActiveSession(session);
    },
    []
  );

  const handleSessionComplete = useCallback(async () => {
    try {
      setTxStatus("Check-in kaydediliyor...");
      const savedGym = localStorage.getItem("fitpledge_gym");
      if (!savedGym) throw new Error("Gym data not found");
      const gym = JSON.parse(savedGym);

      await writeContractAsync({
        address: FIT_PLEDGE_ADDRESS,
        abi: FIT_PLEDGE_ABI,
        functionName: "checkIn",
        args: [gym.gymIdHash as `0x${string}`],
      });

      setTxStatus("✅ Antrenman başarıyla kaydedildi!");
      clearSession();
      setActiveSession(null);
      setTimeout(() => {
        refetchWeekly();
        refetchCheckedToday();
        refetchProfile();
        setTxStatus(null);
      }, 3000);
    } catch (err: any) {
      setTxStatus(`❌ Hata: ${err?.shortMessage || err?.message || "Bilinmeyen hata"}`);
      clearSession();
      setActiveSession(null);
      setTimeout(() => setTxStatus(null), 5000);
    }
  }, [writeContractAsync, refetchWeekly, refetchCheckedToday, refetchProfile]);

  const handleSessionCancel = useCallback(() => {
    clearSession();
    setActiveSession(null);
    setTxStatus("❌ Antrenman iptal edildi (salon dışına çıkıldı)");
    setTimeout(() => setTxStatus(null), 4000);
  }, []);

  const handleSettle = async () => {
    if (!address) return;
    try {
      setTxStatus("Hafta sonuçlandırılıyor...");
      await writeContractAsync({
        address: FIT_PLEDGE_ADDRESS,
        abi: FIT_PLEDGE_ABI,
        functionName: "settleCycle",
        args: [address],
      });
      setTxStatus("✅ Hafta sonuçlandırıldı! Hedef tuttuysa Başarı Puanı kazandınız.");
      setTimeout(() => {
        refetchProfile();
        refetchWeekly();
        refetchBalance();
        refetchPool();
        refetchPoints();
        setTxStatus(null);
      }, 3000);
    } catch (err: any) {
      setTxStatus(`❌ Hata: ${err?.shortMessage || err?.message || "Bilinmeyen hata"}`);
      setTimeout(() => setTxStatus(null), 5000);
    }
  };

  const handleRedeem = async () => {
    if (successPoints === 0) return;
    try {
      setTxStatus("Ödüller çekiliyor...");
      await writeContractAsync({
        address: FIT_PLEDGE_ADDRESS,
        abi: FIT_PLEDGE_ABI,
        functionName: "redeemPoints",
        args: [BigInt(successPoints)],
      });
      setTxStatus(`✅ ${potentialReward} MON kazanıldı!`);
      setTimeout(() => {
        refetchProfile();
        refetchBalance();
        refetchPool();
        refetchPoints();
        setTxStatus(null);
      }, 3000);
    } catch (err: any) {
      setTxStatus(`❌ Hata: ${err?.shortMessage || err?.message || "Bilinmeyen hata"}`);
      setTimeout(() => setTxStatus(null), 5000);
    }
  };

  const handlePause = async () => {
    try {
      setTxStatus("Takvim 1 hafta donduruluyor (10 MON ücret)...");
      await writeContractAsync({
        address: FIT_PLEDGE_ADDRESS,
        abi: FIT_PLEDGE_ABI,
        functionName: "pauseCycle",
        value: parseEther("10"),
      });
      setTxStatus("✅ Tatil modu aktif! Seriniz ve teminatınız korundu.");
      setTimeout(() => {
        refetchProfile();
        refetchBalance();
        setTxStatus(null);
      }, 3000);
    } catch (err: any) {
      setTxStatus(`❌ Hata: ${err?.shortMessage || err?.message || "Bilinmeyen hata"}`);
      setTimeout(() => setTxStatus(null), 5000);
    }
  };

  const handleWithdraw = async () => {
    try {
      setTxStatus("Ana para çekiliyor...");
      await writeContractAsync({
        address: FIT_PLEDGE_ADDRESS,
        abi: FIT_PLEDGE_ABI,
        functionName: "withdraw",
      });
      setTxStatus("✅ Ana para çekildi ve sistemden çıkıldı.");
      setTimeout(() => {
        refetchProfile();
        refetchBalance();
        setTxStatus(null);
      }, 3000);
    } catch (err: any) {
      setTxStatus(`❌ Hata: ${err?.shortMessage || err?.message || "Bilinmeyen hata"}`);
      setTimeout(() => setTxStatus(null), 5000);
    }
  };

  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] p-6">
        <div className="bg-slate-900 border border-slate-800 p-10 rounded-2xl shadow-2xl max-w-md w-full text-center">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-purple-500 via-violet-600 to-indigo-700 flex items-center justify-center shadow-lg shadow-purple-500/30">
            <span className="text-3xl font-black text-white">M</span>
          </div>
          <h2 className="text-3xl font-extrabold mb-2 bg-gradient-to-r from-purple-400 to-violet-500 bg-clip-text text-transparent">
            FitPledge
          </h2>
          <p className="text-sm text-violet-400 font-medium mb-2">
            Powered by Monad Testnet
          </p>
          <p className="text-slate-400 text-sm mb-8">
            {"Spora git, MON kilitli tut, gitmeyenlerin MON'larını kazan!"}
          </p>
          <button
            onClick={() => connect({ connector: connectors[0] })}
            className="w-full py-4 bg-gradient-to-r from-purple-600 to-violet-700 hover:from-purple-500 hover:to-violet-600 text-white rounded-xl font-bold transition-all transform hover:scale-[1.02] shadow-lg shadow-purple-500/25 cursor-pointer"
          >
            {"🔗 Cüzdanı Bağla"}
          </button>
        </div>
      </div>
    );
  }

  const shortAddress = address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "";
  const isWrongNetwork = chain?.id !== monadTestnet.id;

  if (!isProfileLoading && !isRegistered) {
    return (
      <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-6 w-full">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-violet-700 flex items-center justify-center">
              <span className="text-lg font-black text-white">M</span>
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Monad Testnet</p>
              <p className="text-xs text-slate-500 font-mono">{shortAddress}</p>
            </div>
          </div>
          <button
            onClick={() => disconnect()}
            className="text-sm text-slate-400 hover:text-red-400 border border-slate-700 px-4 py-2 rounded-lg transition-all cursor-pointer"
          >
            {"Çıkış"}
          </button>
        </div>
        <RegisterForm onSuccess={() => refetchProfile()} />
      </div>
    );
  }

  if (activeSession && activeSession.isActive) {
    return (
      <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-6 w-full">
        <ActiveSession
          gymName={activeSession.gymName}
          gymLat={activeSession.gymLat}
          gymLng={activeSession.gymLng}
          onComplete={handleSessionComplete}
          onCancel={handleSessionCancel}
        />
      </div>
    );
  }

  const canSettle = cycleNum > 0 && !isSettled;

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-6 w-full">
      {showQR && (
        <QRScanner
          onScanSuccess={handleQRScan}
          onClose={() => setShowQR(false)}
        />
      )}

      {/* ─── Header ─── */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl p-5">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-violet-700 flex items-center justify-center shadow-md shadow-purple-500/20">
              <span className="text-lg font-black text-white">M</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <div
                  className={`w-2 h-2 rounded-full animate-pulse ${
                    isWrongNetwork ? "bg-red-500" : "bg-green-400"
                  }`}
                />
                <span className="text-sm font-semibold text-white">
                  {isWrongNetwork ? "Yanlış Ağ!" : "Monad Testnet"}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-mono">{shortAddress}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handlePause}
              title="10 MON ödeyerek haftayı kurtar ve serini dondur"
              className="text-sm text-yellow-500/80 hover:text-yellow-400 border border-yellow-700/50 hover:border-yellow-500/50 px-4 py-2 rounded-lg transition-all cursor-pointer flex gap-1 items-center"
            >
              <span>🏖️</span> Tatil Modu
            </button>
            <button
              onClick={() => disconnect()}
              className="text-sm text-slate-400 hover:text-red-400 border border-slate-700 hover:border-red-500/50 px-4 py-2 rounded-lg transition-all cursor-pointer"
            >
              {"Çıkış"}
            </button>
          </div>
        </div>
        {isWrongNetwork && (
          <div className="mt-4 bg-red-950/50 border border-red-500/30 text-red-300 rounded-xl p-4 text-sm">
            {"⚠️ Lütfen MetaMask'tan Monad Testnet ağına geçin."}
          </div>
        )}
      </div>

      {/* ─── Rewards Pool & Streak Overview ─── */}
      <div className="bg-gradient-to-br from-indigo-950 to-slate-900 border border-indigo-500/30 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-4 opacity-10">
          <span className="text-8xl">🏆</span>
        </div>
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <h3 className="text-sm text-indigo-300 font-medium mb-1">{"ORTAK ÖDÜL HAVUZU (TVL)"}</h3>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-extrabold text-white">
                {parseFloat(formatEther(totalRewardPool)).toFixed(4)}
              </span>
              <span className="text-lg text-indigo-400 font-bold">MON</span>
            </div>
            
            <div className="mt-3 inline-flex items-center gap-2 bg-black/40 px-3 py-1.5 rounded-lg border border-indigo-500/30">
               <span className="text-sm font-bold text-orange-400">🔥 {currentStreak} Haftalık Seri</span>
               <span className="text-xs text-slate-300">| {streakBonusText}</span>
            </div>
          </div>

          <div className="bg-black/40 backdrop-blur-sm rounded-xl p-4 border border-indigo-500/20 md:min-w-[200px]">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs text-slate-300">{"BAŞARI PUANLARIN"}</span>
              <span className="text-xl font-bold text-yellow-500">⭐ {successPoints}</span>
            </div>
            
            <div className="flex justify-between items-center mb-3">
              <span className="text-xs text-slate-400">{"Değeri"}</span>
              <span className="text-sm font-bold text-green-400">~{potentialReward} MON</span>
            </div>

            <button
              onClick={handleRedeem}
              disabled={isPending || successPoints === 0}
              className="w-full py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:from-slate-800 disabled:to-slate-800 text-white text-sm font-bold rounded-lg transition-all cursor-pointer disabled:text-slate-500"
            >
              {successPoints > 0 ? "💰 Ödülleri Çek" : "Ödül Yok"}
            </button>
          </div>
        </div>
      </div>

      {/* ─── Balances Grid ─── */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-400 uppercase tracking-wider mb-2">
            {"CÜZDAN BAKİYESİ"}
          </p>
          <p className="text-2xl font-bold text-white">
            {balanceData ? parseFloat(formatEther(balanceData.value)).toFixed(4) : "0.0000"}
          </p>
          <p className="text-xs text-slate-500 mt-1">MON</p>
        </div>
        
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 relative overflow-hidden group">
          <p className="text-xs text-slate-400 uppercase tracking-wider mb-2">
            {"KİLİTLİ TEMİNAT"}
          </p>
          <p className="text-2xl font-bold text-white">
            {formatEther(BigInt(stakedAmount))}
          </p>
          <div className="flex justify-between items-center mt-1">
            <p className="text-xs text-slate-500">MON</p>
            <button 
              onClick={handleWithdraw}
              disabled={isPending || successPoints > 0 || (currentCycle !== undefined && !isSettled)}
              className="text-[10px] text-red-500 hover:bg-red-500/10 px-2 py-1 rounded transition-colors disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
              title={successPoints > 0 ? "Önce ödüllerinizi çekin" : !isSettled ? "Önce haftayı sonuçlandırın" : "Sistemden teminatı çeker"}
            >
              Teminatı Çek
            </button>
          </div>
        </div>
      </div>

      {txStatus && (
        <div className="bg-slate-800 border border-purple-700/30 rounded-xl p-4 text-sm text-slate-200">
          {txStatus}
        </div>
      )}

      {/* ─── QR Check-in Button ─── */}
      <button
        onClick={() => setShowQR(true)}
        disabled={checkedToday === true || isWrongNetwork}
        className="w-full py-5 bg-gradient-to-r from-purple-600 to-violet-700 hover:from-purple-500 hover:to-violet-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-2xl font-bold text-lg transition-all transform hover:scale-[1.01] shadow-xl shadow-purple-500/20 cursor-pointer"
      >
        {checkedToday
          ? "✅ Bugün Zaten Check-in Yapıldı"
          : "📷 QR Okut & Antrenmana Başla"}
      </button>

      {/* ─── Weekly Progress ─── */}
      <WeeklyProgress
        checkInCount={checkInCount}
        weeklyGoal={weeklyGoal}
        daysRemaining={Number(daysRemaining ?? 0)}
        cycleStart={Number(cycleStart)}
        hasCheckedInToday={checkedToday === true}
        canSettle={canSettle}
        onSettle={handleSettle}
        isSettling={isPending}
      />

      {/* ─── Info Row ─── */}
      <div className="flex items-center justify-center text-xs text-slate-500 pt-4">
        <a
          href={`https://testnet.monadexplorer.com/address/${address}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-purple-400 hover:text-purple-300 underline underline-offset-2 flex items-center gap-1"
        >
          <span>🔍</span> Explorer'da İşlemleri Gör
        </a>
      </div>
    </div>
  );
}
