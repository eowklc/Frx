import React, { useState } from 'react';
import { ArrowLeft, Calendar, CalendarRange, Check, Coins, Gift } from 'lucide-react';
import { DAILY_MISSIONS, WEEKLY_MISSIONS, syncMissionPeriods } from '../game/missions';
import { soundEngine } from '../game/audio';
import { MissionFrequency, MissionState } from '../game/types';

interface MissionsScreenProps {
  coins: number;
  missions: MissionState;
  onClaimMission: (missionId: string, frequency: MissionFrequency) => void;
  onClaimAll: (frequency: MissionFrequency) => void;
  onBack: () => void;
}

export const MissionsScreen: React.FC<MissionsScreenProps> = ({
  coins,
  missions,
  onClaimMission,
  onClaimAll,
  onBack,
}) => {
  const [tab, setTab] = useState<MissionFrequency>('daily');
  const synced = syncMissionPeriods(missions);

  const list = tab === 'daily' ? DAILY_MISSIONS : WEEKLY_MISSIONS;
  const progressMap = tab === 'daily' ? synced.dailyProgress : synced.weeklyProgress;
  const claimedList = tab === 'daily' ? synced.dailyClaimed : synced.weeklyClaimed;

  const claimableInTab = list.filter(
    (m) => (progressMap[m.id] || 0) >= m.target && !claimedList.includes(m.id)
  );

  const dailyClaimableCount = DAILY_MISSIONS.filter(
    (m) => (synced.dailyProgress[m.id] || 0) >= m.target && !synced.dailyClaimed.includes(m.id)
  ).length;
  const weeklyClaimableCount = WEEKLY_MISSIONS.filter(
    (m) => (synced.weeklyProgress[m.id] || 0) >= m.target && !synced.weeklyClaimed.includes(m.id)
  ).length;

  return (
    <div className="min-h-screen bg-[#0B0D14] text-slate-100 p-6 md:p-8 max-w-5xl mx-auto flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              soundEngine.playSfx('click');
              onBack();
            }}
            className="flex items-center gap-2 px-4 py-2 bg-[#141824] hover:bg-[#1E2436] border border-slate-700 rounded-lg text-sm font-medium transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div>
            <h1 className="font-display text-3xl font-bold uppercase tracking-wide text-white">
              Missions & Rewards
            </h1>
            <p className="text-xs text-slate-400">
              Chỉ tính tiến độ khi đấu 1P vs Bot (độ khó Normal trở lên) để nhận Chaos Coins
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 px-4 py-2 bg-[#141824] border border-slate-800 rounded-lg">
          <Coins className="w-4 h-4 text-amber-400" />
          <span className="font-mono-num text-base font-bold text-amber-300">
            {coins.toLocaleString()}
          </span>
        </div>
      </header>

      {/* Tabs + Claim All */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-[#141824] border border-slate-800 rounded-lg">
          <button
            onClick={() => {
              soundEngine.playSfx('click');
              setTab('daily');
            }}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors flex items-center gap-2 ${
              tab === 'daily'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Calendar className="w-4 h-4" />
            Hàng Ngày
            {dailyClaimableCount > 0 && (
              <span className="font-mono-num text-xs font-bold px-1.5 py-0.5 rounded bg-red-600 text-white">
                {dailyClaimableCount}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              soundEngine.playSfx('click');
              setTab('weekly');
            }}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors flex items-center gap-2 ${
              tab === 'weekly'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <CalendarRange className="w-4 h-4" />
            Hàng Tuần
            {weeklyClaimableCount > 0 && (
              <span className="font-mono-num text-xs font-bold px-1.5 py-0.5 rounded bg-red-600 text-white">
                {weeklyClaimableCount}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-xs text-slate-400 font-mono-num">
            {tab === 'daily'
              ? `Chu kỳ ngày: ${synced.dailyPeriodKey}`
              : `Chu kỳ tuần: ${synced.weeklyPeriodKey}`}
          </span>
          {claimableInTab.length > 0 && (
            <button
              onClick={() => {
                soundEngine.playSfx('buy');
                onClaimAll(tab);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm rounded-lg transition-colors"
            >
              <Gift className="w-4 h-4" />
              Nhận Tất Cả ({claimableInTab.length})
            </button>
          )}
        </div>
      </div>

      {/* Mission Cards */}
      <div className="space-y-3">
        {list.map((mission) => {
          const current = Math.min(mission.target, progressMap[mission.id] || 0);
          const isCompleted = current >= mission.target;
          const isClaimed = claimedList.includes(mission.id);
          const pct = Math.round((current / mission.target) * 100);

          return (
            <div
              key={mission.id}
              className={`bg-[#141824] border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                isClaimed
                  ? 'border-slate-800/70 opacity-75'
                  : isCompleted
                    ? 'border-emerald-500/50'
                    : 'border-slate-800'
              }`}
            >
              <div className="flex-1 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">{mission.title}</h2>
                    <p className="text-xs text-slate-400">{mission.description}</p>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono-num text-sm font-bold text-amber-400 shrink-0">
                    <Coins className="w-4 h-4" />
                    +{mission.reward}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono-num">
                    <span className="text-slate-400">Tiến độ</span>
                    <span className={isCompleted ? 'text-emerald-400 font-bold' : 'text-slate-200'}>
                      {current.toLocaleString()} / {mission.target.toLocaleString()} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className={`h-full transition-all ${
                        isClaimed
                          ? 'bg-slate-600'
                          : isCompleted
                            ? 'bg-emerald-500'
                            : 'bg-amber-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="sm:w-40 shrink-0">
                {isClaimed ? (
                  <div className="w-full py-2.5 px-4 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-400 text-xs font-semibold flex items-center justify-center gap-1.5">
                    <Check className="w-4 h-4 text-emerald-400" />
                    Đã nhận thưởng
                  </div>
                ) : isCompleted ? (
                  <button
                    onClick={() => {
                      soundEngine.playSfx('buy');
                      onClaimMission(mission.id, mission.frequency);
                    }}
                    className="w-full py-2.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Gift className="w-4 h-4" />
                    Nhận Thưởng
                  </button>
                ) : (
                  <div className="w-full py-2.5 px-4 rounded-lg bg-[#0F131F] border border-slate-800 text-slate-500 text-xs font-semibold text-center">
                    Chưa hoàn thành
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
