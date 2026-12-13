import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Crown,
  Link2,
  Lock,
  LogOut,
  Plus,
  Radio,
  RefreshCw,
  Swords,
  Users,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { CHARACTERS, getCharacterById } from '../game/characters';
import { MAPS } from '../game/maps';
import { ACCESSORIES } from '../game/shopData';
import { WEATHER_CATALOG } from '../game/weather';
import { soundEngine } from '../game/audio';
import {
  onlineClient,
  OnlineConnectionSnapshot,
  PeerDisconnectNotice,
  PeerLeftNotice,
  RoomClosedNotice,
} from '../game/onlineClient';
import { GameSettings, OnlineRoomRules, WeatherType } from '../game/types';
import { CanvasCharacterPreview } from './CanvasCharacterPreview';

interface OnlineLobbyProps {
  unlockedCharacters: string[];
  unlockedAccessories: string[];
  accessoryLevels: Record<string, number>;
  equippedP1: string[];
  settings: GameSettings;
  initialJoinCode?: string | null;
  onClearInitialJoinCode?: () => void;
  onBack: () => void;
}

const VARIANT_LABELS: { id: OnlineRoomRules['variant']; name: string }[] = [
  { id: 'standard', name: '1v1 Đối Kháng' },
  { id: 'koth', name: 'King of the Hill' },
  { id: 'random_chaos', name: 'Random Chaos' },
  { id: 'sudden_death', name: 'Sudden Death' },
];

