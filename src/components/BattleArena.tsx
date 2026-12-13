import React, { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Home,
  Flame,
  Cloud,
  Coins,
  Gamepad2,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Shield,
  Zap,
  Swords,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { GameEngine } from '../game/engine';
import { getCharacterById } from '../game/characters';
import { formatKeyCode } from '../game/storage';
import { WEATHER_CATALOG } from '../game/weather';
import { soundEngine } from '../game/audio';
import {
  onlineClient,
  OnlineConnectionSnapshot,
  PeerDisconnectNotice,
  PeerLeftNotice,
  RoomClosedNotice,
} from '../game/onlineClient';
import {
  ControlAction,
  GameSettings,
  HudSnapshot,
  MatchConfig,
  MatchResult,
  NetBattleSnapshot,
  RemoteInputFlags,
  RemoteInputPacket,
  SaveData,
} from '../game/types';

interface BattleArenaProps {
  config: MatchConfig;
  settings: GameSettings;
  saveData: SaveData;
  onlineNames?: { hostName: string; guestName: string };
  onFinishSave: (result: MatchResult) => void;
  onSpendCoin: (amount: number) => void;
  onOnlineReturnLobby?: () => void;
  onOnlineLeave?: () => void;
  onExitMenu: () => void;
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  config,
  settings,
  saveData,
  onlineNames,
  onFinishSave,
  onSpendCoin,
  onOnlineReturnLobby,
  onOnlineLeave,
  onExitMenu,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const matchEndedRef = useRef(false);

  const isOnlineHost = config.mode === 'online_host';
  const isOnlineGuest = config.mode === 'online_guest';
  const isOnline = isOnlineHost || isOnlineGuest;

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [paused, setPaused] = useState(false);
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [rematchCounter, setRematchCounter] = useState(0);
  const [onlineConn, setOnlineConn] = useState<OnlineConnectionSnapshot>(() =>
    onlineClient.getState()
  );
  const [netAlert, setNetAlert] = useState<{ fatal: boolean; text: string } | null>(null);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 1024)
  );
  const [touchPlayer, setTouchPlayer] = useState<0 | 1>(0);

  const p1Def = getCharacterById(config.p1CharacterId);
  const p2Def = getCharacterById(config.p2CharacterId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      canvas.width = Math.max(320, window.innerWidth);
      canvas.height = Math.max(240, window.innerHeight);
    };
    resize();
    window.addEventListener('resize', resize);

    setPaused(false);
    setMatchResult(null);
    setNetAlert(null);
    matchEndedRef.current = false;

    let engine: GameEngine | null = null;
    try {
      engine = new GameEngine(
        canvas,
        config,
        settings,
        saveData,
        (snapshot) => setHud(snapshot),
        (result) => {
          matchEndedRef.current = true;
          if (isOnlineHost && engine) {
            onlineClient.sendSnapshot(engine.exportNetSnapshot());
            onlineClient.sendMatchOver(result);
          }
          setMatchResult(result);
          onFinishSave(result);
        },
        onSpendCoin
      );
      engineRef.current = engine;
      engine.start();
    } catch {
      onExitMenu();
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    let snapshotTimer: ReturnType<typeof setInterval> | null = null;
    let inputTimer: ReturnType<typeof setInterval> | null = null;
    const unsubs: (() => void)[] = [];

    if (isOnline && engine) {
      unsubs.push(onlineClient.subscribeState(setOnlineConn));
      unsubs.push(
        onlineClient.onEvent<PeerDisconnectNotice>('room:peer_disconnected', (p) => {
          setNetAlert({
            fatal: false,
            text: `${p.name} mất kết nối. Đang chờ kết nối lại (${p.graceSeconds}s)...`,
          });
        })
      );
      unsubs.push(
        onlineClient.onEvent<{ name: string }>('room:peer_reconnected', () => {
          setNetAlert(null);
        })
      );
      unsubs.push(
        onlineClient.onEvent<PeerLeftNotice>('room:peer_left', (p) => {
          setNetAlert({ fatal: true, text: p.message });
        })
      );
      unsubs.push(
        onlineClient.onEvent<RoomClosedNotice>('room:closed', (c) => {
          setNetAlert({ fatal: true, text: c.message });
        })
      );

      if (isOnlineHost) {
        unsubs.push(
          onlineClient.onEvent<RemoteInputPacket>('battle:input', (pkt) => {
            engine?.setRemoteInput(pkt);
          })
        );
        snapshotTimer = setInterval(() => {
          if (!engine || matchEndedRef.current) return;
          onlineClient.sendSnapshot(engine.exportNetSnapshot());
        }, 40);
      } else if (isOnlineGuest) {
        let seq = 0;
        let lastSentAt = 0;
        let prevActions: RemoteInputFlags | null = null;

        unsubs.push(
          onlineClient.onEvent<NetBattleSnapshot>('battle:snapshot', (snap) => {
            engine?.applyNetSnapshot(snap);
          })
        );
        unsubs.push(
          onlineClient.onEvent<MatchResult>('battle:match_over', (res) => {
            engine?.applyAuthoritativeMatchResult(res);
          })
        );

        inputTimer = setInterval(() => {
          if (!engine || matchEndedRef.current) return;
          const { actions, doubleTapDashDir } = engine.exportLocalInput();
          const now = performance.now();
          let changed = prevActions === null || doubleTapDashDir !== 0;
          if (!changed && prevActions) {
            for (const k of Object.keys(actions) as ControlAction[]) {
              if (actions[k] !== prevActions[k]) {
                changed = true;
                break;
              }
            }
          }
          if (changed || now - lastSentAt >= 50) {
            prevActions = { ...actions };
            lastSentAt = now;
            onlineClient.sendInput({
              seq: ++seq,
              actions,
              doubleTapDashDir,
            });
          }
        }, 16);
      }
    }

    const onEsc = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && engine) {
        setPaused((prev) => {
          const next = !prev;
          if (!isOnline) {
            engine.setPaused(next);
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onEsc);

    return () => {
      if (snapshotTimer) clearInterval(snapshotTimer);
      if (inputTimer) clearInterval(inputTimer);
      for (const u of unsubs) u();
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onEsc);
      engine?.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rematchCounter]);

  useEffect(() => {
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    if (!isOnline) {
      engineRef.current?.setPaused(next);
    }
  };

  const activeTouchPlayer: 0 | 1 = config.mode === 'local_1v1' ? touchPlayer : 0;

  const sendVirtual = (action: ControlAction, pressed: boolean) => {
    engineRef.current?.setVirtualInput(activeTouchPlayer, action, pressed);
  };

  const bindTouch = (action: ControlAction) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
      soundEngine.unlock();
      sendVirtual(action, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      sendVirtual(action, false);
    },
    onPointerCancel: () => sendVirtual(action, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const weatherMeta = hud ? WEATHER_CATALOG[hud.weather] : WEATHER_CATALOG.sunny;
  const activeTouchDef = activeTouchPlayer === 0 ? p1Def : p2Def;
  const activeTouchHud = hud ? (activeTouchPlayer === 0 ? hud.p1 : hud.p2) : null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0B0D14] select-none touch-none">
      {/* Main 60FPS HTML5 Canvas */}
      <canvas ref={canvasRef} className="block w-full h-full touch-none" />

      {/* Top Fighting HUD */}
      {hud && (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-20 p-3 md:p-5 max-w-7xl mx-auto">
          <div className="grid grid-cols-12 items-start gap-2 md:gap-4">
            {/* PLAYER 1 BAR */}
            <div className="col-span-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs md:text-sm font-bold">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-red-400 uppercase font-display text-base md:text-xl tracking-wide truncate">
                    {onlineNames ? `${onlineNames.hostName} (${hud.p1.name})` : hud.p1.name}
                  </span>
                  <div className="flex gap-1">
                    {Array.from({ length: Math.ceil(hud.totalRounds / 2) }).map((_, i) => (
                      <span
                        key={i}
                        className={`w-2.5 h-2.5 rounded-full border border-amber-400 ${
                          i < hud.p1.roundsWon ? 'bg-amber-400' : 'bg-transparent'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <span className="font-mono-num text-white">
                  {hud.p1.hp}/{hud.p1.maxHp}
                </span>
              </div>

              {/* P1 HP Bar with Delayed Damage Trail */}
              <div className="relative h-5 md:h-6 bg-slate-900/90 border-2 border-slate-700 rounded skew-x-[-10deg] overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-amber-400/75"
                  style={{ width: `${Math.max(0, (hud.p1.delayedHp / hud.p1.maxHp) * 100)}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-red-600 to-rose-400"
                  style={{ width: `${Math.max(0, (hud.p1.hp / hud.p1.maxHp) * 100)}%` }}
                />
              </div>

              {/* P1 Rage Bar + Buffs */}
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2.5 bg-slate-900/90 border border-slate-700 rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      hud.p1.rage >= 100 || hud.p1.isRageActive
                        ? 'bg-amber-400'
                        : 'bg-orange-500'
                    }`}
                    style={{ width: `${hud.p1.rage}%` }}
                  />
                </div>
                <span className="font-mono-num text-[11px] font-bold text-amber-300">
                  {hud.p1.isRageActive
                    ? `RAGE ${hud.p1.rageRemaining.toFixed(1)}s`
                    : hud.p1.rage >= 100
                      ? `READY (${formatKeyCode(settings.p1Keys.rage)})`
                      : `${hud.p1.rage}%`}
                </span>
              </div>

              {/* P1 Buffs / Character Specials */}
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {hud.p1.buffs.map((b) => (
                  <span
                    key={b.id}
                    className="px-1.5 py-0.5 rounded bg-slate-900/85 border border-slate-700 font-medium"
                    style={{ color: b.color }}
                  >
                    {b.name} {b.remaining.toFixed(1)}s
                  </span>
                ))}
                {hud.p1.milkCharge > 0 && (
                  <span className="px-2 py-0.5 rounded bg-sky-950 border border-sky-400 text-sky-200 font-mono-num">
                    Beam Sữa: {Math.round((hud.p1.milkCharge / 5) * 100)}%
                  </span>
                )}
                {hud.p1.copiedSkillName && (
                  <span className="px-2 py-0.5 rounded bg-amber-950 border border-amber-400 text-amber-200">
                    Copied: {hud.p1.copiedSkillName}
                  </span>
                )}
                {!hud.p1.copiedSkillName && hud.p1.copyReadySkills && hud.p1.copyReadySkills.length > 0 && (
                  <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200">
                    Copy Sẵn Sàng: {hud.p1.copyReadySkills.join(', ')}
                  </span>
                )}
                {hud.p1.adaptedSkillNames.length > 0 && (
                  <span className="px-2 py-0.5 rounded bg-yellow-950 border border-yellow-400 text-yellow-200">
                    Adapted: {hud.p1.adaptedSkillNames[0]}
                  </span>
                )}
              </div>
            </div>

            {/* CENTER SCOREBOARD, TIMER & WEATHER */}
            <div className="col-span-2 flex flex-col items-center gap-1">
              <div className="bg-[#141824]/95 border-2 border-slate-700 rounded-lg px-3 py-1.5 text-center min-w-[92px] shadow-lg">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {hud.mode === 'survival'
                    ? `Wave ${hud.survivalWave || 1}`
                    : `Round ${hud.currentRound}/${hud.totalRounds}`}
                </div>
                <div className="font-mono-num text-2xl md:text-3xl font-extrabold text-white leading-none my-0.5">
                  {hud.timeRemaining < 0 ? '∞' : Math.ceil(hud.timeRemaining)}
                </div>
                <div className="flex items-center justify-center gap-1.5 pt-1 mt-1 border-t border-slate-700/80 font-mono-num text-sm md:text-base font-extrabold leading-none">
                  <span className="text-red-400">{hud.p1.roundsWon}</span>
                  <span className="text-slate-500 text-xs">-</span>
                  <span className="text-blue-400">{hud.p2.roundsWon}</span>
                </div>
              </div>
              <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900/85 border border-slate-700 text-[10px] font-medium whitespace-nowrap">
                <Cloud className="w-3 h-3" style={{ color: weatherMeta.color }} />
                <span style={{ color: weatherMeta.color }}>{weatherMeta.name}</span>
              </div>
              {isOnline && (
                <div
                  className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono-num font-bold whitespace-nowrap ${
                    onlineConn.connected
                      ? 'bg-emerald-950/85 border-emerald-500/40 text-emerald-300'
                      : 'bg-red-950/85 border-red-500/40 text-red-300'
                  }`}
                >
                  {onlineConn.connected ? (
                    <Wifi className="w-3 h-3" />
                  ) : (
                    <WifiOff className="w-3 h-3" />
                  )}
                  {onlineConn.connected
                    ? `${onlineConn.pingMs ?? '--'}ms`
                    : 'RECONNECTING'}
                </div>
              )}
              {hud.kothProgress && (
                <div className="px-2 py-0.5 rounded bg-slate-950/90 border border-amber-500/60 text-[10px] font-mono-num font-bold whitespace-nowrap flex items-center gap-1.5">
                  <span className="text-red-400">{Math.round(hud.kothProgress[0])}%</span>
                  <span className="text-amber-300">
                    {hud.kothContested ? 'TRANH CHẤP' : 'HILL'}
                  </span>
                  <span className="text-blue-400">{Math.round(hud.kothProgress[1])}%</span>
                </div>
              )}
              {hud.chaosModifierName && (
                <div className="px-2 py-0.5 rounded bg-purple-950/90 border border-purple-400/70 text-[10px] font-bold text-purple-200 whitespace-nowrap">
                  {hud.chaosModifierName}
                </div>
              )}
              <div className="pointer-events-auto flex items-center gap-1.5 mt-0.5">
                <button
                  onClick={togglePause}
                  className="p-1.5 rounded bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-slate-300"
                  title="Tạm dừng (ESC)"
                >
                  <Pause className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setShowTouchControls((prev) => !prev)}
                  className={`p-1.5 rounded border transition-colors ${
                    showTouchControls
                      ? 'bg-sky-500/25 border-sky-400 text-sky-300'
                      : 'bg-slate-900/80 hover:bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                  title="Bật/Tắt nút bấm Mobile"
                >
                  <Gamepad2 className="w-3.5 h-3.5" />
                </button>
                {showTouchControls && config.mode === 'local_1v1' && (
                  <button
                    onClick={() => setTouchPlayer((p) => (p === 0 ? 1 : 0))}
                    className={`px-2 py-1 rounded border text-[10px] font-bold ${
                      touchPlayer === 0
                        ? 'bg-red-600/30 border-red-400 text-red-200'
                        : 'bg-blue-600/30 border-blue-400 text-blue-200'
                    }`}
                  >
                    {touchPlayer === 0 ? 'P1' : 'P2'}
                  </button>
                )}
              </div>
            </div>

            {/* PLAYER 2 BAR */}
            <div className="col-span-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs md:text-sm font-bold">
                <span className="font-mono-num text-white">
                  {hud.p2.hp}/{hud.p2.maxHp}
                </span>
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    {Array.from({ length: Math.ceil(hud.totalRounds / 2) }).map((_, i) => (
                      <span
                        key={i}
                        className={`w-2.5 h-2.5 rounded-full border border-amber-400 ${
                          i < hud.p2.roundsWon ? 'bg-amber-400' : 'bg-transparent'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-blue-400 uppercase font-display text-base md:text-xl tracking-wide truncate">
                    {onlineNames ? `${onlineNames.guestName} (${hud.p2.name})` : hud.p2.name}
                  </span>
                </div>
              </div>

              {/* P2 HP Bar (right-aligned drain) */}
              <div className="relative h-5 md:h-6 bg-slate-900/90 border-2 border-slate-700 rounded skew-x-[10deg] overflow-hidden">
                <div
                  className="absolute inset-y-0 right-0 bg-amber-400/75"
                  style={{ width: `${Math.max(0, (hud.p2.delayedHp / hud.p2.maxHp) * 100)}%` }}
                />
                <div
                  className="absolute inset-y-0 right-0 bg-gradient-to-l from-blue-600 to-sky-400"
                  style={{ width: `${Math.max(0, (hud.p2.hp / hud.p2.maxHp) * 100)}%` }}
                />
              </div>

              {/* P2 Rage Bar */}
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-[11px] font-bold text-amber-300">
                  {hud.p2.isRageActive
                    ? `RAGE ${hud.p2.rageRemaining.toFixed(1)}s`
                    : hud.p2.rage >= 100
                      ? `READY (${formatKeyCode(settings.p2Keys.rage)})`
                      : `${hud.p2.rage}%`}
                </span>
                <div className="flex-1 h-2.5 bg-slate-900/90 border border-slate-700 rounded-sm overflow-hidden">
                  <div
                    className={`h-full ml-auto transition-all ${
                      hud.p2.rage >= 100 || hud.p2.isRageActive
                        ? 'bg-amber-400'
                        : 'bg-orange-500'
                    }`}
                    style={{ width: `${hud.p2.rage}%` }}
                  />
                </div>
              </div>

              {/* P2 Buffs */}
              <div className="flex flex-wrap justify-end gap-1.5 text-[11px]">
                {hud.p2.buffs.map((b) => (
                  <span
                    key={b.id}
                    className="px-1.5 py-0.5 rounded bg-slate-900/85 border border-slate-700 font-medium"
                    style={{ color: b.color }}
                  >
                    {b.name} {b.remaining.toFixed(1)}s
                  </span>
                ))}
                {hud.p2.copiedSkillName && (
                  <span className="px-2 py-0.5 rounded bg-amber-950 border border-amber-400 text-amber-200">
                    Copied: {hud.p2.copiedSkillName}
                  </span>
                )}
                {!hud.p2.copiedSkillName && hud.p2.copyReadySkills && hud.p2.copyReadySkills.length > 0 && (
                  <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200">
                    Copy Sẵn Sàng: {hud.p2.copyReadySkills.join(', ')}
                  </span>
                )}
                {hud.p2.adaptedSkillNames.length > 0 && (
                  <span className="px-2 py-0.5 rounded bg-yellow-950 border border-yellow-400 text-yellow-200">
                    Adapted: {hud.p2.adaptedSkillNames[0]}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Combo Counters */}
          <div className="flex justify-between pt-4 px-2">
            <div>
              {hud.p1.comboCount >= 2 && (
                <div className="bg-red-950/80 border border-red-500/60 px-3 py-1.5 rounded-lg inline-block">
                  <div className="font-display text-3xl font-extrabold italic text-amber-300 leading-none">
                    {hud.p1.comboCount} HITS!
                  </div>
                  <div className="font-mono-num text-[11px] text-slate-200">
                    Multiplier {hud.p1.comboMultiplier}x
                  </div>
                </div>
              )}
            </div>
            <div>
              {hud.p2.comboCount >= 2 && (
                <div className="bg-blue-950/80 border border-blue-500/60 px-3 py-1.5 rounded-lg inline-block text-right">
                  <div className="font-display text-3xl font-extrabold italic text-amber-300 leading-none">
                    {hud.p2.comboCount} HITS!
                  </div>
                  <div className="font-mono-num text-[11px] text-slate-200">
                    Multiplier {hud.p2.comboMultiplier}x
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Center Round / KO Banner */}
      {hud?.roundBanner && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
          <div className="font-display text-7xl md:text-9xl font-extrabold italic uppercase tracking-wider text-amber-400 drop-shadow-[0_6px_24px_rgba(0,0,0,0.9)]">
            {hud.roundBanner}
          </div>
        </div>
      )}

      {/* Bottom Skill Cooldown Bars (Desktop mode) */}
      {hud && !showTouchControls && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 p-3 md:p-4 max-w-7xl mx-auto flex items-end justify-between gap-4">
          {/* P1 Skills */}
          <div className="flex items-center gap-2">
            {p1Def.skills.map((sk, idx) => {
              const locked = idx === 1 && Boolean(hud.p1.copyLockedThisRound);
              const cd = hud.p1.skillCooldowns[idx];
              const keyLabel = formatKeyCode(
                idx === 0
                  ? settings.p1Keys.skill1
                  : idx === 1
                    ? settings.p1Keys.skill2
                    : settings.p1Keys.skill3
              );
              return (
                <div
                  key={sk.id}
                  className={`relative w-20 md:w-24 p-2 rounded-lg border bg-[#141824]/90 ${
                    locked
                      ? 'border-rose-500/50 opacity-60'
                      : cd > 0
                        ? 'border-slate-800 opacity-70'
                        : 'border-red-500/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400">
                    <span className="font-bold text-white">{keyLabel}</span>
                    <span className={locked ? 'text-rose-400 font-bold' : ''}>
                      {locked ? 'LOCKED' : cd > 0 ? `${cd.toFixed(1)}s` : 'READY'}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-white truncate mt-0.5">
                    {sk.name}
                  </div>
                </div>
              );
            })}
          </div>

          {/* P2 Skills */}
          <div className="flex items-center gap-2">
            {p2Def.skills.map((sk, idx) => {
              const locked = idx === 1 && Boolean(hud.p2.copyLockedThisRound);
              const cd = hud.p2.skillCooldowns[idx];
              const keyLabel = formatKeyCode(
                idx === 0
                  ? settings.p2Keys.skill1
                  : idx === 1
                    ? settings.p2Keys.skill2
                    : settings.p2Keys.skill3
              );
              return (
                <div
                  key={sk.id}
                  className={`relative w-20 md:w-24 p-2 rounded-lg border bg-[#141824]/90 ${
                    locked
                      ? 'border-rose-500/50 opacity-60'
                      : cd > 0
                        ? 'border-slate-800 opacity-70'
                        : 'border-blue-500/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400">
                    <span className="font-bold text-white">{keyLabel}</span>
                    <span className={locked ? 'text-rose-400 font-bold' : ''}>
                      {locked ? 'LOCKED' : cd > 0 ? `${cd.toFixed(1)}s` : 'READY'}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-white truncate mt-0.5">
                    {sk.name}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile Touch Controls */}
      {hud && activeTouchHud && showTouchControls && !paused && !matchResult && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 p-3 sm:p-5 flex items-end justify-between gap-2 touch-none select-none">
          {/* Left Directional Pad */}
          <div className="pointer-events-auto flex flex-col items-center gap-1.5 touch-none">
            <button
              type="button"
              {...bindTouch('up')}
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#141824]/80 active:bg-slate-700 border border-slate-600/80 text-white flex items-center justify-center shadow-lg active:scale-95 transition-transform touch-none"
              aria-label="Nhảy"
            >
              <ArrowUp className="w-6 h-6" />
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                {...bindTouch('left')}
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#141824]/80 active:bg-slate-700 border border-slate-600/80 text-white flex items-center justify-center shadow-lg active:scale-95 transition-transform touch-none"
                aria-label="Trái"
              >
                <ArrowLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                {...bindTouch('down')}
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#141824]/80 active:bg-slate-700 border border-slate-600/80 text-slate-300 flex items-center justify-center shadow-lg active:scale-95 transition-transform touch-none"
                aria-label="Xuống"
              >
                <ArrowDown className="w-5 h-5" />
              </button>
              <button
                type="button"
                {...bindTouch('right')}
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#141824]/80 active:bg-slate-700 border border-slate-600/80 text-white flex items-center justify-center shadow-lg active:scale-95 transition-transform touch-none"
                aria-label="Phải"
              >
                <ArrowRight className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* Right Combat & Skills Pad */}
          <div className="pointer-events-auto flex flex-col items-end gap-1.5 touch-none">
            {/* Row 1: 3 Skills + Rage */}
            <div className="flex items-center gap-1.5">
              {activeTouchDef.skills.map((sk, idx) => {
                const action: ControlAction =
                  idx === 0 ? 'skill1' : idx === 1 ? 'skill2' : 'skill3';
                const locked = idx === 1 && Boolean(activeTouchHud.copyLockedThisRound);
                const cd = activeTouchHud.skillCooldowns[idx];
                const ready = !locked && cd <= 0;

                return (
                  <button
                    key={sk.id}
                    type="button"
                    {...bindTouch(action)}
                    className={`w-16 h-12 sm:w-20 sm:h-14 px-1.5 rounded-xl border flex flex-col items-center justify-center shadow-lg active:scale-95 transition-transform touch-none ${
                      locked
                        ? 'bg-[#141824]/75 border-rose-500/50 text-rose-400 opacity-70'
                        : ready
                          ? 'bg-[#141824]/90 active:bg-amber-500/30 border-amber-400/70 text-white'
                          : 'bg-[#141824]/75 border-slate-700 text-slate-400 opacity-80'
                    }`}
                  >
                    <span className="text-[10px] font-bold truncate w-full text-center leading-tight">
                      {sk.name}
                    </span>
                    <span className="font-mono-num text-[10px] font-bold leading-tight mt-0.5">
                      {locked ? 'LOCKED' : cd > 0 ? `${cd.toFixed(1)}s` : `S${idx + 1}`}
                    </span>
                  </button>
                );
              })}

              {config.rageEnabled && (
                <button
                  type="button"
                  {...bindTouch('rage')}
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl border flex flex-col items-center justify-center shadow-lg active:scale-95 transition-transform touch-none ${
                    activeTouchHud.isRageActive
                      ? 'bg-amber-500/35 border-amber-300 text-amber-200'
                      : activeTouchHud.rage >= 100
                        ? 'bg-amber-500 border-amber-300 text-slate-950 animate-pulse'
                        : 'bg-[#141824]/75 border-slate-700 text-slate-400 opacity-80'
                  }`}
                >
                  <Flame className="w-4 h-4" />
                  <span className="font-mono-num text-[9px] font-extrabold leading-none mt-0.5">
                    {activeTouchHud.isRageActive
                      ? `${activeTouchHud.rageRemaining.toFixed(0)}s`
                      : activeTouchHud.rage >= 100
                        ? 'NỘ'
                        : `${activeTouchHud.rage}%`}
                  </span>
                </button>
              )}
            </div>

            {/* Row 2: Block + Dash + Basic Attack */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                {...bindTouch('block')}
                className="w-14 h-12 sm:w-16 sm:h-14 rounded-xl bg-[#141824]/85 active:bg-sky-600/40 border border-sky-500/60 text-sky-200 flex flex-col items-center justify-center shadow-lg active:scale-95 transition-transform touch-none"
              >
                <Shield className="w-4 h-4" />
                <span className="text-[10px] font-bold mt-0.5">ĐỠ</span>
              </button>

              <button
                type="button"
                {...bindTouch('dash')}
                className={`w-14 h-12 sm:w-16 sm:h-14 rounded-xl border flex flex-col items-center justify-center shadow-lg active:scale-95 transition-transform touch-none ${
                  activeTouchHud.dashCooldown <= 0
                    ? 'bg-[#141824]/85 active:bg-emerald-600/40 border-emerald-500/60 text-emerald-200'
                    : 'bg-[#141824]/75 border-slate-700 text-slate-400 opacity-80'
                }`}
              >
                <Zap className="w-4 h-4" />
                <span className="font-mono-num text-[10px] font-bold mt-0.5">
                  {activeTouchHud.dashCooldown > 0
                    ? `${activeTouchHud.dashCooldown.toFixed(1)}s`
                    : 'LƯỚT'}
                </span>
              </button>

              <button
                type="button"
                {...bindTouch('attack')}
                className="w-20 h-14 sm:w-24 sm:h-14 rounded-xl bg-red-600/90 active:bg-red-500 border-2 border-red-400 text-white flex flex-col items-center justify-center shadow-lg shadow-red-600/25 active:scale-95 transition-transform touch-none"
              >
                <Swords className="w-5 h-5" />
                <span className="text-[11px] font-extrabold tracking-wide mt-0.5">ĐẤM</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Online Reconnect / Disconnect Alerts */}
      {isOnline && netAlert && !matchResult && (
        <div className="fixed inset-x-0 top-28 z-40 flex justify-center px-4">
          <div
            className={`max-w-md w-full rounded-xl border px-4 py-3 shadow-2xl text-center space-y-2.5 ${
              netAlert.fatal
                ? 'bg-[#141824]/95 border-red-500 text-red-200'
                : 'bg-[#141824]/95 border-amber-500 text-amber-200'
            }`}
          >
            <div className="text-sm font-semibold">{netAlert.text}</div>
            {netAlert.fatal && (
              <button
                onClick={() => {
                  onOnlineLeave?.();
                }}
                className="px-5 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase rounded-lg"
              >
                Quay lại sảnh
              </button>
            )}
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {paused && !matchResult && (
        <div className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#141824] border border-slate-700 rounded-xl p-6 w-full max-w-sm space-y-4 text-center">
            <h2 className="font-display text-4xl font-extrabold uppercase text-white">
              {isOnline ? 'Online Match' : 'Paused'}
            </h2>
            <div className="space-y-2.5">
              <button
                onClick={togglePause}
                className="w-full py-3 bg-red-600 hover:bg-red-500 text-white font-semibold rounded-lg flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                Tiếp tục trận đấu
              </button>
              {!isOnline && (
                <button
                  onClick={() => {
                    soundEngine.playSfx('click');
                    setRematchCounter((c) => c + 1);
                  }}
                  className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-lg flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  Đấu lại từ đầu
                </button>
              )}
              <button
                onClick={() => {
                  soundEngine.playSfx('click');
                  if (isOnline && onOnlineLeave) {
                    onOnlineLeave();
                  } else {
                    onExitMenu();
                  }
                }}
                className="w-full py-3 bg-[#0F131F] hover:bg-slate-800 border border-slate-700 text-slate-300 font-semibold rounded-lg flex items-center justify-center gap-2"
              >
                <Home className="w-4 h-4" />
                {isOnline ? (isOnlineHost ? 'Đóng phòng & Thoát' : 'Rời phòng đấu') : 'Thoát về Menu'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-Match Victory / Defeat Summary Modal */}
      {matchResult && (
        <div className="fixed inset-0 z-30 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#141824] border border-slate-700 rounded-2xl p-6 md:p-8 w-full max-w-2xl space-y-6">
            <div className="text-center space-y-1">
              <div className="text-xs uppercase tracking-widest text-slate-400">
                Match Completed · {matchResult.durationSeconds}s
              </div>
              <h2
                className={`font-display text-5xl md:text-6xl font-extrabold italic uppercase ${
                  (isOnlineGuest ? matchResult.winner === 'p2' : matchResult.winner === 'p1')
                    ? 'text-amber-400'
                    : matchResult.winner === 'draw'
                      ? 'text-slate-200'
                      : 'text-red-400'
                }`}
              >
                {matchResult.mode === 'survival'
                  ? `WAVE ${matchResult.survivalWave || 1}`
                  : isOnline
                    ? (isOnlineGuest
                        ? matchResult.winner === 'p2'
                        : matchResult.winner === 'p1')
                      ? 'VICTORY!'
                      : matchResult.winner === 'draw'
                        ? 'DRAW!'
                        : 'DEFEAT!'
                    : matchResult.mode !== 'local_1v1'
                      ? matchResult.winner === 'p1'
                        ? 'VICTORY!'
                        : matchResult.winner === 'p2'
                          ? 'DEFEAT!'
                          : 'DRAW!'
                      : matchResult.winner === 'p1'
                        ? 'PLAYER 1 WINS!'
                        : matchResult.winner === 'p2'
                          ? 'PLAYER 2 WINS!'
                          : 'DRAW!'}
              </h2>
              <div className="font-mono-num text-sm text-slate-300">
                {matchResult.mode === 'survival'
                  ? `Số mạng hạ gục: ${matchResult.p1Stats.kills}`
                  : `Tỉ số Round: ${matchResult.p1Rounds} — ${matchResult.p2Rounds}`}
              </div>
            </div>

            {/* Stats Comparison */}
            <div className="grid grid-cols-3 gap-2 bg-[#0F131F] border border-slate-800 rounded-xl p-4 text-center text-xs">
              <div className="font-bold text-red-400 text-sm">{p1Def.name}</div>
              <div className="text-slate-500 font-semibold">THỐNG KÊ</div>
              <div className="font-bold text-blue-400 text-sm">{p2Def.name}</div>

              <div className="font-mono-num text-white font-semibold">{matchResult.p1Stats.damageDealt}</div>
              <div className="text-slate-400">Sát thương gây ra</div>
              <div className="font-mono-num text-white font-semibold">{matchResult.p2Stats.damageDealt}</div>

              <div className="font-mono-num text-white font-semibold">{matchResult.p1Stats.maxCombo}</div>
              <div className="text-slate-400">Combo cao nhất</div>
              <div className="font-mono-num text-white font-semibold">{matchResult.p2Stats.maxCombo}</div>

              <div className="font-mono-num text-white font-semibold">{matchResult.p1Stats.critsLanded}</div>
              <div className="text-slate-400">Đòn Chí mạng</div>
              <div className="font-mono-num text-white font-semibold">{matchResult.p2Stats.critsLanded}</div>

              <div className="font-mono-num text-white font-semibold">{matchResult.p1Stats.kills}</div>
              <div className="text-slate-400">Số lần hạ gục</div>
              <div className="font-mono-num text-white font-semibold">{matchResult.p2Stats.kills}</div>
            </div>

            {/* Coins Breakdown */}
            <div className="bg-[#0F131F] border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-sm font-bold text-amber-300">
                <span className="flex items-center gap-2">
                  <Coins className="w-4 h-4 text-amber-400" />
                  Phần thưởng nhận được
                </span>
                <span className="font-mono-num">+{matchResult.coinsEarned} Coins</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                {matchResult.coinBreakdown.map((b, i) => (
                  <span key={i}>
                    {b.label}: <strong className="text-slate-200">+{b.amount}</strong>
                  </span>
                ))}
              </div>
              {matchResult.unlockedAchievements.length > 0 && (
                <div className="pt-1 flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
                  <Flame className="w-3.5 h-3.5" />
                  Mở khóa {matchResult.unlockedAchievements.length} thành tích mới!
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              {isOnline ? (
                <>
                  {isOnlineHost ? (
                    <button
                      onClick={() => {
                        soundEngine.playSfx('click');
                        onlineClient.returnToLobby();
                        onOnlineReturnLobby?.();
                      }}
                      className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white font-display text-xl font-bold uppercase rounded-lg flex items-center justify-center gap-2"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Quay lại Phòng Chờ
                    </button>
                  ) : (
                    <div className="flex-1 py-3 px-4 bg-[#0F131F] border border-slate-700 text-amber-300 text-sm font-semibold rounded-lg flex items-center justify-center">
                      Đang chờ Host quay lại phòng chờ...
                    </div>
                  )}
                  <button
                    onClick={() => {
                      soundEngine.playSfx('click');
                      onOnlineLeave?.();
                    }}
                    className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white font-display text-xl font-bold uppercase rounded-lg flex items-center justify-center gap-2"
                  >
                    <Home className="w-4 h-4" />
                    {isOnlineHost ? 'Đóng Phòng' : 'Rời Phòng'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => {
                      soundEngine.playSfx('click');
                      setRematchCounter((c) => c + 1);
                    }}
                    className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white font-display text-xl font-bold uppercase rounded-lg flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Rematch
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playSfx('click');
                      onExitMenu();
                    }}
                    className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white font-display text-xl font-bold uppercase rounded-lg flex items-center justify-center gap-2"
                  >
                    <Home className="w-4 h-4" />
                    Back to Menu
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
