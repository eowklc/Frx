import { ParticlePool } from './particles';
import { GameRenderer } from './renderer';
import { FighterAnimState } from './types';

interface MatchupPair {
  leftId: string;
  rightId: string;
  leftColor: string;
  rightColor: string;
}

const SHOWCASE_PAIRS: MatchupPair[] = [
  { leftId: 'mahoraga', rightId: 'ninja', leftColor: '#F59E0B', rightColor: '#818CF8' },
  { leftId: 'kensei', rightId: 'volt', leftColor: '#F43F5E', rightColor: '#FACC15' },
  { leftId: 'pyra', rightId: 'glacius', leftColor: '#F97316', rightColor: '#22D3EE' },
  { leftId: 'doraemon', rightId: 'baoc', leftColor: '#38BDF8', rightColor: '#FB923C' },
  { leftId: 'chronos', rightId: 'titan', leftColor: '#2DD4BF', rightColor: '#94A3B8' },
];

interface ShowcaseBolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  radius: number;
  life: number;
}

export class MenuBattleShowcase {
  private renderer = new GameRenderer();
  private pool = new ParticlePool(260);
  private bolts: ShowcaseBolt[] = [];

  private elapsed = 0;
  private pairIndex = 0;
  private phaseTimer = 0;
  private beatStep = -1;
  private shakeMag = 0;

  private embers = Array.from({ length: 48 }, () => ({
    x: Math.random(),
    y: Math.random(),
    vy: -0.04 - Math.random() * 0.08,
    vx: (Math.random() - 0.5) * 0.02,
    r: 1.5 + Math.random() * 2.5,
    a: 0.25 + Math.random() * 0.45,
    c: Math.random() < 0.55 ? '#F59E0B' : '#EF4444',
  }));