export const OnlineLobby: React.FC<OnlineLobbyProps> = ({
  unlockedCharacters,
  unlockedAccessories,
  accessoryLevels,
  equippedP1,
  settings,
  initialJoinCode,
  onClearInitialJoinCode,
  onBack,
}) => {
  const [conn, setConn] = useState<OnlineConnectionSnapshot>(() => onlineClient.getState());
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem('frx_online_name') || 'Chiến Binh';
    } catch {
      return 'Chiến Binh';
    }
  });
  const [joinCode, setJoinCode] = useState<string>((initialJoinCode || '').toUpperCase());
  const [selectedCharId, setSelectedCharId] = useState<string>(() => {
    const existing = onlineClient.getState();
    const meExisting = existing.room
      ? existing.role === 'host'
        ? existing.room.host
        : existing.room.guest
      : null;
    if (meExisting && unlockedCharacters.includes(meExisting.characterId)) {
      return meExisting.characterId;
    }
    return unlockedCharacters[0] || 'doraemon';
  });
  const [selectedAccessories, setSelectedAccessories] = useState<string[]>(() => {
    const existing = onlineClient.getState();
    const meExisting = existing.room
      ? existing.role === 'host'
        ? existing.room.host
        : existing.room.guest
      : null;
    return meExisting ? meExisting.accessories : equippedP1;
  });

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'error' | 'info' | 'warn'; text: string } | null>(null);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const autoJoinTriedRef = useRef(false);

  useEffect(() => {
    onlineClient.ensureConnected();
    const unsubState = onlineClient.subscribeState(setConn);

    const unsubPeerDisc = onlineClient.onEvent<PeerDisconnectNotice>(
      'room:peer_disconnected',
      (p) => {
        setNotice({
          type: 'warn',
          text: `${p.name} bị mất kết nối. Đang chờ kết nối lại (${p.graceSeconds}s)...`,
        });
      }
    );

    const unsubPeerReconn = onlineClient.onEvent<{ name: string }>('room:peer_reconnected', (p) => {
      setNotice({ type: 'info', text: `${p.name} đã kết nối lại phòng!` });
    });

    const unsubPeerLeft = onlineClient.onEvent<PeerLeftNotice>('room:peer_left', (p) => {
      setNotice({ type: 'warn', text: p.message });
    });

    const unsubClosed = onlineClient.onEvent<RoomClosedNotice>('room:closed', (c) => {
      setNotice({ type: 'error', text: c.message });
    });

    return () => {
      unsubState();
      unsubPeerDisc();
      unsubPeerReconn();
      unsubPeerLeft();
      unsubClosed();
    };
  }, []);

  // Auto-join once when opened from an ?room=CODE invite link
  useEffect(() => {
    if (
      initialJoinCode &&
      conn.connected &&
      !conn.room &&
      !autoJoinTriedRef.current &&
      !busy
    ) {
      autoJoinTriedRef.current = true;
      void handleJoinRoom(initialJoinCode);
      onClearInitialJoinCode?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialJoinCode, conn.connected, conn.room]);

  const persistName = (name: string) => {
    setPlayerName(name);
    try {
      localStorage.setItem('frx_online_name', name);
    } catch {
      // ignore storage errors
    }
  };

  const handleCreateRoom = async () => {
    soundEngine.unlock();
    soundEngine.playSfx('click');
    setBusy(true);
    setNotice(null);
    const res = await onlineClient.createRoom({
      name: playerName.trim() || 'Player 1',
      characterId: selectedCharId,
      accessories: selectedAccessories,
      accessoryLevels,
      rules: {
        variant: 'standard',
        mapId: MAPS[0].id,
        roundTime: 90,
        totalRounds: 3,
        weather: 'random',
        dynamicWeather: true,
        rageEnabled: settings.rageEnabled,
        weatherEffectsEnabled: settings.weatherEffectsEnabled,
      },
    });
    setBusy(false);
    if (!res.ok) {
      setNotice({ type: 'error', text: res.error || 'Không thể tạo phòng.' });
    }
  };

  const handleJoinRoom = async (codeOverride?: string) => {
    const clean = (codeOverride ?? joinCode).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 4) {
      setNotice({ type: 'error', text: 'Vui lòng nhập mã phòng hợp lệ.' });
      return;
    }
    soundEngine.unlock();
    soundEngine.playSfx('click');
    setBusy(true);
    setNotice(null);
    const res = await onlineClient.joinRoom({
      code: clean,
      name: playerName.trim() || 'Player 2',
      characterId: selectedCharId,
      accessories: selectedAccessories,
      accessoryLevels,
    });
    setBusy(false);
    if (!res.ok) {
      setNotice({ type: 'error', text: res.error || 'Không thể tham gia phòng.' });
    }
  };

  const handleSelectChar = (charId: string) => {
    if (!unlockedCharacters.includes(charId)) return;
    soundEngine.playSfx('click');
    setSelectedCharId(charId);
    onlineClient.updateSelection({ characterId: charId });
  };

  const handleToggleAcc = (accId: string) => {
    if (!unlockedAccessories.includes(accId)) return;
    soundEngine.playSfx('click');
    const next = selectedAccessories.includes(accId)
      ? selectedAccessories.filter((id) => id !== accId)
      : selectedAccessories.length >= 2
        ? [selectedAccessories[1], accId]
        : [...selectedAccessories, accId];
    setSelectedAccessories(next);
    onlineClient.updateSelection({ accessories: next, accessoryLevels });
  };

  const handleCopy = async (kind: 'code' | 'link', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedType(kind);
      soundEngine.playSfx('click');
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      setNotice({ type: 'info', text: `Sao chép: ${value}` });
    }
  };

  const room = conn.room;
  const isHost = conn.role === 'host';
  const me = room ? (isHost ? room.host : room.guest) : null;

  // 1. Entry View (Create / Join Room)
  if (!room) {
    return (
      <div className="min-h-screen bg-[#0B0D14] text-slate-100 p-6 md:p-8 max-w-5xl mx-auto flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                soundEngine.playSfx('click');
                onBack();
              }}
              className="flex items-center gap-2 px-4 py-2 bg-[#141824] hover:bg-[#1E2436] border border-slate-700 rounded-lg text-sm font-medium"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <div>
              <h1 className="font-display text-3xl font-bold uppercase tracking-wide text-white">
                Online 1v1 Arena
              </h1>
              <p className="text-xs text-slate-400">
                Phòng đấu riêng 2 người · Host-Authoritative Sync
              </p>
            </div>
          </div>

          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold ${
              conn.connected
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
            }`}
          >
            {conn.connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {conn.connected
              ? `Server Online${conn.pingMs ? ` (${conn.pingMs}ms)` : ''}`
              : 'Đang kết nối máy chủ...'}
          </div>
        </header>

        {notice && (
          <div
            className={`p-3.5 rounded-xl border text-sm font-medium flex items-center justify-between gap-3 ${
              notice.type === 'error'
                ? 'bg-red-950/50 border-red-500/50 text-red-200'
                : notice.type === 'warn'
                  ? 'bg-amber-950/50 border-amber-500/50 text-amber-200'
                  : 'bg-sky-950/50 border-sky-500/50 text-sky-200'
            }`}
          >
            <span>{notice.text}</span>
            <button onClick={() => setNotice(null)} className="text-xs opacity-75 hover:opacity-100">
              Đóng
            </button>
          </div>
        )}

        <div className="bg-[#141824] border border-slate-800 rounded-xl p-5 space-y-2">
          <label className="text-xs uppercase font-bold tracking-wider text-slate-400">
            Tên hiển thị của bạn
          </label>
          <input
            type="text"
            maxLength={20}
            value={playerName}
            onChange={(e) => persistName(e.target.value)}
            placeholder="Nhập tên chiến binh..."
            className="w-full max-w-md px-4 py-2.5 bg-[#0B0D14] border border-slate-700 focus:border-sky-500 rounded-lg text-white text-sm outline-none"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Create Private Room */}
          <div className="bg-[#141824] border border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="w-11 h-11 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-400">
                <Crown className="w-5 h-5" />
              </div>
              <h2 className="font-display text-2xl font-bold uppercase text-white">
                Tạo phòng riêng
              </h2>
              <p className="text-sm text-slate-400">
                Bạn làm Host mô phỏng trận đấu, chọn bản đồ và quy tắc, rồi gửi mã phòng hoặc link mời cho bạn bè.
              </p>
            </div>
            <button
              disabled={!conn.connected || busy}
              onClick={handleCreateRoom}
              className="w-full py-3.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-display text-xl font-bold uppercase rounded-lg flex items-center justify-center gap-2 shadow-lg shadow-red-600/20"
            >
              <Plus className="w-5 h-5" />
              Tạo Phòng Ngay
            </button>
          </div>

          {/* Join by Code */}
          <div className="bg-[#141824] border border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="w-11 h-11 rounded-xl bg-sky-600/20 border border-sky-500/40 flex items-center justify-center text-sky-400">
                <Users className="w-5 h-5" />
              </div>
              <h2 className="font-display text-2xl font-bold uppercase text-white">
                Tham gia bằng mã phòng
              </h2>
              <p className="text-sm text-slate-400">
                Nhập mã phòng 6 ký tự từ Host hoặc mở trực tiếp link mời tự động (tối đa 2 người/phòng).
              </p>
              <input
                type="text"
                maxLength={8}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="VD: AB12CD"
                className="w-full px-4 py-3 bg-[#0B0D14] border border-slate-700 focus:border-sky-500 rounded-lg font-mono-num text-xl font-bold tracking-[0.25em] text-center text-white uppercase outline-none"
              />
            </div>
            <button
              disabled={!conn.connected || busy || joinCode.trim().length < 4}
              onClick={() => handleJoinRoom()}
              className="w-full py-3.5 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-display text-xl font-bold uppercase rounded-lg flex items-center justify-center gap-2"
            >
              <Swords className="w-5 h-5" />
              Vào Phòng Đấu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Waiting Room / Lobby View
  const hostChar = getCharacterById(room.host.characterId);
  const guestChar = room.guest ? getCharacterById(room.guest.characterId) : null;
  const inviteUrl =
    typeof window !== 'undefined' ? `${window.location.origin}?room=${room.code}` : `?room=${room.code}`;
  const canStart =
    isHost &&
    Boolean(room.guest && room.guest.connected && room.guest.ready) &&
    (room.status === 'waiting' || room.status === 'ended');

  const updateRule = (patch: Partial<OnlineRoomRules>) => {
    if (!isHost) return;
    soundEngine.playSfx('click');
    onlineClient.updateRules(patch);
  };

  return (
    <div className="min-h-screen bg-[#0B0D14] text-slate-100 p-4 md:p-6 max-w-7xl mx-auto flex flex-col gap-5">
      {/* Room Header */}
      <header className="bg-[#141824] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-2 bg-[#0B0D14] border border-amber-500/40 rounded-lg flex items-center gap-2.5">
            <span className="text-xs text-slate-400 uppercase font-semibold">Mã phòng</span>
            <span className="font-mono-num text-xl font-extrabold tracking-widest text-amber-300">
              {room.code}
            </span>
            <button
              onClick={() => handleCopy('code', room.code)}
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
              title="Sao chép mã phòng"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={() => handleCopy('link', inviteUrl)}
            className="flex items-center gap-2 px-3.5 py-2 bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-200 rounded-lg text-xs font-semibold"
          >
            <Link2 className="w-4 h-4" />
            {copiedType === 'link'
              ? 'Đã sao chép Link mời!'
              : copiedType === 'code'
                ? 'Đã sao chép Mã!'
                : 'Sao chép Link mời tự động'}
          </button>

          <div
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold ${
              conn.connected
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                : 'bg-red-950/60 border-red-500/40 text-red-300'
            }`}
          >
            {conn.connected ? <Radio className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
            {conn.connected
              ? `Kết nối ổn định${conn.pingMs ? ` · ${conn.pingMs}ms` : ''}`
              : 'Đang kết nối lại...'}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isHost ? (
            <button
              onClick={() => {
                soundEngine.playSfx('click');
                onlineClient.closeRoom();
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-red-600/20 hover:bg-red-600/35 border border-red-500/40 text-red-200 rounded-lg text-xs font-bold uppercase"
            >
              <XCircle className="w-4 h-4" />
              Đóng phòng
            </button>
          ) : (
            <button
              onClick={() => {
                soundEngine.playSfx('click');
                onlineClient.leaveRoom();
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-lg text-xs font-bold uppercase"
            >
              <LogOut className="w-4 h-4" />
              Rời phòng
            </button>
          )}
        </div>
      </header>

      {notice && (
        <div
          className={`p-3 rounded-xl border text-sm font-medium flex items-center justify-between gap-3 ${
            notice.type === 'error'
              ? 'bg-red-950/50 border-red-500/50 text-red-200'
              : notice.type === 'warn'
                ? 'bg-amber-950/50 border-amber-500/50 text-amber-200'
                : 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} className="text-xs opacity-75 hover:opacity-100">
            Đóng
          </button>
        </div>
      )}

      {/* Both Players Preview Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Host (Player 1) */}
        <div className="bg-[#141824] border-2 border-red-500/60 rounded-xl p-4 flex items-center gap-4">
          <div className="w-28 h-32 rounded-lg bg-[#0B0D14] border border-slate-800 flex items-center justify-center shrink-0">
            <CanvasCharacterPreview charId={hostChar.id} width={110} height={124} />
          </div>
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-bold text-white truncate">{room.host.name}</span>
                {isHost && <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-600/30 text-red-300 font-bold">BẠN</span>}
              </div>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                  room.host.connected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                }`}
              >
                {room.host.connected ? 'HOST READY' : 'MẤT KẾT NỐI'}
              </span>
            </div>
            <div className="font-display text-2xl font-bold uppercase text-red-400">
              {hostChar.name}
            </div>
            <div className="text-xs text-slate-400">{hostChar.title} · {hostChar.archetype}</div>
            <div className="flex flex-wrap gap-1.5">
              {room.host.accessories.map((accId) => {
                const acc = ACCESSORIES.find((a) => a.id === accId);
                return acc ? (
                  <span key={acc.id} className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200">
                    {acc.name} Lv.{room.host.accessoryLevels[accId] || 1}
                  </span>
                ) : null;
              })}
            </div>
          </div>
        </div>

        {/* Guest (Player 2) */}
        <div
          className={`bg-[#141824] border-2 rounded-xl p-4 flex items-center gap-4 ${
            room.guest ? 'border-blue-500/60' : 'border-dashed border-slate-700'
          }`}
        >
          {room.guest && guestChar ? (
            <>
              <div className="w-28 h-32 rounded-lg bg-[#0B0D14] border border-slate-800 flex items-center justify-center shrink-0">
                <CanvasCharacterPreview charId={guestChar.id} width={110} height={124} />
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-bold text-white truncate">{room.guest.name}</span>
                    {!isHost && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-600/30 text-blue-300 font-bold">
                        BẠN
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      !room.guest.connected
                        ? 'bg-red-500/20 text-red-300'
                        : room.guest.ready
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {!room.guest.connected
                      ? 'MẤT KẾT NỐI'
                      : room.guest.ready
                        ? 'SẴN SÀNG'
                        : 'CHƯA SẴN SÀNG'}
                  </span>
                </div>
                <div className="font-display text-2xl font-bold uppercase text-blue-400">
                  {guestChar.name}
                </div>
                <div className="text-xs text-slate-400">{guestChar.title} · {guestChar.archetype}</div>
                <div className="flex flex-wrap gap-1.5">
                  {room.guest.accessories.map((accId) => {
                    const acc = ACCESSORIES.find((a) => a.id === accId);
                    return acc ? (
                      <span key={acc.id} className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200">
                        {acc.name} Lv.{room.guest?.accessoryLevels[accId] || 1}
                      </span>
                    ) : null;
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="w-full py-6 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-600 mx-auto" />
              <div className="font-display text-xl font-bold uppercase text-slate-400">
                Đang chờ người chơi 2...
              </div>
              <div className="text-xs text-slate-500">
                Gửi mã <strong className="text-amber-300 font-mono-num">{room.code}</strong> hoặc Link mời cho đối thủ (Giới hạn 2 người)
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Character & Rule Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Your Fighter & Accessories Picker */}
        <div className="lg:col-span-7 bg-[#141824] border border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold uppercase text-white">
              Chọn chiến binh của bạn
            </h2>
            <span className="text-xs text-slate-400">
              {me?.name || playerName}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-[290px] overflow-y-auto pr-1">
            {CHARACTERS.map((ch) => {
              const unlocked = unlockedCharacters.includes(ch.id);
              const selected = selectedCharId === ch.id;
              return (
                <button
                  key={ch.id}
                  disabled={!unlocked}
                  onClick={() => handleSelectChar(ch.id)}
                  className={`p-2.5 rounded-lg border text-left transition-all ${
                    selected
                      ? 'bg-[#1D2438] border-amber-400'
                      : unlocked
                        ? 'bg-[#0F131F] border-slate-800 hover:border-slate-600'
                        : 'bg-[#0C0F18] border-slate-900 opacity-45 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-white truncate">{ch.name}</span>
                    {!unlocked && <Lock className="w-3 h-3 text-slate-500 shrink-0" />}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">{ch.archetype}</div>
                </button>
              );
            })}
          </div>

          {unlockedAccessories.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="text-xs font-semibold text-slate-400">
                Trang bị phụ kiện (Tối đa 2)
              </div>
              <div className="flex flex-wrap gap-2">
                {ACCESSORIES.filter((a) => unlockedAccessories.includes(a.id)).map((acc) => {
                  const active = selectedAccessories.includes(acc.id);
                  return (
                    <button
                      key={acc.id}
                      onClick={() => handleToggleAcc(acc.id)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#0F131F] border-slate-800 text-slate-300'
                      }`}
                    >
                      {acc.name} Lv.{accessoryLevels[acc.id] || 1}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Room Rules (Host Editable / Guest Read-Only) */}
        <div className="lg:col-span-5 bg-[#141824] border border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold uppercase text-white">
              Thiết lập trận đấu
            </h2>
            <span className="text-[11px] text-slate-400">
              {isHost ? 'Chỉ Host chỉnh sửa' : 'Host đang chọn'}
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="text-slate-400 mb-1.5 font-semibold">Thể loại</div>
              <div className="grid grid-cols-2 gap-1.5">
                {VARIANT_LABELS.map((v) => (
                  <button
                    key={v.id}
                    disabled={!isHost}
                    onClick={() => updateRule({ variant: v.id })}
                    className={`py-2 px-2.5 rounded-lg border font-semibold ${
                      room.rules.variant === v.id
                        ? 'bg-red-600/25 border-red-500 text-white'
                        : 'bg-[#0F131F] border-slate-800 text-slate-400'
                    } disabled:cursor-default`}
                  >
                    {v.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-slate-400 mb-1.5 font-semibold">Bản đồ</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {MAPS.map((m) => (
                  <button
                    key={m.id}
                    disabled={!isHost}
                    onClick={() => updateRule({ mapId: m.id })}
                    className={`py-1.5 px-2 rounded-lg border font-semibold truncate ${
                      room.rules.mapId === m.id
                        ? 'bg-sky-600/25 border-sky-400 text-white'
                        : 'bg-[#0F131F] border-slate-800 text-slate-400'
                    } disabled:cursor-default`}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-slate-400 mb-1 font-semibold">Số Round</div>
                <div className="flex gap-1.5">
                  {[1, 3, 5].map((r) => (
                    <button
                      key={r}
                      disabled={!isHost}
                      onClick={() => updateRule({ totalRounds: r })}
                      className={`flex-1 py-1.5 rounded border font-mono-num font-bold ${
                        room.rules.totalRounds === r
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-[#0F131F] border-slate-800 text-slate-400'
                      }`}
                    >
                      BO{r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-slate-400 mb-1 font-semibold">Thời gian</div>
                <div className="flex gap-1">
                  {[60, 90, 120, 0].map((t) => (
                    <button
                      key={t}
                      disabled={!isHost}
                      onClick={() => updateRule({ roundTime: t })}
                      className={`flex-1 py-1.5 rounded border font-mono-num font-bold ${
                        room.rules.roundTime === t
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-[#0F131F] border-slate-800 text-slate-400'
                      }`}
                    >
                      {t === 0 ? '∞' : `${t}s`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-slate-400 font-semibold">Thời tiết</span>
              <select
                disabled={!isHost}
                value={room.rules.weather}
                onChange={(e) => updateRule({ weather: e.target.value as WeatherType | 'random' })}
                className="bg-[#0F131F] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white outline-none"
              >
                <option value="random">Ngẫu nhiên</option>
                {Object.entries(WEATHER_CATALOG).map(([k, meta]) => (
                  <option key={k} value={k}>
                    {meta.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={room.rules.rageEnabled}
                  onChange={(e) => updateRule({ rageEnabled: e.target.checked })}
                />
                Nộ (Rage)
              </label>
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={room.rules.weatherEffectsEnabled}
                  onChange={(e) => updateRule({ weatherEffectsEnabled: e.target.checked })}
                />
                Hiệu ứng Thời tiết
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <footer className="bg-[#141824] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs text-slate-400">
          Điều khiển Online: Bạn dùng bộ phím <strong className="text-white">P1 (WASD + Z X C V + Q E R)</strong> hoặc nút bấm Mobile ngay trên máy mình.
        </div>

        <div className="flex items-center gap-3 ml-auto">
          {!isHost && room.guest && (
            <button
              onClick={() => {
                soundEngine.playSfx('click');
                onlineClient.setReady(!room.guest?.ready);
              }}
              className={`px-6 py-3 rounded-lg font-display text-xl font-bold uppercase flex items-center gap-2 transition-colors ${
                room.guest.ready
                  ? 'bg-amber-600 hover:bg-amber-500 text-slate-950'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              <CheckCircle2 className="w-5 h-5" />
              {room.guest.ready ? 'Hủy Sẵn Sàng' : 'Sẵn Sàng'}
            </button>
          )}

          {isHost && (
            <button
              disabled={!canStart}
              onClick={async () => {
                soundEngine.playSfx('rage');
                const res = await onlineClient.startMatch();
                if (!res.ok && res.error) {
                  setNotice({ type: 'error', text: res.error });
                }
              }}
              className="px-8 py-3 bg-red-600 hover:bg-red-500 disabled:opacity-45 disabled:cursor-not-allowed text-white font-display text-2xl font-bold uppercase rounded-lg flex items-center gap-2 shadow-lg shadow-red-600/20"
            >
              <Swords className="w-5 h-5" />
              Bắt Đầu Trận Đấu
            </button>
          )}
        </div>
      </footer>

      {/* Synchronized 3-Second Countdown Overlay */}
      {room.status === 'countdown' && (
        <div className="fixed inset-0 z-50 bg-black/80 flex flex-col items-center justify-center gap-4 p-6">
          <div className="text-sm uppercase tracking-[0.3em] text-amber-300 font-bold">
            Trận đấu sắp bắt đầu
          </div>
          <div className="font-display text-9xl font-extrabold italic text-white drop-shadow-[0_6px_30px_rgba(239,68,68,0.6)]">
            {Math.max(1, room.countdownSeconds)}
          </div>
          <div className="text-sm text-slate-300">
            {room.host.name} ({hostChar.name}) vs {room.guest?.name} ({guestChar?.name})
          </div>
        </div>
      )}
    </div>
  );
};
