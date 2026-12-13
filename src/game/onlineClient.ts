import { io, Socket } from 'socket.io-client';
import {
  MatchResult,
  NetBattleSnapshot,
  OnlineRoomRules,
  OnlineRoomState,
  RemoteInputPacket,
} from './types';

export interface OnlineConnectionSnapshot {
  connected: boolean;
  reconnecting: boolean;
  pingMs: number | null;
  role: 'host' | 'guest' | null;
  room: OnlineRoomState | null;
  error: string | null;
}

export interface PeerDisconnectNotice {
  role: 'host' | 'guest';
  name: string;
  graceSeconds: number;
}

export interface PeerLeftNotice {
  role: 'host' | 'guest';
  wasPlaying: boolean;
  message: string;
}

export interface RoomClosedNotice {
  code: string;
  reason: string;
  message: string;
}

type AckResponse = {
  ok: boolean;
  error?: string;
  role?: 'host' | 'guest';
  playerToken?: string;
  room?: OnlineRoomState;
  lastSnapshot?: NetBattleSnapshot | null;
};

class OnlineClientService {
  private socket: Socket | null = null;
  private state: OnlineConnectionSnapshot = {
    connected: false,
    reconnecting: false,
    pingMs: null,
    role: null,
    room: null,
    error: null,
  };
  private playerToken: string | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private stateListeners = new Set<(s: OnlineConnectionSnapshot) => void>();

  private emitState(): void {
    const snap = { ...this.state };
    for (const cb of this.stateListeners) {
      cb(snap);
    }
  }

  public getState(): OnlineConnectionSnapshot {
    return { ...this.state };
  }

  public subscribeState(cb: (s: OnlineConnectionSnapshot) => void): () => void {
    this.stateListeners.add(cb);
    cb(this.getState());
    return () => {
      this.stateListeners.delete(cb);
    };
  }

  public ensureConnected(): Socket {
    if (this.socket) {
      if (!this.socket.connected) {
        this.socket.connect();
      }
      return this.socket;
    }

    const serverUrl = import.meta.env.VITE_SERVER_URL?.trim();
    const socketOptions = {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 3000,
    };

    const socket = serverUrl
      ? io(serverUrl.replace(/\/+$/, ''), socketOptions)
      : io(socketOptions);
    this.socket = socket;

    socket.on('connect', () => {
      const wasInRoom = Boolean(this.state.room?.code && this.playerToken);
      this.state.connected = true;
      this.state.reconnecting = false;
      this.state.error = null;
      this.emitState();

      if (wasInRoom && this.state.room?.code && this.playerToken) {
        socket.emit(
          'room:rejoin',
          { code: this.state.room.code, playerToken: this.playerToken },
          (res: AckResponse) => {
            if (res?.ok && res.room) {
              this.state.room = res.room;
              this.state.role = res.role || this.state.role;
              this.state.error = null;
              this.emitState();
              if (res.lastSnapshot && res.role === 'guest') {
                this.dispatchCustom('battle:snapshot', res.lastSnapshot);
              }
            } else {
              this.clearSession();
              this.state.error = res?.error || 'Phiên phòng đã hết hạn.';
              this.emitState();
            }
          }
        );
      }
    });

    socket.on('disconnect', () => {
      this.state.connected = false;
      this.state.reconnecting = Boolean(this.state.room);
      this.emitState();
    });

    socket.on('connect_error', () => {
      this.state.connected = false;
      this.state.reconnecting = true;
      this.emitState();
    });

    socket.on('room:state', (room: OnlineRoomState) => {
      this.state.room = room;
      this.emitState();
    });

    socket.on('room:closed', () => {
      this.clearSession();
    });

    if (!this.pingTimer) {
      this.pingTimer = setInterval(() => {
        if (!this.socket?.connected) return;
        const sentAt = performance.now();
        this.socket.emit('net:ping', Date.now(), () => {
          this.state.pingMs = Math.max(1, Math.round(performance.now() - sentAt));
          this.emitState();
        });
      }, 3000);
    }

    return socket;
  }

  private customListeners = new Map<string, Set<(payload: unknown) => void>>();

