import express from 'express';
import http from 'http';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Server } from 'socket.io';
import type { Socket } from 'socket.io';

type WeatherType =
  | 'sunny'
  | 'rain'
  | 'thunderstorm'
  | 'snow'
  | 'blizzard'
  | 'fog'
  | 'sandstorm'
  | 'heatwave';

type OnlineVariant = 'standard' | 'koth' | 'random_chaos' | 'sudden_death';
type ControlAction =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'attack'
  | 'skill1'
  | 'skill2'
  | 'skill3'
  | 'block'
  | 'dash'
  | 'rage';

interface RoomPlayerInternal {
  role: 'host' | 'guest';
  socketId: string;
  token: string;
  name: string;
  characterId: string;
  accessories: string[];
  accessoryLevels: Record<string, number>;
  ready: boolean;
  connected: boolean;
  disconnectTimer: ReturnType<typeof setTimeout> | null;
}

interface RoomRules {
  variant: OnlineVariant;
  mapId: string;
  roundTime: number;
  totalRounds: number;
  weather: WeatherType | 'random';
  dynamicWeather: boolean;
  rageEnabled: boolean;
  weatherEffectsEnabled: boolean;
}

interface RoomInternal {
  code: string;
  status: 'waiting' | 'countdown' | 'playing' | 'ended';
  countdownSeconds: number;
  countdownTimer: ReturnType<typeof setInterval> | null;
  host: RoomPlayerInternal;
  guest: RoomPlayerInternal | null;
  rules: RoomRules;
  expiresAt: number;
  lastActivityAt: number;
  lastInputSeq: number;
  lastSnapshotTick: number;
  lastSnapshot: unknown | null;
}

const PORT = Number(process.env.PORT) || 3000;
const ROOM_IDLE_TTL_MS = 15 * 60 * 1000;
const RECONNECT_GRACE_MS = 20 * 1000;

const ALLOWED_CHARS = new Set([
  'doraemon',
  'baoc',
  'ninja',
  'bo_chien_binh',
  'mit_to_bit',
  'mahoraga',
  'pyra',
  'glacius',
  'volt',
  'titan',
  'seraphina',
  'graviton',
  'boomer',
  'chronos',
  'kensei',
  'chef_bun_bo',
  'steve',
]);

const ALLOWED_ACCESSORIES = new Set([
  'acc_gauntlet',
  'acc_boots',
  'acc_armor',
  'acc_ring',
  'acc_charm',
  'acc_bloodgem',
  'acc_rageorb',
  'acc_scarf',
]);

const ALLOWED_MAPS = new Set([
  'city',
  'colosseum',
  'forest',
  'factory',
  'space',
  'volcano',
  'snowpeak',
]);

const ALLOWED_WEATHERS = new Set([
  'random',
  'sunny',
  'rain',
  'thunderstorm',
  'snow',
  'blizzard',
  'fog',
  'sandstorm',
  'heatwave',
]);

const ALLOWED_VARIANTS = new Set<OnlineVariant>([
  'standard',
  'koth',
  'random_chaos',
  'sudden_death',
]);

const CONTROL_ACTIONS: ControlAction[] = [
  'up',
  'down',
  'left',
  'right',
  'attack',
  'skill1',
  'skill2',
  'skill3',
  'block',
  'dash',
  'rage',
];

const rooms = new Map<string, RoomInternal>();
const socketToRoom = new Map<string, { code: string; role: 'host' | 'guest' }>();
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(socketId: string, bucket: string, maxCount: number, windowMs: number): boolean {
  const key = `${socketId}:${bucket}`;
  const now = Date.now();
  const list = rateBuckets.get(key) || [];
  const filtered = list.filter((t) => now - t < windowMs);
  if (filtered.length >= maxCount) {
    rateBuckets.set(key, filtered);
    return false;
  }
  filtered.push(now);
  rateBuckets.set(key, filtered);
  return true;
}

function clearSocketRates(socketId: string): void {
  for (const key of rateBuckets.keys()) {
    if (key.startsWith(`${socketId}:`)) {
      rateBuckets.delete(key);
    }
  }
}

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[<>"'`\x00-\x1F\x7F]/g, '').trim().slice(0, 20);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeCharId(raw: unknown): string {
  return typeof raw === 'string' && ALLOWED_CHARS.has(raw) ? raw : 'doraemon';
}

