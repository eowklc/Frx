import { ElementType, GraphicsQuality, NetCombatEvent } from './types';

type OmitSeq<T> = T extends unknown ? Omit<T, 'seq'> : never;
export type PoolCombatEvent = OmitSeq<NetCombatEvent>;

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'spark' | 'ring' | 'shard' | 'smoke' | 'slash';
  angle: number;
  spin: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
  isCrit: boolean;
}

export interface Projectile {
  active: boolean;
  id: string;
  ownerIndex: 0 | 1;
  skillId: string;
  element: ElementType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  knockbackX: number;
  knockbackY: number;
  life: number;
  maxLife: number;
  color: string;
  kind:
    | 'air_cannon'
    | 'milk_shot'
    | 'fireball'
    | 'ice_lance'
    | 'lightning_bolt'
    | 'holy_orb'
    | 'bomb'
    | 'missile'
    | 'sword_wave'
    | 'pan_boomerang'
    | 'money_bill'
    | 'dora_portal_blast'
    | 'chain_hook'
    | 'safe_drop';
  gravity: number;
  bounces: number;
  piercing: boolean;
  hitTargets: number; // bitmask: 1=p1, 2=p2
  returning?: boolean;
  angle: number;
  stunDuration?: number;
  slowDuration?: number;
  burnDuration?: number;
  freezeDuration?: number;
  pullToOwner?: boolean;
  explodeRadius?: number;
}

export interface GroundZone {
  id: string;
  ownerIndex: 0 | 1;
  kind:
    | 'puddle'
    | 'ice_patch'
    | 'grass_trap'
    | 'heal_zone'
    | 'gravity_field'
    | 'black_hole'
    | 'mine'
    | 'soup_pot'
    | 'blizzard_zone'
    | 'lightning_warn'
    | 'delayed_bomb';
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  damagePerTick: number;
  color: string;
  triggered?: boolean;
}

export interface MinionEntity {
  id: string;
  ownerIndex: 0 | 1;
  kind: 'shadow_clone' | 'brown_minion';
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  damage: number;
  life: number;
  attackCooldown: number;
  facing: 1 | -1;
  color: string;
}

export class ParticlePool {
  public particles: Particle[];
  public floatingTexts: FloatingText[];
  public projectiles: Projectile[];
  private maxParticles: number;
  public onEvent?: (ev: PoolCombatEvent) => void;

