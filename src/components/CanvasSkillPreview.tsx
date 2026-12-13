import React, { useEffect, useRef } from 'react';
import { Flame, Play, RotateCcw, X } from 'lucide-react';
import { getCharacterById } from '../game/characters';
import { GameEngine } from '../game/engine';
import { DEFAULT_SAVE_DATA, DEFAULT_SETTINGS } from '../game/storage';
import { MatchConfig } from '../game/types';

interface CanvasSkillPreviewProps {
  charId: string;
  slot: 0 | 1 | 2;
  isRage: boolean;
  onChangeSlot: (slot: 0 | 1 | 2) => void;
  onToggleRage: () => void;
  onClose: () => void;
}

export const CanvasSkillPreview: React.FC<CanvasSkillPreviewProps> = ({
  charId,
  slot,
  isRage,
  onChangeSlot,
  onToggleRage,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const charDef = getCharacterById(charId);
  const skillDef = charDef.skills[slot];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const previewConfig: MatchConfig = {
      mode: 'vs_bot',
      botDifficulty: 'easy',
      mapId: 'colosseum',
      p1CharacterId: charId,
      p2CharacterId: charId === 'baoc' ? 'titan' : 'baoc',
      p1Accessories: [],
      p2Accessories: [],
      roundTime: 0,
      totalRounds: 1,
      weather: 'sunny',
      dynamicWeather: false,
      rageEnabled: true,
      weatherEffectsEnabled: false,
    };

    const previewSettings = {
      ...DEFAULT_SETTINGS,
      combatEffects: true,
      cameraShake: true,
      screenFlash: true,
      soundEnabled: false,
    };

    const engine = new GameEngine(
      canvas,
      previewConfig,
      previewSettings,
      DEFAULT_SAVE_DATA,
      () => {},
      () => {},
      undefined,
      true
    );
    engineRef.current = engine;
    engine.configureSkillPreview(charId, slot, isRage);

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      engine.stepSkillPreview(dt, canvas.width, canvas.height);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.configureSkillPreview(charId, slot, isRage);
  }, [charId, slot, isRage]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#141824] border border-slate-700 rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800 bg-[#0F131F]">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
              Live Canvas Skill Preview · {charDef.name}
            </div>
            <h3 className="font-display text-2xl font-bold uppercase text-white leading-tight">
              Skill {slot + 1}: {skillDef.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            aria-label="Đóng preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 bg-[#0B0D14]">
          <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-black">
            <canvas
              ref={canvasRef}
              width={720}
              height={320}
              className="w-full h-auto block"
            />
            <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-black/70 border border-slate-700 text-[11px] font-mono-num text-slate-200 flex items-center gap-1">
                <Play className="w-3 h-3 text-sky-400" />
                AUTO-LOOP
              </span>
              {isRage && (
                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-[11px] font-mono-num font-bold text-amber-300">
                  RAGE ACTIVE
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-4 space-y-3 border-t border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {charDef.skills.map((sk, idx) => (
                <button
                  key={sk.id}
                  type="button"
                  onClick={() => onChangeSlot(idx as 0 | 1 | 2)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    slot === idx
                      ? 'bg-sky-500 border-sky-400 text-slate-950'
                      : 'bg-[#0F131F] border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  S{idx + 1}: {sk.name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleRage}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  isRage
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : 'bg-[#0F131F] border-slate-700 text-amber-400 hover:border-amber-500/60'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                Rage Mode
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.configureSkillPreview(charId, slot, isRage)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Replay
              </button>
            </div>
          </div>

          <div className="bg-[#0F131F] border border-slate-800 rounded-lg p-3 space-y-1">
            <p className="text-xs text-slate-200">{skillDef.description}</p>
            <p className="text-[11px] text-amber-300/90">Rage: {skillDef.rageDescription}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
