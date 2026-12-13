import { BuffInstance, CharacterDef, ElementType, FighterAnimState } from './types';

export interface ActiveHitbox {
  active: boolean;
  offsetX: number;
  offsetY: number;
  w: number;
  h: number;
  damage: number;
  knockbackX: number;
  knockbackY: number;
  isLauncher: boolean;
  isHeavy: boolean;
  skillId: string;
  element: ElementType;
  hitDelivered: boolean;
  stunDuration?: number;
  guardBreak?: boolean;
}

export interface ActiveBeam {
  timer: number;
  maxTimer: number;
  dir: 1 | -1;
  length: number;
  thickness: number;
  damagePerSecond: number;
  tickAccum: number;
  color: string;
  skillId: string;
}

export interface FighterSnapshot {
  t: number;
  x: number;
  y: number;
  hp: number;
}

export interface FighterEntity {
  index: 0 | 1;
  def: CharacterDef;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  facing: 1 | -1;
  grounded: boolean;
  dropThroughTimer: number;

  // Computed final stats (base + accessories)
  maxHp: number;
  hp: number;
  delayedHp: number;
  baseDamage: number;
  baseDefense: number;
  baseSpeed: number;
  critRate: number;
  jumpForce: number;
  weight: number;
  cdrFactor: number; // e.g., 0.9 = 10% CDR
  rageGainFactor: number;
  statusResistFactor: number;

  // Rage
  rage: number; // 0..100
  isRageActive: boolean;
  rageRemaining: number;

  // State & Animation
  animState: FighterAnimState;
  animTime: number;
  actionLockTimer: number;
  lastActionType: 'attack' | 'skill';
  canCancelToSkill: boolean;
  squashX: number;
  squashY: number;
  hitFlashTimer: number;

  // Normal Combo Chain
  attackStep: 0 | 1 | 2;
  attackResetTimer: number;
  attackCooldown: number;
  activeHitbox: ActiveHitbox;

  // Cooldowns & Mobility
  skillCooldowns: [number, number, number];
  skillMaxCooldowns: [number, number, number];
  dashCooldown: number;
  dashTimer: number;
  invulnTimer: number;
  isBlocking: boolean;
  jumpsUsed: number;

  // Combo Tracker (hits dealt TO opponent)
  comboCount: number;
  comboTimer: number;
  comboMultiplier: number;
  // Hits taken scaling (prevents infinite stun-lock)
  juggleHitsTaken: number;
  juggleResetTimer: number;

  // Crowd Control & Status Effects
  stunTimer: number;
  rootTimer: number;
  slowTimer: number;
  burnTimer: number;
  burnDps: number;
  freezeTimer: number;
  timeStopTimer: number;

  // Character-Specific Mechanics
  tankerTimer: number; // BảoC V
  reflectTimer: number; // Doraemon V
  parryTimer: number; // Kensei V
  invisTimer: number; // Ninja V / Mít Tơ Bít V
  invisFirstStrikeReady: boolean;
  lmsTimer: number; // Mahoraga V
  chiliTimer: number; // Chef Bún Bò passive
  chiliHits: number;
  rollingTimer: number; // BảoC X
  shadowExecTimer: number; // Ninja V delayed assassination
  milkCharge: number; // Bò Chiến Binh X hold (0..5)
  activeBeam: ActiveBeam | null;
  copiedSkill: { sourceCharId: string; slot: 0 | 1 | 2; name: string } | null;
  skillHitCounts: Record<string, number>;
  copyableSkills: { sourceCharId: string; slot: 0 | 1 | 2; name: string; skillId: string }[];
  copyUsedThisRound: boolean;
  copyLockedThisRound: boolean;
  adaptationCounts: Record<string, number>;
  adaptedSkills: Set<string>;
  history: FighterSnapshot[];
  lastHitTakenTime: number;
  seraphinaRegenAccum: number;

  // Match Stats
  roundsWon: number;
  damageDealt: number;
  maxCombo: number;
  critsLanded: number;
  kills: number;
  skillsUsed: number;
  buffs: BuffInstance[];
}
