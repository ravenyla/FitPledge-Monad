"use client";

interface WeeklyProgressProps {
  checkInCount: number;
  weeklyGoal: number;
  daysRemaining: number;
  cycleStart: number; // unix timestamp
  hasCheckedInToday: boolean;
  canSettle: boolean;
  onSettle: () => void;
  isSettling: boolean;
}

export default function WeeklyProgress({
  checkInCount,
  weeklyGoal,
  daysRemaining,
  cycleStart,
  hasCheckedInToday,
  canSettle,
  onSettle,
  isSettling,
}: WeeklyProgressProps) {
  const progress = weeklyGoal > 0 ? Math.min((checkInCount / weeklyGoal) * 100, 100) : 0;
  const goalMet = checkInCount >= weeklyGoal;

  // Calculate 7 day grid from cycleStart
  const days = [];
  const cycleStartDate = new Date(cycleStart * 1000);
  const dayNames = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
  const now = new Date();

  for (let i = 0; i < 7; i++) {
    const date = new Date(cycleStartDate);
    date.setDate(date.getDate() + i);
    const isPast = date < now && date.toDateString() !== now.toDateString();
    const isToday = date.toDateString() === now.toDateString();
    const isFuture = date > now && !isToday;
    days.push({
      name: dayNames[date.getDay() === 0 ? 6 : date.getDay() - 1],
      date: date.getDate(),
      isPast,
      isToday,
      isFuture,
    });
  }

  let checksShown = 0;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-white">{"📅 Haftalık İlerleme"}</h3>
        <span className="text-sm font-medium bg-gradient-to-r from-purple-400 to-violet-400 bg-clip-text text-transparent">
          {checkInCount}/{weeklyGoal} gün
        </span>
      </div>

      {/* 7-Day Grid */}
      <div className="grid grid-cols-7 gap-2">
        {days.map((day, i) => {
          const isChecked = day.isPast && checksShown < checkInCount;
          const isTodayChecked = day.isToday && hasCheckedInToday;
          if (isChecked) checksShown++;

          return (
            <div
              key={i}
              className={`flex flex-col items-center p-2 rounded-xl text-center transition-all ${
                isTodayChecked || isChecked
                  ? "bg-green-950/40 border border-green-500/30"
                  : day.isToday
                  ? "bg-purple-950/40 border border-purple-500/30"
                  : day.isFuture
                  ? "bg-slate-800/50 border border-slate-700/30"
                  : "bg-slate-800/50 border border-slate-700/30"
              }`}
            >
              <span className="text-[10px] text-slate-500 uppercase">
                {day.name}
              </span>
              <span
                className={`text-lg font-bold mt-0.5 ${
                  isTodayChecked || isChecked
                    ? "text-green-400"
                    : day.isToday
                    ? "text-purple-400"
                    : "text-slate-600"
                }`}
              >
                {isTodayChecked || isChecked ? "✓" : day.date}
              </span>
            </div>
          );
        })}
      </div>

      {/* Progress Bar */}
      <div>
        <div className="flex justify-between text-xs text-slate-500 mb-1.5">
          <span>{"İlerleme"}</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="w-full bg-slate-800 rounded-full h-3 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 border border-transparent ${
              goalMet
                ? "bg-gradient-to-r from-green-500 to-emerald-400"
                : "bg-gradient-to-r from-purple-600 to-violet-500"
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Status */}
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-2">
          {goalMet ? (
            <span className="text-green-400 font-medium">{"🎉 Hedef tamamlandı!"}</span>
          ) : (
            <span className="text-slate-400">
              {`${weeklyGoal - checkInCount} gün daha gerekiyor`}
            </span>
          )}
        </div>
        <span className="text-xs font-mono text-slate-400 bg-slate-800 px-2 py-1 rounded">
          {daysRemaining > 0 ? `${daysRemaining} gün kaldı` : "Döngü tamamlandı"}
        </span>
      </div>

      {/* Settle Button */}
      {canSettle && (
        <button
          onClick={onSettle}
          disabled={isSettling}
          className={`w-full py-3.5 rounded-xl font-bold transition-all transform hover:scale-[1.01] cursor-pointer ${
            goalMet
              ? "bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white shadow-lg shadow-green-500/20"
              : "bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white shadow-lg shadow-red-500/20"
          } disabled:opacity-50 disabled:scale-100`}
        >
          {isSettling
            ? "⏳ İşleniyor..."
            : goalMet
            ? "⭐ Haftayı Bitir ve Başarı Puanı Kazan"
            : "⚠️ Haftayı Kapat (Ceza Kesilecek)"}
        </button>
      )}
    </div>
  );
}
