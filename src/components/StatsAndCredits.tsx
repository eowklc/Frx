import React from 'react';
import { ArrowLeft, Trophy, CheckCircle2, CloudRain } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/shopData';
import { WEATHER_CATALOG } from '../game/weather';
import { soundEngine } from '../game/audio';
import { PlayerStats, WeatherType } from '../game/types';

interface StatsScreenProps {
  stats: PlayerStats;
  onBack: () => void;
}

export const StatisticsScreen: React.FC<StatsScreenProps> = ({ stats, onBack }) => {
  const winRate =
    stats.matchesPlayed > 0
      ? Math.round((stats.matchesWon / stats.matchesPlayed) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-[#0B0D14] text-slate-100 p-6 md:p-8 max-w-6xl mx-auto flex flex-col gap-6">
      <header className="flex items-center gap-4 pb-5 border-b border-slate-800">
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
            Statistics & Achievements
          </h1>
          <p className="text-xs text-slate-400">Hồ sơ chiến đấu tích lũy của bạn</p>
        </div>
      </header>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
        {[
          { label: 'Trận đã đấu', val: stats.matchesPlayed },
          { label: 'Chiến thắng', val: stats.matchesWon },
          { label: 'Tỷ lệ thắng', val: `${winRate}%` },
          { label: 'Tổng Kills', val: stats.totalKills },
          { label: 'Combo cao nhất', val: `${stats.highestCombo} Hits` },
          { label: 'Tổng Crits', val: stats.totalCrits },
          { label: 'Survival Cao Nhất', val: `Wave ${stats.bestSurvivalWave || 0}` },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-[#141824] border border-slate-800 rounded-xl p-4 space-y-1"
          >
            <div className="text-xs text-slate-400">{item.label}</div>
            <div className="font-mono-num text-2xl font-bold text-white">{item.val}</div>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <h2 className="font-display text-2xl font-bold uppercase text-white flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-400" />
          Thành Tích Đấu Trường
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ACHIEVEMENTS.map((ach) => {
            const done = stats.unlockedAchievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`p-4 rounded-xl border flex items-center justify-between gap-4 ${
                  done
                    ? 'bg-emerald-950/20 border-emerald-500/40'
                    : 'bg-[#141824] border-slate-800'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">{ach.title}</span>
                    {done && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                  </div>
                  <p className="text-xs text-slate-400">{ach.description}</p>
                </div>
                <div className="font-mono-num text-sm font-bold text-amber-400 shrink-0">
                  +{ach.reward} Coins
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const CreditsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  return (
    <div className="min-h-screen bg-[#0B0D14] text-slate-100 p-6 md:p-8 max-w-5xl mx-auto flex flex-col gap-6">
      <header className="flex items-center gap-4 pb-5 border-b border-slate-800">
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
            Credits & Combat Guide
          </h1>
          <p className="text-xs text-slate-400">
            Cơ chế Combo, Rage Mode và Tương tác Thời tiết động
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-[#141824] border border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="font-display text-xl font-bold uppercase text-amber-400">
            Hệ thống Combo & Skill Cancel
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Mỗi đấu sĩ sở hữu chuỗi 3 đòn đánh thường. Nhấn <strong>Lên + Đấm</strong> hoặc đòn thứ 3 sẽ <strong>Hất tung</strong> đối thủ lên không. Bạn có thể ngắt hoạt ảnh đánh thường ngay lập tức bằng <strong>Skill 1 / 2 / 3</strong> hoặc <strong>Dash</strong> để nối chuỗi liên hoàn!
          </p>
          <ul className="text-xs text-slate-400 space-y-1.5 list-disc pl-4">
            <li>Ví dụ Combo: Đấm → Đấm → Hất tung → Nhảy → Kỹ năng 1 → Kỹ năng 2.</li>
            <li>Nhấn đúp Trái/Phải hoặc phím Dash để lướt nhanh kèm khung hình bất tử.</li>
            <li>Khi thanh Nộ đạt 100%, nhấn phím Rage để cường hóa toàn bộ 3 kỹ năng!</li>
          </ul>
        </div>

        <div className="bg-[#141824] border border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="font-display text-xl font-bold uppercase text-sky-400 flex items-center gap-2">
            <CloudRain className="w-5 h-5" />
            Tương tác Thời tiết
          </h2>
          <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
            {(Object.keys(WEATHER_CATALOG) as WeatherType[]).map((w) => {
              const meta = WEATHER_CATALOG[w];
              return (
                <div key={w} className="text-xs border-b border-slate-800 pb-2">
                  <span className="font-semibold" style={{ color: meta.color }}>
                    {meta.name}:{' '}
                  </span>
                  <span className="text-slate-300">{meta.effectSummary}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="bg-[#141824] border border-slate-800 rounded-xl p-5 text-sm text-slate-300 flex flex-wrap justify-between gap-2">
        <span>CHAOS ARENA — 2D HTML5 Canvas Fighting Game</span>
        <span className="text-slate-500">Procedural Canvas Renderer · Web Audio Synth · LocalStorage Save</span>
      </div>
    </div>
  );
};
