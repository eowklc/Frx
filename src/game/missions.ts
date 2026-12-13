import { MatchResult, MissionDef, MissionState } from './types';

export const DAILY_MISSIONS: MissionDef[] = [
  {
    id: 'daily_play_2',
    frequency: 'daily',
    title: 'Khởi Động Đấu Trường',
    description: 'Hoàn thành 3 trận đấu với Bot (độ khó Normal trở lên).',
    metric: 'matches_played',
    target: 3,
    reward: 20,
  },
  {
    id: 'daily_win_1',
    frequency: 'daily',
    title: 'Chiến Thắng Trong Ngày',
    description: 'Giành 2 chiến thắng trước Bot (độ khó Normal trở lên).',
    metric: 'matches_won',
    target: 2,
    reward: 25,
  },
  {
    id: 'daily_skills_15',
    frequency: 'daily',
    title: 'Bậc Thầy Kỹ Năng',
    description: 'Thi triển 25 lần kỹ năng khi đấu với Bot (Normal trở lên).',
    metric: 'skills_used',
    target: 25,
    reward: 25,
  },
  {
    id: 'daily_combo_6',
    frequency: 'daily',
    title: 'Liên Hoàn Kích',
    description: 'Đạt chuỗi Combo tối thiểu 10 hits trước Bot (Normal trở lên).',
    metric: 'max_combo',
    target: 10,
    reward: 30,
  },
];

export const WEEKLY_MISSIONS: MissionDef[] = [
  {
    id: 'weekly_play_25',
    frequency: 'weekly',
    title: 'Chiến Binh Bền Bỉ',
    description: 'Hoàn thành 30 trận đấu với Bot (Normal trở lên) trong tuần.',
    metric: 'matches_played',
    target: 30,
    reward: 90,
  },
  {
    id: 'weekly_win_18',
    frequency: 'weekly',
    title: 'Bá Chủ Đấu Trường',
    description: 'Giành 25 chiến thắng trước Bot (Normal trở lên) trong tuần.',
    metric: 'matches_won',
    target: 25,
    reward: 130,
  },
  {
    id: 'weekly_hard_10',
    frequency: 'weekly',
    title: 'Thử Thách Khắc Nghiệt',
    description: 'Đánh bại Bot ở độ khó Hard hoặc Expert 15 lần.',
    metric: 'hard_plus_wins',
    target: 15,
    reward: 160,
  },
  {
    id: 'weekly_expert_5',
    frequency: 'weekly',
    title: 'Ác Mộng Của AI',
    description: 'Đánh bại Bot ở độ khó Expert 10 lần.',
    metric: 'expert_wins',
    target: 10,
    reward: 250,
  },
  {
    id: 'weekly_kills_45',
    frequency: 'weekly',
    title: 'Lưỡi Hái Tử Thần',
    description: 'Hạ gục 60 lần trước Bot (Normal trở lên) trong tuần.',
    metric: 'kills',
    target: 60,
    reward: 120,
  },
  {
    id: 'weekly_crits_100',
    frequency: 'weekly',
    title: 'Bậc Thầy Chí Mạng',
    description: 'Gây 150 đòn Chí mạng (Critical) trước Bot (Normal trở lên).',
    metric: 'crits',
    target: 150,
    reward: 110,
  },
  {
    id: 'weekly_skills_150',
    frequency: 'weekly',
    title: 'Bão Tố Kỹ Năng',
    description: 'Thi triển 220 lần kỹ năng trước Bot (Normal trở lên).',
    metric: 'skills_used',
    target: 220,
    reward: 100,
  },
  {
    id: 'weekly_dmg_100k',
    frequency: 'weekly',
    title: 'Hủy Diệt Toàn Diện',
    description: 'Gây tổng cộng 150.000 sát thương trước Bot (Normal trở lên).',
    metric: 'damage_dealt',
    target: 150000,
    reward: 190,
  },
  {
    id: 'weekly_combo_18',
    frequency: 'weekly',
    title: 'Vũ Điệu Vô Tận',
    description: 'Thực hiện chuỗi Combo 20 hits trở lên trước Bot (Normal trở lên).',
    metric: 'max_combo',
    target: 20,
    reward: 150,
  },
  {
    id: 'weekly_blitz_5',
    frequency: 'weekly',
    title: 'Tốc Chiến Tốc Thắng',
    description: 'Thắng 8 trận trước Bot Hard hoặc Expert dưới 45 giây.',
    metric: 'fast_wins',
    target: 8,
    reward: 180,
  },
];