  public updateAndDraw(ctx: CanvasRenderingContext2D, w: number, h: number, dt: number): void {
    if (w <= 0 || h <= 0 || !Number.isFinite(dt) || dt <= 0) return;
    const safeDt = Math.min(0.05, dt);
    this.elapsed += safeDt;
    this.phaseTimer += safeDt;
    this.shakeMag = Math.max(0, this.shakeMag - safeDt * 28);

    const cycleDuration = 9.5;
    if (this.phaseTimer >= cycleDuration) {
      this.phaseTimer = 0;
      this.beatStep = -1;
      this.pairIndex = (this.pairIndex + 1) % SHOWCASE_PAIRS.length;
      this.bolts = [];
    }

    const pair = SHOWCASE_PAIRS[this.pairIndex];
    const t = this.phaseTimer;
    const groundY = h * 0.81;
    const centerX = w * 0.46;
    const spread = Math.min(w * 0.26, 260);

    // Choreographed fighter positions & animations
    let lx = centerX - spread;
    let ly = groundY;
    let rx = centerX + spread;
    let ry = groundY;
    let lFacing: 1 | -1 = 1;
    let rFacing: 1 | -1 = -1;
    let lState: FighterAnimState = 'idle';
    let rState: FighterAnimState = 'idle';
    let lFlash = false;
    let rFlash = false;
    let lRage = false;
    let rRage = false;

    const triggerBeat = (step: number, fn: () => void) => {
      if (this.beatStep < step) {
        this.beatStep = step;
        fn();
      }
    };

    if (t < 1.3) {
      // Phase 1: Sprint & Dash-in
      const p = t / 1.3;
      lx = centerX - spread * (1 - p * 0.72);
      rx = centerX + spread * (1 - p * 0.72);
      lState = p > 0.7 ? 'dash' : 'run';
      rState = p > 0.7 ? 'dash' : 'run';
    } else if (t < 3.4) {
      // Phase 2: Rapid Melee Exchange
      const local = t - 1.3;
      const clashOsc = Math.sin(local * 10);
      lx = centerX - 58 - Math.abs(clashOsc) * 18;
      rx = centerX + 58 + Math.abs(clashOsc) * 18;
      if (local < 0.7) {
        lState = 'attack';
        rState = 'block';
        rFlash = Math.sin(local * 28) > 0.6;
        triggerBeat(1, () => {
          this.pool.spawnHitEffect(centerX + 20, groundY - 68, pair.leftColor, false, 'high');
          this.pool.spawnSlashTrail(centerX, groundY - 68, 0.2, 68, pair.leftColor);
          this.shakeMag = 4;
        });
      } else if (local < 1.4) {
        lState = 'hurt';
        rState = 'attack';
        lFlash = Math.sin(local * 28) > 0.6;
        triggerBeat(2, () => {
          this.pool.spawnHitEffect(centerX - 24, groundY - 66, pair.rightColor, true, 'high');
          this.pool.spawnSlashTrail(centerX, groundY - 66, Math.PI - 0.3, 76, pair.rightColor);
          this.shakeMag = 7;
        });
      } else {
        // Aerial launcher & dodge jump
        const arc = Math.sin(((local - 1.4) / 0.7) * Math.PI);
        lx = centerX - 90;
        rx = centerX + 85;
        ly = groundY - arc * 95;
        ry = groundY - arc * 110;
        lState = 'jump';
        rState = 'attack';
        triggerBeat(3, () => {
          this.pool.spawnSlashTrail(centerX, groundY - 125, -0.4, 84, pair.rightColor);
        });
      }
    } else if (t < 5.7) {
      // Phase 3: Ranged Skill Clash!
      const local = t - 3.4;
      lx = centerX - spread * 0.85;
      rx = centerX + spread * 0.85;
      lState = local < 1.0 ? 'skill' : 'idle';
      rState = local < 1.0 ? 'skill' : 'idle';
      lRage = local > 1.3;
      rRage = local > 1.3;

      triggerBeat(4, () => {
        this.bolts.push(
          { x: lx + 40, y: groundY - 65, vx: 520, vy: 0, color: pair.leftColor, radius: 18, life: 1.4 },
          { x: rx - 40, y: groundY - 65, vx: -520, vy: 0, color: pair.rightColor, radius: 18, life: 1.4 }
        );
      });
      triggerBeat(5, () => {
        if (local > 0.4) {
          this.pool.spawnExplosion(centerX, groundY - 65, 115, '#FACC15', 'high');
          this.shakeMag = 10;
        }
      });
      if (local > 0.45 && this.beatStep === 4) {
        this.beatStep = 5;
        this.bolts = [];
        this.pool.spawnExplosion(centerX, groundY - 65, 125, '#FACC15', 'high');
        this.shakeMag = 11;
      }
    } else if (t < 8.4) {
      // Phase 4: Rage Mode Finisher Clash!
      const local = t - 5.7;
      lRage = true;
      rRage = true;
      if (local < 0.75) {
        lx = centerX - spread * 0.78;
        rx = centerX + spread * 0.78;
        lState = 'skill';
        rState = 'skill';
        triggerBeat(6, () => {
          this.pool.spawnBurst(lx, groundY - 60, 14, pair.leftColor, 80, 260, 3, 7, 0.45, 'high');
          this.pool.spawnBurst(rx, groundY - 60, 14, pair.rightColor, 80, 260, 3, 7, 0.45, 'high');
        });
      } else if (local < 1.6) {
        // Cross-slash anime teleport dash through center!
        const p = (local - 0.75) / 0.85;
        const arc = Math.sin(p * Math.PI);
        lx = centerX - spread * 0.75 + spread * 1.5 * p;
        rx = centerX + spread * 0.75 - spread * 1.5 * p;
        ly = groundY - arc * 120;
        ry = groundY - arc * 120;
        lState = 'attack';
        rState = 'attack';
        if (p > 0.48) {
          triggerBeat(7, () => {
            this.pool.spawnExplosion(centerX, groundY - 125, 150, '#FFFFFF', 'high');
            this.pool.spawnSlashTrail(centerX, groundY - 125, 0.45, 125, pair.leftColor);
            this.pool.spawnSlashTrail(centerX, groundY - 125, Math.PI - 0.45, 125, pair.rightColor);
            this.shakeMag = 14;
          });
        }
      } else {
        // Land back-to-back in dramatic pose!
        lx = centerX + spread * 0.72;
        rx = centerX - spread * 0.72;
        lFacing = -1;
        rFacing = 1;
        lState = 'idle';
        rState = 'idle';
      }
    } else {
      // Phase 5: Smooth Dash-out to next pair
      const p = (t - 8.4) / 1.1;
      lx = centerX + spread * 0.72 + p * 320;
      rx = centerX - spread * 0.72 - p * 320;
      lFacing = 1;
      rFacing = -1;
      lState = 'dash';
      rState = 'dash';
    }

    // Update bolts & particles
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Math.random() < 0.7) {
        this.pool.spawnParticle(b.x, b.y, -b.vx * 0.15, (Math.random() - 0.5) * 40, 5, b.color, 0.25, 'spark');
      }
      if (b.life <= 0) this.bolts.splice(i, 1);
    }

    if (lRage && Math.random() < 0.4) {
      this.pool.spawnParticle(lx + (Math.random() - 0.5) * 44, ly - 25, 0, -110, 4.5, '#F59E0B', 0.4, 'circle');
    }
    if (rRage && Math.random() < 0.4) {
      this.pool.spawnParticle(rx + (Math.random() - 0.5) * 44, ry - 25, 0, -110, 4.5, '#F59E0B', 0.4, 'circle');
    }
    this.pool.update(dt);

    // ================= DRAW SCENE =================
    ctx.save();
    const sx = (Math.random() - 0.5) * this.shakeMag;
    const sy = (Math.random() - 0.5) * this.shakeMag;
    ctx.translate(sx, sy);

    // Background Gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#070910');
    bgGrad.addColorStop(0.65, '#101629');
    bgGrad.addColorStop(1, '#1A1118');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-20, -20, w + 40, h + 40);

    // Dramatic Arena Spotlight
    const spot = ctx.createRadialGradient(centerX, groundY - 120, 30, centerX, groundY - 120, w * 0.48);
    spot.addColorStop(0, 'rgba(245, 158, 11, 0.16)');
    spot.addColorStop(0.5, 'rgba(239, 68, 68, 0.08)');
    spot.addColorStop(1, 'rgba(7, 9, 16, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, w, h);

    // Perspective Arena Floor
    ctx.fillStyle = 'rgba(15, 20, 34, 0.82)';
    ctx.fillRect(0, groundY, w, h - groundY + 20);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(w, groundY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = -200; gx < w + 200; gx += 100) {
      ctx.beginPath();
      ctx.moveTo(gx, groundY);
      ctx.lineTo(gx + (gx - centerX) * 0.55, h);
      ctx.stroke();
    }

    // Floating Embers
    for (const e of this.embers) {
      e.x += e.vx * safeDt;
      e.y += e.vy * safeDt;
      if (e.y < -0.02) {
        e.y = 1.02;
        e.x = Math.random();
      }
      ctx.globalAlpha = e.a;
      ctx.fillStyle = e.c;
      ctx.beginPath();
      ctx.arc(e.x * w, e.y * h, Math.max(0.5, e.r), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Draw Left & Right Fighters using actual GameRenderer!
    const charScale = Math.max(1.05, Math.min(1.55, w / 920));
    const drawRig = (x: number, y: number, facing: 1 | -1, charId: string, state: FighterAnimState, flash: boolean, rage: boolean, idx: 0 | 1) => {
      ctx.save();
      ctx.translate(x, y);
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 36 * charScale, 8 * charScale, 0, 0, Math.PI * 2);
      ctx.fill();

      if (rage) {
        const pulse = 1 + Math.sin(this.elapsed * 14) * 0.08;
        const rGrad = ctx.createRadialGradient(0, -55 * charScale, 8, 0, -55 * charScale, 82 * charScale * pulse);
        rGrad.addColorStop(0, 'rgba(245, 158, 11, 0.45)');
        rGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = rGrad;
        ctx.beginPath();
        ctx.arc(0, -55 * charScale, 82 * charScale * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.scale(facing * charScale, charScale);
      this.renderer.drawCharacterRig(ctx, charId, state, this.elapsed, flash, rage, idx);
      ctx.restore();
    };

    drawRig(lx, ly, lFacing, pair.leftId, lState, lFlash, lRage, 0);
    drawRig(rx, ry, rFacing, pair.rightId, rState, rFlash, rRage, 1);

    // Draw Projectiles
    for (const b of this.bolts) {
      const r = Math.max(1, b.radius);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(b.x, b.y, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw Particles (Slashes, Explosions, Sparks)
    for (const p of this.pool.particles) {
      if (!p.active || p.maxLife <= 0) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
      if (p.shape === 'ring') {
        const progress = Math.max(0, Math.min(1, 1 - p.life / p.maxLife));
        const r = Math.max(2, p.size * (0.25 + progress * 0.9));
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(2, 6 * (1 - progress));
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'slash') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, 7 * p.alpha);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2, p.size), -0.85, 0.85);
        ctx.stroke();
      } else if (p.shape === 'spark') {
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 1.6, -p.size * 0.4, p.size * 3.2, p.size * 0.8);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, p.size), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Subtle dark edge scrim so foreground text & cards stay ultra-crisp
    const scrim = ctx.createLinearGradient(0, 0, w, 0);
    scrim.addColorStop(0, 'rgba(7, 9, 16, 0.62)');
    scrim.addColorStop(0.45, 'rgba(7, 9, 16, 0.18)');
    scrim.addColorStop(1, 'rgba(7, 9, 16, 0.58)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);

    ctx.restore();
  }
}
