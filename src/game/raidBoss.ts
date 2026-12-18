import { BotDifficulty, CharacterDef, RaidContributionEntry } from './types';

export const RAID_BOSS_ID = 'boss_void_emperor';

export const RAID_BALANCE = {
  // Base stats for Boss
  OFFLINE_HP_MULT: 2.35,
  OFFLINE_DMG_MULT: 1.15,
  OFFLINE_HP_BY_DIFFICULTY: {
    easy: 2200,
    normal: 3200,
    hard: 4300,
    expert: 5600,
  } as Record<BotDifficulty, number>,
  OFFLINE_DMG_BY_DIFFICULTY: {
    easy: 0.72,
    normal: 1.0,
    hard: 1.24,
    expert: 1.48,
  } as Record<BotDifficulty, number>,

  // Co-op Raid scaling (2-4 players)
  COOP_HP_BASE: 3600,
  COOP_HP_SCALE_BY_PLAYERS: {
    1: 1.0,
    2: 2.15,
    3: 3.1,
    4: 4.05,
  } as Record<number, number>,
  COOP_DMG_SCALE_BY_PLAYERS: {
    1: 1.0,
    2: 1.15,
    3: 1.3,
    4: 1.45,
  } as Record<number, number>,

  // 4 Phases HP Ratio thresholds (Phase 1 -> 4)
  PHASE_THRESHOLDS: [1.0, 0.75, 0.45, 0.2] as const,
  PHASES: [
    { phase: 1 as const, threshold: 1.0, name: 'Hư Không Thức Tỉnh', color: '#818CF8' },
    { phase: 2 as const, threshold: 0.75, name: 'Phá Giới Trụ Thạch', color: '#C084FC' },
    { phase: 3 as const, threshold: 0.45, name: 'Phán Quyết Hỗn Mang', color: '#F43F5E' },
    { phase: 4 as const, threshold: 0.2, name: 'Tuyệt Diệt Chung Cuộc', color: '#FACC15' },
  ],
  PHASE_NAMES: {
    1: 'Pha 1 · Hư Không Thức Tỉnh',
    2: 'Pha 2 · Phá Giới Trụ Thạch',
    3: 'Pha 3 · Phán Quyết Hỗn Mang',
    4: 'Pha 4 · Tuyệt Diệt Chung Cuộc',
  } as Record<1 | 2 | 3 | 4, string>,
  PHASE_COLORS: {
    1: '#818CF8',
    2: '#C084FC',
    3: '#F43F5E',
    4: '#FACC15',
  } as Record<1 | 2 | 3 | 4, string>,

  // Enrage configuration
  ENRAGE_SEC_OFFLINE: 150,
  ENRAGE_SEC_COOP: 210,
  ENRAGE_DMG_MULT: 1.55,
  ENRAGE_SPD_MULT: 1.28,
  ENRAGE: {
    OFFLINE_LIMIT_SEC: 150,
    COOP_LIMIT_SEC: 210,
    DAMAGE_MULT: 1.55,
    SPEED_MULT: 1.28,
  },

  // Aggro system weights
  AGGRO: {
    DAMAGE_WEIGHT: 1.0,
    SOAK_TAUNT_BONUS: 260,
    PILLAR_DAMAGE_WEIGHT: 0.9,
    REVIVE_BONUS: 340,
    DECAY_PER_SEC: 0.1,
  },

  // Raid Co-op Mechanics
  PILLARS: {
    COUNT_SMALL: 2,
    COUNT_LARGE: 3,
    BASE_HP: 420,
    HP_PER_PLAYER: 240,
    DURATION_SEC: 13.5,
    DETONATE_SEC: 13.5,
    RESPAWN_COOLDOWN_SEC: 24,
    FAIL_BLAST_DAMAGE: 240,
    SUCCESS_STUN_SEC: 3.4,
    SUCCESS_MECH_SCORE: 260,
  },
  MARKED_JUDGMENT: {
    TELEGRAPH_SEC: 3.1,
    BASE_LASER_DAMAGE: 390,
    SOAK_RADIUS: 96,
    MIN_SPLIT_DIVISOR: 1,
    SOAK_SCORE_BONUS: 180,
  },
  REVIVE: {
    BLEEDOUT_SEC: 14,
    CHANNEL_SEC: 1.75,
    HOLD_SEC: 1.75,
    CHANNEL_RADIUS: 78,
    RANGE_PX: 78,
    MAX_TEAM_REVIVES: 4,
    COOP_REVIVES_LIMIT: 4,
    REVIVE_HP_RATIO: 0.42,
    REVIVED_HP_RATIO: 0.42,
    SUPPORT_SCORE: 260,
  },

  // Reward sharing (min floor + strict 60% cap)
  REWARDS: {
    COOP_POOL_BASE: 360,
    COOP_POOL_PER_PLAYER: 120,
    COOP_POOL_PER_EXTRA_PLAYER: 120,
    FAST_CLEAR_BONUS_SEC: 130,
    FAST_CLEAR_BONUS_COINS: 120,
    NO_DEATH_BONUS_COINS: 140,
    WEIGHT_DAMAGE: 0.45,
    WEIGHT_MECHANICS: 0.25,
    WEIGHT_SUPPORT: 0.15,
    WEIGHT_SURVIVAL: 0.15,
    MIN_SHARE_FLOOR: 0.15,
    MAX_SHARE_CAP: 0.6,
  },
} as const;

