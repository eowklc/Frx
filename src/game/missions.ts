import { MatchResult, MissionDef, MissionState } from './types';

export const DAILY_MISSIONS: MissionDef[] = [
  {
    id: 'daily_play_2',
    frequency: 'daily',
    title: 'Khởi Động Đấu Trường',
    description: 'Hoàn thành 2 trận đấu trong ngày.',
    metric: 'matches_played',
    target: 2,
    reward: 20,
  },
  {
    id: 'daily_win_1',
    frequency: 'daily',
    title: 'Chiến Thắng Trong Ngày',
    description: 'Giành 1 chiến thắng ở bất kỳ chế độ nào.',
    metric: 'matches_won',
    target: 1,
    reward: 30,
  },
  {
    id: 'daily_skills_15',
    frequency: 'daily',
    title: 'Bậc Thầy Kỹ Năng',
    description: 'Thi triển 15 lần kỹ năng trong trận đấu.',
    metric: 'skills_used',
    target: 15,
    reward: 25,
  },
  {
    id: 'daily_combo_6',
    frequency: 'daily',
    title: 'Liên Hoàn Kích',
    description: 'Đạt chuỗi Combo tối thiểu 6 hits trong một trận.',
    metric: 'max_combo',
    target: 6,
    reward: 30,
  },
];

export const WEEKLY_MISSIONS: MissionDef[] = [
  {
    id: 'weekly_play_25',
    frequency: 'weekly',
    title: 'Chiến Binh Bền Bỉ',
    description: 'Hoàn thành tổng cộng 25 trận đấu trong tuần.',
    metric: 'matches_played',
    target: 25,
    reward: 650,
  },
  {
    id: 'weekly_win_18',
    frequency: 'weekly',
    title: 'Bá Chủ Đấu Trường',
    description: 'Giành tổng cộng 18 chiến thắng trong tuần.',
    metric: 'matches_won',
    target: 18,
    reward: 950,
  },
  {
    id: 'weekly_hard_10',
    frequency: 'weekly',
    title: 'Thử Thách Khắc Nghiệt',
    description: 'Đánh bại Bot ở độ khó Hard hoặc Expert 10 lần.',
    metric: 'hard_plus_wins',
    target: 10,
    reward: 1100,
  },
  {
    id: 'weekly_expert_5',
    frequency: 'weekly',
    title: 'Ác Mộng Của AI',
    description: 'Đánh bại Bot ở độ khó Expert 5 lần.',
    metric: 'expert_wins',
    target: 5,
    reward: 1600,
  },
  {
    id: 'weekly_kills_45',
    frequency: 'weekly',
    title: 'Lưỡi Hái Tử Thần',
    description: 'Hạ gục tổng cộng 45 đối thủ trong tuần.',
    metric: 'kills',
    target: 45,
    reward: 850,
  },
  {
    id: 'weekly_crits_100',
    frequency: 'weekly',
    title: 'Bậc Thầy Chí Mạng',
    description: 'Gây ra tổng cộng 100 đòn Chí mạng (Critical).',
    metric: 'crits',
    target: 100,
    reward: 800,
  },
  {
    id: 'weekly_skills_150',
    frequency: 'weekly',
    title: 'Bão Tố Kỹ Năng',
    description: 'Thi triển 150 lần kỹ năng đặc biệt trong tuần.',
    metric: 'skills_used',
    target: 150,
    reward: 750,
  },
  {
    id: 'weekly_dmg_100k',
    frequency: 'weekly',
    title: 'Hủy Diệt Toàn Diện',
    description: 'Gây tổng cộng 100.000 sát thương lên đối thủ.',
    metric: 'damage_dealt',
    target: 100000,
    reward: 1400,
  },
  {
    id: 'weekly_combo_18',
    frequency: 'weekly',
    title: 'Vũ Điệu Vô Tận',
    description: 'Thực hiện chuỗi Combo từ 18 hits trở lên trong một trận.',
    metric: 'max_combo',
    target: 18,
    reward: 1200,
  },
  {
    id: 'weekly_blitz_5',
    frequency: 'weekly',
    title: 'Tốc Chiến Tốc Thắng',
    description: 'Giành 5 chiến thắng thần tốc dưới 45 giây.',
    metric: 'fast_wins',
    target: 5,
    reward: 1250,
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
            result.mode === 'vs_bot' &&
            (result.botDifficulty === 'hard' || result.botDifficulty === 'expert')
              ? 1
              : 0);
          break;
        case 'expert_wins':
          updated =
            curr +
            (result.winner === 'p1' &&
            result.mode === 'vs_bot' &&
            result.botDifficulty === 'expert'
              ? 1
              : 0);
          break;
        case 'fast_wins':
          updated =
            curr +
            (result.winner === 'p1' && result.durationSeconds <= 45 ? 1 : 0);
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