function sanitizeAccessories(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && ALLOWED_ACCESSORIES.has(item) && !out.includes(item)) {
      out.push(item);
      if (out.length >= 2) break;
    }
  }
  return out;
}

function sanitizeAccLevels(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!ALLOWED_ACCESSORIES.has(k)) continue;
    const n = Number(v);
    if (Number.isFinite(n)) {
      out[k] = Math.max(1, Math.min(10, Math.floor(n)));
    }
  }
  return out;
}

function sanitizeRules(raw: unknown, prev?: RoomRules): RoomRules {
  const base: RoomRules = prev || {
    variant: 'standard',
    mapId: 'city',
    roundTime: 90,
    totalRounds: 3,
    weather: 'random',
    dynamicWeather: true,
    rageEnabled: true,
    weatherEffectsEnabled: true,
  };
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const variant =
    typeof r.variant === 'string' && ALLOWED_VARIANTS.has(r.variant as OnlineVariant)
      ? (r.variant as OnlineVariant)
      : base.variant;
  const mapId = typeof r.mapId === 'string' && ALLOWED_MAPS.has(r.mapId) ? r.mapId : base.mapId;
  const roundTime = [0, 60, 90, 120, 180].includes(Number(r.roundTime))
    ? Number(r.roundTime)
    : base.roundTime;
  const totalRounds = [1, 3, 5].includes(Number(r.totalRounds))
    ? Number(r.totalRounds)
    : base.totalRounds;
  const weather =
    typeof r.weather === 'string' && ALLOWED_WEATHERS.has(r.weather)
      ? (r.weather as WeatherType | 'random')
      : base.weather;

  return {
    variant,
    mapId,
    roundTime,
    totalRounds,
    weather,
    dynamicWeather: typeof r.dynamicWeather === 'boolean' ? r.dynamicWeather : base.dynamicWeather,
    rageEnabled: typeof r.rageEnabled === 'boolean' ? r.rageEnabled : base.rageEnabled,
    weatherEffectsEnabled:
      typeof r.weatherEffectsEnabled === 'boolean'
        ? r.weatherEffectsEnabled
        : base.weatherEffectsEnabled,
  };
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 24; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += alphabet[bytes[i] % alphabet.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function toPublicPlayer(p: RoomPlayerInternal) {
  return {
    role: p.role,
    name: p.name,
    characterId: p.characterId,
    accessories: p.accessories,
    accessoryLevels: p.accessoryLevels,
    ready: p.ready,
    connected: p.connected,
  };
}

function toPublicRoom(room: RoomInternal) {
  return {
    code: room.code,
    status: room.status,
    countdownSeconds: room.countdownSeconds,
    host: toPublicPlayer(room.host),
    guest: room.guest ? toPublicPlayer(room.guest) : null,
    rules: room.rules,
    expiresAt: room.expiresAt,
  };
}

function touchRoom(room: RoomInternal): void {
  const now = Date.now();
  room.lastActivityAt = now;
  room.expiresAt = now + ROOM_IDLE_TTL_MS;
}

function cancelCountdown(room: RoomInternal): void {
  if (room.countdownTimer) {
    clearInterval(room.countdownTimer);
    room.countdownTimer = null;
  }
  if (room.status === 'countdown') {
    room.status = 'waiting';
    room.countdownSeconds = 0;
  }
}

function destroyRoom(io: Server, room: RoomInternal, reason: string, message: string): void {
  cancelCountdown(room);
  if (room.host.disconnectTimer) clearTimeout(room.host.disconnectTimer);
  if (room.guest?.disconnectTimer) clearTimeout(room.guest.disconnectTimer);
  socketToRoom.delete(room.host.socketId);
  if (room.guest) socketToRoom.delete(room.guest.socketId);

  io.to(room.code).emit('room:closed', { code: room.code, reason, message });
  io.in(room.code).socketsLeave(room.code);
  rooms.delete(room.code);
}

function leavePreviousMembership(io: Server, socket: Socket): void {
  const existing = socketToRoom.get(socket.id);
  if (!existing) return;
  const room = rooms.get(existing.code);
  socketToRoom.delete(socket.id);
  socket.leave(existing.code);
  if (!room) return;

  if (existing.role === 'host') {
    destroyRoom(io, room, 'host_left', 'Host đã rời phòng và đóng trận đấu.');
  } else if (room.guest && room.guest.socketId === socket.id) {
    if (room.guest.disconnectTimer) clearTimeout(room.guest.disconnectTimer);
    const wasPlaying = room.status === 'playing';
    cancelCountdown(room);
    room.guest = null;
    if (wasPlaying) {
      room.status = 'waiting';
    }
    touchRoom(room);
    io.to(room.code).emit('room:peer_left', {
      role: 'guest',
      wasPlaying,
      message: wasPlaying ? 'Người chơi 2 đã thoát trận đấu.' : 'Người chơi 2 đã rời phòng.',
    });
    io.to(room.code).emit('room:state', toPublicRoom(room));
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: true, credentials: true },
    pingInterval: 10000,
    pingTimeout: 8000,
    maxHttpBufferSize: 128 * 1024,
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  io.on('connection', (socket) => {
    socket.on('net:ping', (clientTs: number, ack?: (serverTs: number, clientEcho: number) => void) => {
      if (typeof ack === 'function') {
        ack(Date.now(), typeof clientTs === 'number' ? clientTs : Date.now());
      }
    });

    // 1. Host creates a private room
    socket.on('room:create', (payload: unknown, ack?: (res: unknown) => void) => {
      if (!checkRateLimit(socket.id, 'room_write', 8, 10000)) {
        ack?.({ ok: false, error: 'Bạn thao tác quá nhanh, vui lòng thử lại sau vài giây.' });
        return;
      }
      leavePreviousMembership(io, socket);

      const p = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
      const code = generateRoomCode();
      const token = crypto.randomUUID();
      const now = Date.now();

      const room: RoomInternal = {
        code,
        status: 'waiting',
        countdownSeconds: 0,
        countdownTimer: null,
        host: {
          role: 'host',
          socketId: socket.id,
          token,
          name: sanitizeName(p.name, 'Player 1'),
          characterId: sanitizeCharId(p.characterId),
          accessories: sanitizeAccessories(p.accessories),
          accessoryLevels: sanitizeAccLevels(p.accessoryLevels),
          ready: true,
          connected: true,
          disconnectTimer: null,
        },
        guest: null,
        rules: sanitizeRules(p.rules),
        expiresAt: now + ROOM_IDLE_TTL_MS,
        lastActivityAt: now,
        lastInputSeq: -1,
        lastSnapshotTick: -1,
        lastSnapshot: null,
      };

      rooms.set(code, room);
      socketToRoom.set(socket.id, { code, role: 'host' });
      socket.join(code);

      const state = toPublicRoom(room);
      ack?.({ ok: true, role: 'host', playerToken: token, room: state });
      socket.emit('room:state', state);
    });

    // 2. Guest joins by 6-char room code
    socket.on('room:join', (payload: unknown, ack?: (res: unknown) => void) => {
      if (!checkRateLimit(socket.id, 'room_write', 8, 10000)) {
        ack?.({ ok: false, error: 'Bạn thử vào phòng quá nhanh, vui lòng đợi.' });
        return;
      }

      const p = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
      const code = typeof p.code === 'string' ? p.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
      if (code.length < 4 || code.length > 8) {
        ack?.({ ok: false, error: 'Mã phòng không hợp lệ.' });
        return;
      }

      const room = rooms.get(code);
      if (!room) {
        ack?.({ ok: false, error: 'Phòng không tồn tại hoặc đã hết hạn.' });
        return;
      }
      if (Date.now() > room.expiresAt) {
        destroyRoom(io, room, 'expired', 'Phòng đã hết hạn do không hoạt động.');
        ack?.({ ok: false, error: 'Phòng đã hết hạn.' });
        return;
      }
      if (room.guest !== null) {
        ack?.({ ok: false, error: 'Phòng đã đủ 2 người chơi!' });
        return;
      }
      if (room.status === 'playing' || room.status === 'countdown') {
        ack?.({ ok: false, error: 'Trận đấu đang diễn ra.' });
        return;
      }

      leavePreviousMembership(io, socket);

      const token = crypto.randomUUID();
      room.guest = {
        role: 'guest',
        socketId: socket.id,
        token,
        name: sanitizeName(p.name, 'Player 2'),
        characterId: sanitizeCharId(p.characterId),
        accessories: sanitizeAccessories(p.accessories),
        accessoryLevels: sanitizeAccLevels(p.accessoryLevels),
        ready: false,
        connected: true,
        disconnectTimer: null,
      };
      touchRoom(room);
      socketToRoom.set(socket.id, { code, role: 'guest' });
      socket.join(code);

      const state = toPublicRoom(room);
      ack?.({ ok: true, role: 'guest', playerToken: token, room: state });
      io.to(code).emit('room:state', state);
    });

    // 3. Auto-reconnect rejoin with secret token
    socket.on('room:rejoin', (payload: unknown, ack?: (res: unknown) => void) => {
      const p = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
      const code = typeof p.code === 'string' ? p.code.trim().toUpperCase() : '';
      const token = typeof p.playerToken === 'string' ? p.playerToken : '';
      const room = rooms.get(code);
      if (!room || !token) {
        ack?.({ ok: false, error: 'Phòng không còn tồn tại.' });
        return;
      }

      let matched: RoomPlayerInternal | null = null;
      if (room.host.token === token) matched = room.host;
      else if (room.guest && room.guest.token === token) matched = room.guest;

      if (!matched) {
        ack?.({ ok: false, error: 'Phiên kết nối không hợp lệ.' });
        return;
      }

      if (matched.disconnectTimer) {
        clearTimeout(matched.disconnectTimer);
        matched.disconnectTimer = null;
      }

      socketToRoom.delete(matched.socketId);
      matched.socketId = socket.id;
      matched.connected = true;
      socketToRoom.set(socket.id, { code, role: matched.role });
      socket.join(code);
      touchRoom(room);

      const state = toPublicRoom(room);
      ack?.({
        ok: true,
        role: matched.role,
        room: state,
        lastSnapshot: room.status === 'playing' ? room.lastSnapshot : null,
      });
      io.to(code).emit('room:state', state);
      socket.to(code).emit('room:peer_reconnected', {
        role: matched.role,
        name: matched.name,
      });
    });

    // 4. Lobby selections (Character, Accessories, Name)
    socket.on('room:select', (payload: unknown) => {
      if (!checkRateLimit(socket.id, 'lobby_update', 20, 5000)) return;
      const member = socketToRoom.get(socket.id);
      if (!member) return;
      const room = rooms.get(member.code);
      if (!room || (room.status !== 'waiting' && room.status !== 'ended')) return;

      const player = member.role === 'host' ? room.host : room.guest;
      if (!player) return;
      const p = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};

      if (p.characterId !== undefined) player.characterId = sanitizeCharId(p.characterId);
      if (p.accessories !== undefined) player.accessories = sanitizeAccessories(p.accessories);
      if (p.accessoryLevels !== undefined) player.accessoryLevels = sanitizeAccLevels(p.accessoryLevels);
      if (p.name !== undefined) player.name = sanitizeName(p.name, player.name);

      touchRoom(room);
      io.to(room.code).emit('room:state', toPublicRoom(room));
    });

    // 5. Ready / Unready Toggle
    socket.on('room:ready', (payload: unknown) => {
      if (!checkRateLimit(socket.id, 'lobby_update', 15, 5000)) return;
      const member = socketToRoom.get(socket.id);
      if (!member) return;
      const room = rooms.get(member.code);
      if (!room) return;

      const player = member.role === 'host' ? room.host : room.guest;
      if (!player) return;
      const p = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
      player.ready = Boolean(p.ready);

      if (!player.ready && room.status === 'countdown') {
        cancelCountdown(room);
      }

      touchRoom(room);
      io.to(room.code).emit('room:state', toPublicRoom(room));
    });

    // 6. Host updates room rules (Map, Mode variant, Rounds, Weather, Rage)
    socket.on('room:update_rules', (payload: unknown) => {
      if (!checkRateLimit(socket.id, 'lobby_update', 20, 5000)) return;
      const member = socketToRoom.get(socket.id);
      if (!member || member.role !== 'host') return;
      const room = rooms.get(member.code);
      if (!room || room.status !== 'waiting') return;

      room.rules = sanitizeRules(payload, room.rules);
      touchRoom(room);
      io.to(room.code).emit('room:state', toPublicRoom(room));
    });

    // 7. Host starts 3-second countdown
    socket.on('room:start', (_payload: unknown, ack?: (res: unknown) => void) => {
      if (!checkRateLimit(socket.id, 'room_write', 6, 10000)) return;
      const member = socketToRoom.get(socket.id);
      if (!member || member.role !== 'host') {
        ack?.({ ok: false, error: 'Chỉ Host mới có quyền bắt đầu trận đấu.' });
        return;
      }
      const room = rooms.get(member.code);
      if (!room) return;
      if (room.status !== 'waiting' && room.status !== 'ended') return;
      if (!room.guest || !room.guest.connected) {
        ack?.({ ok: false, error: 'Cần có 2 người chơi kết nối trong phòng.' });
        return;
      }
      if (!room.guest.ready) {
        ack?.({ ok: false, error: 'Người chơi 2 chưa nhấn Sẵn sàng.' });
        return;
      }

      cancelCountdown(room);
      room.status = 'countdown';
      room.countdownSeconds = 3;
      room.lastInputSeq = -1;
      room.lastSnapshotTick = -1;
      room.lastSnapshot = null;
      touchRoom(room);
      io.to(room.code).emit('room:state', toPublicRoom(room));
      ack?.({ ok: true });

      room.countdownTimer = setInterval(() => {
        if (!rooms.has(room.code) || room.status !== 'countdown') {
          cancelCountdown(room);
          return;
        }
        if (!room.guest || !room.guest.connected || !room.guest.ready || !room.host.connected) {
          cancelCountdown(room);
          io.to(room.code).emit('room:state', toPublicRoom(room));
          return;
        }
        room.countdownSeconds -= 1;
        if (room.countdownSeconds <= 0) {
          cancelCountdown(room);
          room.status = 'playing';
          room.countdownSeconds = 0;
          touchRoom(room);
          const pub = toPublicRoom(room);
          io.to(room.code).emit('room:state', pub);
          io.to(room.code).emit('room:match_start', pub);
        } else {
          io.to(room.code).emit('room:state', toPublicRoom(room));
        }
      }, 1000);
    });

    // 8. Host returns room to waiting lobby (for Rematch)
    socket.on('room:return_lobby', () => {
      const member = socketToRoom.get(socket.id);
      if (!member || member.role !== 'host') return;
      const room = rooms.get(member.code);
      if (!room) return;

      cancelCountdown(room);
      room.status = 'waiting';
      room.lastSnapshot = null;
      room.lastInputSeq = -1;
      room.lastSnapshotTick = -1;
      if (room.guest) room.guest.ready = false;
      touchRoom(room);
      io.to(room.code).emit('room:state', toPublicRoom(room));
      io.to(room.code).emit('room:returned_lobby', toPublicRoom(room));
    });

    // 9. Explicit Leave / Close Room
    socket.on('room:leave', () => {
      leavePreviousMembership(io, socket);
    });

    socket.on('room:close', () => {
      const member = socketToRoom.get(socket.id);
      if (!member || member.role !== 'host') return;
      const room = rooms.get(member.code);
      if (!room) return;
      destroyRoom(io, room, 'host_closed', 'Host đã đóng phòng.');
    });

    // 10. Guest sends battle input -> validated & forwarded to Host
    socket.on('battle:input', (payload: unknown) => {
      if (!checkRateLimit(socket.id, 'battle_input', 45, 1000)) return;
      const member = socketToRoom.get(socket.id);
      if (!member || member.role !== 'guest') return;
      const room = rooms.get(member.code);
      if (!room || room.status !== 'playing' || !room.host.connected) return;

      if (!payload || typeof payload !== 'object') return;
      const p = payload as Record<string, unknown>;
      const seq = Number(p.seq);
      if (!Number.isInteger(seq) || seq < 0 || seq <= room.lastInputSeq) return;
      if (!p.actions || typeof p.actions !== 'object') return;

      const rawActions = p.actions as Record<string, unknown>;
      const cleanActions = {} as Record<ControlAction, boolean>;
      for (const act of CONTROL_ACTIONS) {
        cleanActions[act] = Boolean(rawActions[act]);
      }
      const dtd = p.doubleTapDashDir === -1 || p.doubleTapDashDir === 1 ? p.doubleTapDashDir : 0;

      room.lastInputSeq = seq;
      room.lastActivityAt = Date.now();
      io.to(room.host.socketId).emit('battle:input', {
        seq,
        actions: cleanActions,
        doubleTapDashDir: dtd,
      });
    });

    // 11. Host sends authoritative battle snapshot -> validated & forwarded to Guest
    socket.on('battle:snapshot', (payload: unknown) => {
      if (!checkRateLimit(socket.id, 'battle_snapshot', 40, 1000)) return;
      const member = socketToRoom.get(socket.id);
      if (!member || member.role !== 'host') return;
      const room = rooms.get(member.code);
      if (!room || room.status !== 'playing' || !room.guest) return;

      if (!payload || typeof payload !== 'object') return;
      const p = payload as Record<string, unknown>;
      const tick = Number(p.tick);
      if (!Number.isInteger(tick) || tick < 0 || tick <= room.lastSnapshotTick) return;
      if (!Array.isArray(p.fighters) || p.fighters.length !== 2) return;

      room.lastSnapshotTick = tick;
      room.lastSnapshot = payload;
      room.lastActivityAt = Date.now();
      if (room.guest.connected) {
        io.to(room.guest.socketId).emit('battle:snapshot', payload);
      }
    });

    // 12. Host sends authoritative Match Over result -> broadcast to Guest
    socket.on('battle:match_over', (payload: unknown) => {
      const member = socketToRoom.get(socket.id);
      if (!member || member.role !== 'host') return;
      const room = rooms.get(member.code);
      if (!room) return;

      room.status = 'ended';
      touchRoom(room);
      if (room.guest?.connected) {
        io.to(room.guest.socketId).emit('battle:match_over', payload);
      }
      io.to(room.code).emit('room:state', toPublicRoom(room));
    });

    // 13. Connection drop -> 20s reconnect grace timer
    socket.on('disconnect', () => {
      clearSocketRates(socket.id);
      const member = socketToRoom.get(socket.id);
      if (!member) return;
      const room = rooms.get(member.code);
      if (!room) {
        socketToRoom.delete(socket.id);
        return;
      }

      const player = member.role === 'host' ? room.host : room.guest;
      if (!player || player.socketId !== socket.id) return;

      player.connected = false;
      cancelCountdown(room);
      io.to(room.code).emit('room:state', toPublicRoom(room));
      socket.to(room.code).emit('room:peer_disconnected', {
        role: player.role,
        name: player.name,
        graceSeconds: Math.round(RECONNECT_GRACE_MS / 1000),
      });

      if (player.disconnectTimer) clearTimeout(player.disconnectTimer);
      player.disconnectTimer = setTimeout(() => {
        const currentRoom = rooms.get(room.code);
        if (!currentRoom) return;
        const currentPlayer = member.role === 'host' ? currentRoom.host : currentRoom.guest;
        if (!currentPlayer || currentPlayer.connected) return;

        if (member.role === 'host') {
          destroyRoom(
            io,
            currentRoom,
            'host_disconnected',
            'Host mất kết nối quá lâu, phòng đã đóng.'
          );
        } else {
          socketToRoom.delete(currentPlayer.socketId);
          const wasPlaying = currentRoom.status === 'playing';
          currentRoom.guest = null;
          if (wasPlaying) currentRoom.status = 'waiting';
          touchRoom(currentRoom);
          io.to(currentRoom.code).emit('room:peer_left', {
            role: 'guest',
            wasPlaying,
            message: wasPlaying
              ? 'Người chơi 2 mất kết nối quá lâu và đã thoát trận.'
              : 'Người chơi 2 đã mất kết nối.',
          });
          io.to(currentRoom.code).emit('room:state', toPublicRoom(currentRoom));
        }
      }, RECONNECT_GRACE_MS);
    });
  });

  // Periodic Room Expiration Sweep (every 30s)
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (now > room.expiresAt) {
        destroyRoom(io, room, 'expired', 'Phòng đã hết hạn do quá thời gian chờ.');
      }
    }
  }, 30000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Frx Arena! server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