export interface RaidSkillMeta {
  id: string;
  phase: 1 | 2 | 3 | 4;
  slotInPhase: 0 | 1 | 2;
  name: string;
  pattern: 'cone' | 'ring' | 'line' | 'meteor' | 'mark' | 'collapse';
  damage: number;
  radius: number;
  telegraphSec: number;
  telegraphLabel: string;
  telegraphDuration: number;
  damageMult: number;
  cooldown: number;
  color: string;
  kind: 'cone' | 'ring' | 'line' | 'pillars' | 'mark' | 'meteor' | 'collapse';
}

export const RAID_BOSS_SKILL_LIST: RaidSkillMeta[] = [
  // Phase 1 (3 skills)
  {
    id: 'rb_p1_cleave',
    phase: 1,
    slotInPhase: 0,
    name: 'Trảm Khí Hư Không',
    pattern: 'cone',
    damage: 98,
    radius: 170,
    telegraphSec: 0.85,
    telegraphLabel: 'CẢNH BÁO: TRẢM HƯ KHÔNG!',
    telegraphDuration: 0.85,
    damageMult: 1.35,
    cooldown: 3.4,
    color: '#818CF8',
    kind: 'cone',
  },
  {
    id: 'rb_p1_gravity',
    phase: 1,
    slotInPhase: 1,
    name: 'Trọng Lực Trấn Áp',
    pattern: 'ring',
    damage: 112,
    radius: 165,
    telegraphSec: 1.0,
    telegraphLabel: 'NÉ VÒNG TRÒN: TRỌNG LỰC ĐẬP!',
    telegraphDuration: 1.0,
    damageMult: 1.55,
    cooldown: 5.0,
    color: '#6366F1',
    kind: 'ring',
  },
  {
    id: 'rb_p1_bolts',
    phase: 1,
    slotInPhase: 2,
    name: 'Mưa Đạn Thâm Uyên',
    pattern: 'line',
    damage: 86,
    radius: 140,
    telegraphSec: 0.78,
    telegraphLabel: 'CẢNH BÁO: LOẠT CẦU THÂM UYÊN!',
    telegraphDuration: 0.78,
    damageMult: 1.1,
    cooldown: 4.2,
    color: '#A5B4FC',
    kind: 'line',
  },

  // Phase 2 (3 skills)
  {
    id: 'rb_p2_pillars',
    phase: 2,
    slotInPhase: 0,
    name: 'Chấn Động Hư Không',
    pattern: 'ring',
    damage: 124,
    radius: 195,
    telegraphSec: 0.95,
    telegraphLabel: 'NÉ VÒNG: CHẤN ĐỘNG HƯ KHÔNG!',
    telegraphDuration: 0.95,
    damageMult: 1.65,
    cooldown: 4.5,
    color: '#C084FC',
    kind: 'ring',
  },
  {
    id: 'rb_p2_dash',
    phase: 2,
    slotInPhase: 1,
    name: 'Ảnh Bộ Đoạt Hồn',
    pattern: 'line',
    damage: 118,
    radius: 165,
    telegraphSec: 0.85,
    telegraphLabel: 'CẢNH BÁO: ĐƯỜNG LƯỚT ĐOẠT HỒN!',
    telegraphDuration: 0.85,
    damageMult: 1.65,
    cooldown: 4.6,
    color: '#E879F9',
    kind: 'line',
  },
  {
    id: 'rb_p2_nova',
    phase: 2,
    slotInPhase: 2,
    name: 'Vòng Xoáy Hắc Ám',
    pattern: 'cone',
    damage: 126,
    radius: 205,
    telegraphSec: 1.0,
    telegraphLabel: 'LÙI XA: BÙNG NỔ HẮC ÁM!',
    telegraphDuration: 1.0,
    damageMult: 1.75,
    cooldown: 5.2,
    color: '#A855F7',
    kind: 'cone',
  },

  // Phase 3 (3 skills)
  {
    id: 'rb_p3_mark',
    phase: 3,
    slotInPhase: 0,
    name: 'Dấu Ấn Phán Quyết',
    pattern: 'mark',
    damage: 185,
    radius: 105,
    telegraphSec: 2.8,
    telegraphLabel: 'CƠ CHẾ: CHẮN ĐÒN CÙNG ĐỒNG ĐỘI ĐỂ CHIA SÁT THƯƠNG!',
    telegraphDuration: 2.8,
    damageMult: 2.2,
    cooldown: 11.5,
    color: '#F43F5E',
    kind: 'mark',
  },
  {
    id: 'rb_p3_laser',
    phase: 3,
    slotInPhase: 1,
    name: 'Quang Tuyến Tận Diệt',
    pattern: 'line',
    damage: 138,
    radius: 180,
    telegraphSec: 1.05,
    telegraphLabel: 'NHẢY NÉ: TIA HỦY DIỆT NGANG SÀN!',
    telegraphDuration: 1.05,
    damageMult: 1.9,
    cooldown: 5.0,
    color: '#FB7185',
    kind: 'line',
  },
  {
    id: 'rb_p3_meteors',
    phase: 3,
    slotInPhase: 2,
    name: 'Thiên Thạch Hư Không',
    pattern: 'meteor',
    damage: 125,
    radius: 85,
    telegraphSec: 1.0,
    telegraphLabel: 'NÉ CỘT SÁNG: THIÊN THẠCH RƠI!',
    telegraphDuration: 1.0,
    damageMult: 1.5,
    cooldown: 5.4,
    color: '#F97316',
    kind: 'meteor',
  },

  // Phase 4 (3 skills)
  {
    id: 'rb_p4_cataclysm',
    phase: 4,
    slotInPhase: 0,
    name: 'Bão Thiên Thạch Tận Thế',
    pattern: 'meteor',
    damage: 145,
    radius: 95,
    telegraphSec: 0.9,
    telegraphLabel: 'CẢNH BÁO CUỐI: MƯA THIÊN THẠCH TẬN THẾ!',
    telegraphDuration: 0.9,
    damageMult: 1.85,
    cooldown: 4.8,
    color: '#FACC15',
    kind: 'meteor',
  },
  {
    id: 'rb_p4_judgment',
    phase: 4,
    slotInPhase: 1,
    name: 'Liên Hoàn Phán Quyết',
    pattern: 'mark',
    damage: 210,
    radius: 105,
    telegraphSec: 2.5,
    telegraphLabel: 'CẢNH BÁO: CHẮN ĐÒN & PHẢN CÔNG!',
    telegraphDuration: 2.5,
    damageMult: 2.35,
    cooldown: 10.5,
    color: '#EF4444',
    kind: 'mark',
  },
  {
    id: 'rb_p4_collapse',
    phase: 4,
    slotInPhase: 2,
    name: 'Sụp Đổ Thực Tại',
    pattern: 'collapse',
    damage: 185,
    radius: 140,
    telegraphSec: 1.4,
    telegraphLabel: 'CHẠY VÀO VÙNG AN TOÀN XANH: NỔ TOÀN SÀN!',
    telegraphDuration: 1.4,
    damageMult: 2.45,
    cooldown: 7.0,
    color: '#FDE047',
    kind: 'collapse',
  },
];