export const ALL_MISSIONS: MissionDef[] = [...DAILY_MISSIONS, ...WEEKLY_MISSIONS];

export function getDailyPeriodKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeeklyPeriodKey(date = new Date()): string {
  const temp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((temp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function createInitialMissionState(date = new Date()): MissionState {
  return {
    dailyPeriodKey: getDailyPeriodKey(date),
    weeklyPeriodKey: getWeeklyPeriodKey(date),
    dailyProgress: {},
    dailyClaimed: [],
    weeklyProgress: {},
    weeklyClaimed: [],
  };
}

export function syncMissionPeriods(state?: Partial<MissionState>, date = new Date()): MissionState {
  const todayKey = getDailyPeriodKey(date);
  const weekKey = getWeeklyPeriodKey(date);

  const sameDay = state?.dailyPeriodKey === todayKey;
  const sameWeek = state?.weeklyPeriodKey === weekKey;

  return {
    dailyPeriodKey: todayKey,
    weeklyPeriodKey: weekKey,
    dailyProgress: sameDay && state?.dailyProgress ? { ...state.dailyProgress } : {},
    dailyClaimed: sameDay && Array.isArray(state?.dailyClaimed) ? [...state.dailyClaimed] : [],
    weeklyProgress: sameWeek && state?.weeklyProgress ? { ...state.weeklyProgress } : {},
    weeklyClaimed: sameWeek && Array.isArray(state?.weeklyClaimed) ? [...state.weeklyClaimed] : [],
  };
}

export function applyMatchToMissions(prevState: MissionState, result: MatchResult): MissionState {
  const synced = syncMissionPeriods(prevState);

  // Anti-exploit: Only AI-vs-Player modes (Normal+) count toward coin-rewarding missions!
  if (
    result.mode === 'local_1v1' ||
    result.mode === 'online_host' ||
    result.mode === 'online_guest' ||
    result.botDifficulty === 'easy'
  ) {
    return synced;
  }

  const updateSet = (
    list: MissionDef[],
    progressMap: Record<string, number>
  ): Record<string, number> => {
    const next = { ...progressMap };
    for (const mission of list) {
      const curr = next[mission.id] || 0;
      let updated = curr;
      switch (mission.metric) {
        case 'matches_played':
          updated = curr + 1;
          break;
        case 'matches_won':
          updated = curr + (result.winner === 'p1' ? 1 : 0);
          break;
        case 'kills':
          updated = curr + result.p1Stats.kills;
          break;
        case 'crits':
          updated = curr + result.p1Stats.critsLanded;
          break;
        case 'skills_used':
          updated = curr + result.p1Stats.skillsUsed;
          break;
        case 'damage_dealt':
          updated = curr + result.p1Stats.damageDealt;
          break;
        case 'max_combo':
          updated = Math.max(curr, result.p1Stats.maxCombo);
          break;
        case 'hard_plus_wins':
          updated =
            curr +
            (result.winner === 'p1' &&
            (result.botDifficulty === 'hard' || result.botDifficulty === 'expert')
              ? 1
              : 0);
          break;
        case 'expert_wins':
          updated =
            curr +
            (result.winner === 'p1' && result.botDifficulty === 'expert' ? 1 : 0);
          break;
        case 'fast_wins':
          updated =
            curr +
            (result.winner === 'p1' &&
            (result.botDifficulty === 'hard' || result.botDifficulty === 'expert') &&
            result.durationSeconds <= 45
              ? 1
              : 0);
          break;
      }
      next[mission.id] = Math.min(mission.target, updated);
    }
    return next;
  };

  return {
    ...synced,
    dailyProgress: updateSet(DAILY_MISSIONS, synced.dailyProgress),
    weeklyProgress: updateSet(WEEKLY_MISSIONS, synced.weeklyProgress),
  };
}

export function countClaimableMissions(state: MissionState): number {
  const synced = syncMissionPeriods(state);
  let count = 0;
  for (const m of DAILY_MISSIONS) {
    if ((synced.dailyProgress[m.id] || 0) >= m.target && !synced.dailyClaimed.includes(m.id)) {
      count += 1;
    }
  }
  for (const m of WEEKLY_MISSIONS) {
    if ((synced.weeklyProgress[m.id] || 0) >= m.target && !synced.weeklyClaimed.includes(m.id)) {
      count += 1;
    }
  }
  return count;
}