  private dispatchCustom(event: string, payload: unknown): void {
    const set = this.customListeners.get(event);
    if (!set) return;
    for (const cb of set) {
      cb(payload);
    }
  }

  public onEvent<T = unknown>(event: string, cb: (payload: T) => void): () => void {
    const socket = this.ensureConnected();
    const wrapped = (payload: T) => cb(payload);
    socket.on(event, wrapped);

    let localSet = this.customListeners.get(event);
    if (!localSet) {
      localSet = new Set();
      this.customListeners.set(event, localSet);
    }
    const customWrapped = wrapped as (payload: unknown) => void;
    localSet.add(customWrapped);

    return () => {
      socket.off(event, wrapped);
      this.customListeners.get(event)?.delete(customWrapped);
    };
  }

  public clearSession(): void {
    this.playerToken = null;
    this.state.role = null;
    this.state.room = null;
    this.state.reconnecting = false;
    this.emitState();
  }

  public async createRoom(payload: {
    name: string;
    characterId: string;
    accessories: string[];
    accessoryLevels: Record<string, number>;
    rules?: Partial<OnlineRoomRules>;
  }): Promise<AckResponse> {
    const socket = this.ensureConnected();
    return new Promise((resolve) => {
      socket.emit('room:create', payload, (res: AckResponse) => {
        if (res?.ok && res.room && res.playerToken) {
          this.playerToken = res.playerToken;
          this.state.role = 'host';
          this.state.room = res.room;
          this.state.error = null;
          this.emitState();
        }
        resolve(res || { ok: false, error: 'Không thể tạo phòng.' });
      });
    });
  }

  public async joinRoom(payload: {
    code: string;
    name: string;
    characterId: string;
    accessories: string[];
    accessoryLevels: Record<string, number>;
  }): Promise<AckResponse> {
    const socket = this.ensureConnected();
    return new Promise((resolve) => {
      socket.emit('room:join', payload, (res: AckResponse) => {
        if (res?.ok && res.room && res.playerToken) {
          this.playerToken = res.playerToken;
          this.state.role = 'guest';
          this.state.room = res.room;
          this.state.error = null;
          this.emitState();
        }
        resolve(res || { ok: false, error: 'Không thể tham gia phòng.' });
      });
    });
  }

  public updateSelection(payload: {
    name?: string;
    characterId?: string;
    accessories?: string[];
    accessoryLevels?: Record<string, number>;
  }): void {
    this.ensureConnected().emit('room:select', payload);
  }

  public setReady(ready: boolean): void {
    this.ensureConnected().emit('room:ready', { ready });
  }

  public updateRules(rules: Partial<OnlineRoomRules>): void {
    this.ensureConnected().emit('room:update_rules', rules);
  }

  public async startMatch(): Promise<{ ok: boolean; error?: string }> {
    const socket = this.ensureConnected();
    return new Promise((resolve) => {
      socket.emit('room:start', {}, (res: { ok: boolean; error?: string }) => {
        resolve(res || { ok: false, error: 'Không thể bắt đầu trận đấu.' });
      });
    });
  }

  public returnToLobby(): void {
    this.ensureConnected().emit('room:return_lobby');
  }

  public leaveRoom(): void {
    if (this.socket) {
      this.socket.emit('room:leave');
    }
    this.clearSession();
  }

  public closeRoom(): void {
    if (this.socket) {
      this.socket.emit('room:close');
    }
    this.clearSession();
  }

  public sendInput(packet: RemoteInputPacket): void {
    if (!this.socket?.connected || this.state.role !== 'guest') return;
    this.socket.emit('battle:input', packet);
  }

  public sendSnapshot(snapshot: NetBattleSnapshot): void {
    if (!this.socket?.connected || this.state.role !== 'host') return;
    this.socket.emit('battle:snapshot', snapshot);
  }

  public sendMatchOver(result: MatchResult): void {
    if (!this.socket?.connected || this.state.role !== 'host') return;
    this.socket.emit('battle:match_over', result);
  }
}

export const onlineClient = new OnlineClientService();