export const RAID_BOSS_PHASE_SKILLS: Record<1 | 2 | 3 | 4, RaidSkillMeta[]> = {
  1: RAID_BOSS_SKILL_LIST.filter((s) => s.phase === 1),
  2: RAID_BOSS_SKILL_LIST.filter((s) => s.phase === 2),
  3: RAID_BOSS_SKILL_LIST.filter((s) => s.phase === 3),
  4: RAID_BOSS_SKILL_LIST.filter((s) => s.phase === 4),
};

export const RAID_BOSS_DEF: CharacterDef = {
  id: RAID_BOSS_ID,
  name: 'Hắc Đế Hư Không',
  title: 'Chúa Tể Dị Giới (4 Giai Đoạn)',
  archetype: 'Raid Boss · 4 Pha × 3 Tuyệt Kỹ',
  category: 'boss',
  price: 0,
  primaryColor: '#312E81',
  secondaryColor: '#020617',
  accentColor: '#F43F5E',
  isMetallic: true,
  stats: {
    hp: 3200,
    damage: 58,
    defense: 28,
    speed: 330,
    critRate: 0.16,
    jumpForce: 720,
    weight: 1.45,
  },
  passiveName: 'Bốn Tầng Tiến Hóa Hư Không',
  passiveDesc:
    'Chuyển sang Pha mới tại 75%, 45% và 20% HP; mở khóa Trụ Hư Không, Dấu Ấn Phán Quyết và Cuồng Nộ khi quá giờ.',
  rageName: 'Hư Không Vĩnh Hằng',
  rageDesc:
    'Giải phóng áp lực dị giới cường hóa tốc độ ra đòn, triệu hồi bão năng lượng và giảm hồi chiêu toàn bộ kỹ năng theo pha.',
  skills: [
    {
      id: 'rb_skill_1',
      slot: 0,
      name: 'Trảm Khí / Trụ Hư Không',
      cooldown: 4.0,
      damage: 90,
      element: 'chaos',
      description: 'Kỹ năng Pha 1–4 biến đổi theo ngưỡng HP kèm cảnh báo né đòn.',
      rageDescription: 'Tốc độ cảnh báo nhanh hơn & sát thương cộng thêm trong Cuồng Nộ.',
      color: '#818CF8',
    },
    {
      id: 'rb_skill_2',
      slot: 1,
      name: 'Trọng Lực / Dấu Ấn Phán Quyết',
      cooldown: 5.5,
      damage: 115,
      element: 'gravity',
      description: 'Chấn động diện rộng ở Pha đầu; đánh dấu chia sát thương ở Pha cuối.',
      rageDescription: 'Gia tăng bán kính ảnh hưởng và xuyên giáp nhẹ.',
      color: '#F43F5E',
    },
    {
      id: 'rb_skill_3',
      slot: 2,
      name: 'Mưa Thâm Uyên / Sụp Đổ Thực Tại',
      cooldown: 6.5,
      damage: 130,
      element: 'chaos',
      description: 'Tấn công tầm xa và đại chiêu toàn sàn ở Pha cuối.',
      rageDescription: 'Kích nổ chấn động kép buộc người chơi tìm vùng an toàn.',
      color: '#FACC15',
    },
  ],
};