  constructor(maxParticles = 420) {
    this.maxParticles = maxParticles;
    this.particles = Array.from({ length: maxParticles }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      color: '#fff',
      alpha: 1,
      life: 0,
      maxLife: 1,
      gravity: 0,
      shape: 'circle',
      angle: 0,
      spin: 0,
    }));

    this.floatingTexts = Array.from({ length: 64 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -60,
      text: '',
      color: '#fff',
      scale: 1,
      life: 0,
      maxLife: 0.85,
      isCrit: false,
    }));

    this.projectiles = Array.from({ length: 80 }, () => ({
      active: false,
      id: '',
      ownerIndex: 0,
      skillId: '',
      element: 'physical',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 12,
      damage: 0,
      knockbackX: 0,
      knockbackY: 0,
      life: 0,
      maxLife: 1,
      color: '#fff',
      kind: 'air_cannon',
      gravity: 0,
      bounces: 0,
      piercing: false,
      hitTargets: 0,
      angle: 0,
    }));
  }

  public clearAll(): void {
    for (const p of this.particles) p.active = false;
    for (const t of this.floatingTexts) t.active = false;
    for (const pr of this.projectiles) pr.active = false;
  }

  public spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    maxLife: number,
    shape: Particle['shape'] = 'circle',
    gravity = 0,
    angle = 0,
    spin = 0
  ): void {
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.size = size;
        p.color = color;
        p.alpha = 1;
        p.life = maxLife;
        p.maxLife = maxLife;
        p.gravity = gravity;
        p.shape = shape;
        p.angle = angle;
        p.spin = spin;
        return;
      }
    }
  }

  public spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    speedMin: number,
    speedMax: number,
    sizeMin: number,
    sizeMax: number,
    life: number,
    quality: GraphicsQuality,
    shape: Particle['shape'] = 'spark',
    gravity = 260,
    emitNet = true
  ): void {
    if (emitNet && this.onEvent) {
      this.onEvent({ kind: 'burst', x, y, count, color, speedMin, speedMax, sizeMin, sizeMax, life, shape, gravity });
    }
    const mult = quality === 'low' ? 0.35 : quality === 'medium' ? 0.65 : 1;
    const total = Math.max(1, Math.round(count * mult));
    for (let i = 0; i < total; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const sz = sizeMin + Math.random() * (sizeMax - sizeMin);
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        sz,
        color,
        life * (0.7 + Math.random() * 0.5),
        shape,
        gravity,
        a,
        (Math.random() - 0.5) * 10
      );
    }
  }

  public spawnHitEffect(x: number, y: number, color: string, isCrit: boolean, quality: GraphicsQuality, emitNet = true): void {
    if (emitNet && this.onEvent) {
      this.onEvent({ kind: 'hit', x, y, color, isCrit });
    }
    // Expanding shock ring
    this.spawnParticle(x, y, 0, 0, isCrit ? 62 : 40, color, 0.24, 'ring', 0, 0, 0);
    // Impact sparks
    this.spawnBurst(x, y, isCrit ? 18 : 10, color, 140, isCrit ? 520 : 340, 3, 7, 0.36, quality, 'spark', 180, false);
    // Blood/impact droplets
    this.spawnBurst(x, y, isCrit ? 12 : 6, '#EF4444', 90, 290, 2.5, 5.5, 0.45, quality, 'circle', 680, false);
  }

  public spawnExplosion(x: number, y: number, radius: number, color: string, quality: GraphicsQuality, emitNet = true): void {
    if (emitNet && this.onEvent) {
      this.onEvent({ kind: 'explosion', x, y, radius, color });
    }
    this.spawnParticle(x, y, 0, 0, radius * 1.15, color, 0.34, 'ring', 0, 0, 0);
    this.spawnBurst(x, y, 24, color, 160, 560, 5, 13, 0.48, quality, 'circle', 120, false);
    this.spawnBurst(x, y, 14, '#FEF08A', 200, 620, 3, 8, 0.35, quality, 'spark', 80, false);
    this.spawnBurst(x, y, 10, '#475569', 40, 180, 12, 24, 0.65, quality, 'smoke', -60, false);
  }

  public spawnSlashTrail(x: number, y: number, angle: number, size: number, color: string, emitNet = true): void {
    if (emitNet && this.onEvent) {
      this.onEvent({ kind: 'slash', x, y, angle, size, color });
    }
    this.spawnParticle(x, y, 0, 0, size, color, 0.22, 'slash', 0, angle, 0);
  }

  public spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    isCrit = false,
    scale = 1,
    emitNet = true
  ): void {
    if (emitNet && this.onEvent) {
      this.onEvent({ kind: 'text', x, y, text, color, isCrit, scale });
    }
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const t = this.floatingTexts[i];
      if (!t.active) {
        t.active = true;
        t.x = x + (Math.random() - 0.5) * 24;
        t.y = y;
        t.vy = isCrit ? -95 : -68;
        t.text = text;
        t.color = color;
        t.scale = isCrit ? scale * 1.35 : scale;
        t.life = isCrit ? 0.95 : 0.78;
        t.maxLife = t.life;
        t.isCrit = isCrit;
        return;
      }
    }
  }

  public spawnProjectile(cfg: Omit<Projectile, 'active' | 'hitTargets'>): Projectile | null {
    for (let i = 0; i < this.projectiles.length; i++) {
      const pr = this.projectiles[i];
      if (!pr.active) {
        Object.assign(pr, cfg);
        pr.active = true;
        pr.hitTargets = 0;
        return pr;
      }
    }
    return null;
  }

  public update(dt: number): void {
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
    }

    for (let i = 0; i < this.floatingTexts.length; i++) {
      const t = this.floatingTexts[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.94;
    }
  }
}