export function getBossPhaseByHpRatio(hpRatio: number): 1 | 2 | 3 | 4 {
  if (hpRatio <= RAID_BALANCE.PHASE_THRESHOLDS[3]) return 4;
  if (hpRatio <= RAID_BALANCE.PHASE_THRESHOLDS[2]) return 3;
  if (hpRatio <= RAID_BALANCE.PHASE_THRESHOLDS[1]) return 2;
  return 1;
}

export function getSkillsForBossPhase(phase: 1 | 2 | 3 | 4): RaidSkillMeta[] {
  return RAID_BOSS_PHASE_SKILLS[phase] || RAID_BOSS_PHASE_SKILLS[1];
}

export function computeRaidRewardShares(
  entries: Array<{
    fighterIndex: number;
    playerName: string;
    userId?: string;
    damageDealt: number;
    mechanicScore: number;
    supportScore: number;
    survived: boolean;
  }>,
  totalCoinPool: number
): RaidContributionEntry[] {
  if (entries.length === 0) return [];
  const totalDmg = Math.max(
    1,
    entries.reduce((s, e) => s + Math.max(0, e.damageDealt), 0)
  );
  const totalMech = Math.max(
    1,
    entries.reduce((s, e) => s + Math.max(0, e.mechanicScore), 0)
  );
  const totalSupp = Math.max(
    1,
    entries.reduce((s, e) => s + Math.max(0, e.supportScore), 0)
  );
  const totalSurv = Math.max(
    1,
    entries.reduce((s, e) => s + (e.survived ? 1 : 0.25), 0)
  );

  const rawScores = entries.map((e) => {
    const dmgFrac = Math.max(0, e.damageDealt) / totalDmg;
    const mechFrac = e.mechanicScore > 0 ? e.mechanicScore / totalMech : 1 / entries.length;
    const suppFrac = e.supportScore > 0 ? e.supportScore / totalSupp : 1 / entries.length;
    const survFrac = (e.survived ? 1 : 0.25) / totalSurv;
    return (
      dmgFrac * RAID_BALANCE.REWARDS.WEIGHT_DAMAGE +
      mechFrac * RAID_BALANCE.REWARDS.WEIGHT_MECHANICS +
      suppFrac * RAID_BALANCE.REWARDS.WEIGHT_SUPPORT +
      survFrac * RAID_BALANCE.REWARDS.WEIGHT_SURVIVAL
    );
  });

  const n = entries.length;
  const floor = Math.min(RAID_BALANCE.REWARDS.MIN_SHARE_FLOOR, 1 / Math.max(1, n));
  const cap = Math.max(RAID_BALANCE.REWARDS.MAX_SHARE_CAP, 1 / Math.max(1, n));

  const sumRaw = Math.max(0.0001, rawScores.reduce((s, v) => s + v, 0));
  const shares = rawScores.map((s) => s / sumRaw);

  const locked = new Array<boolean>(n).fill(false);
  for (let iter = 0; iter < 6; iter++) {
    let fixedSum = 0;
    let freeSum = 0;
    let changed = false;
    for (let i = 0; i < n; i++) {
      if (shares[i] < floor) {
        shares[i] = floor;
        locked[i] = true;
        changed = true;
      } else if (shares[i] > cap) {
        shares[i] = cap;
        locked[i] = true;
        changed = true;
      }
      if (locked[i]) fixedSum += shares[i];
      else freeSum += shares[i];
    }
    const remaining = Math.max(0, 1 - fixedSum);
    if (freeSum > 0) {
      for (let i = 0; i < n; i++) {
        if (!locked[i]) {
          shares[i] = (shares[i] / freeSum) * remaining;
        }
      }
    }
    if (!changed) break;
  }

  const finalSum = Math.max(0.0001, shares.reduce((s, v) => s + v, 0));
  return entries.map((e, i) => {
    const share = Math.min(cap, shares[i] / finalSum);
    return {
      fighterIndex: e.fighterIndex,
      playerName: e.playerName,
      userId: e.userId,
      damageDealt: Math.round(e.damageDealt),
      mechanicScore: Math.round(e.mechanicScore),
      supportScore: Math.round(e.supportScore),
      survived: e.survived,
      shareRatio: Math.round(share * 1000) / 1000,
      coinsAwarded: Math.max(0, Math.round(totalCoinPool * share)),
    };
  });
}
