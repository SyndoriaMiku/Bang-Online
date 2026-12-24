import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  useNavigate,
} from 'react-router-dom';
import type {
  Ack,
  GameAction,
  GameUpdatePayload,
  ModeId,
  PackId,
  RoomSummaryView,
  RoomView,
} from '@bang/game';
import { useAuth } from './auth';

const ACK_TIMEOUT_MS = 5000;

interface SocketContextValue {
  connected: boolean;
  lobbyLoaded: boolean;
  rooms: RoomSummaryView[];
  room: RoomView | null;
  game: GameUpdatePayload | null;
  createRoom(mode: ModeId, selectedPacks?: PackId[]): Promise<Ack<{ room: RoomView }>>;
  joinRoom(code: string): Promise<Ack<{ room: RoomView }>>;
  leaveRoom(): Promise<Ack<Record<string, never>>>;
  setReady(ready: boolean): Promise<Ack<{ room: RoomView }>>;
  kick(userId: string): Promise<Ack<{ room: RoomView }>>;
  startMatch(): Promise<Ack<{ room: RoomView }>>;
  rematch(): Promise<Ack<{ room: RoomView }>>;
  gameAction(action: GameAction): Promise<Ack<{}>>;
}

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const socketRef = useRef<Socket | null>(null);
  const mountedRef = useRef(true);
  const roomIdRef = useRef<string | null>(null);
  const navigateRef = useRef(navigate);
  const logoutRef = useRef(logout);
  navigateRef.current = navigate;
  logoutRef.current = logout;
  const [connected, setConnected] = useState(false);
  const [lobbyLoaded, setLobbyLoaded] = useState(false);
  const [rooms, setRooms] = useState<RoomSummaryView[]>([]);
  const [room, setRoom] = useState<RoomView | null>(null);
  const [game, setGame] = useState<GameUpdatePayload | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    const socket = io({ withCredentials: true });
    socketRef.current = socket;

    socket.on('connect', () => {
      if (!mountedRef.current) return;
      setConnected(true);
    });
    socket.on('disconnect', () => {
      if (!mountedRef.current) return;
      setConnected(false);
    });
    socket.on('connect_error', (error: Error) => {
      if (!mountedRef.current) return;
      setConnected(false);
      if (error.message === 'UNAUTHORIZED') {
        void logoutRef.current()
          .catch(() => undefined)
          .finally(() => navigateRef.current('/login', { replace: true }));
      }
    });
    socket.on('lobby:update', (payload: { rooms: RoomSummaryView[] }) => {
      if (!mountedRef.current) return;
      setRooms(payload.rooms);
      setLobbyLoaded(true);
    });
    socket.on('room:update', (payload: { room: RoomView | null }) => {
      if (!mountedRef.current) return;
      const nextRoom = payload.room;
      setRoom(nextRoom);
      const nextId = nextRoom?.id ?? null;
      if (roomIdRef.current !== nextId) {
        roomIdRef.current = nextId;
        setGame(null);
      }
      if (!nextRoom || nextRoom.status === 'waiting') {
        setGame(null);
      }
    });
    socket.on('game:update', (payload: GameUpdatePayload) => {
      if (!mountedRef.current) return;
      setGame(payload);
    });

    return () => {
      mountedRef.current = false;
      socket.off();
      socket.close();
      socketRef.current = null;
    };
  }, []);

  const emitAck = useCallback(<T,>(event: string, payload: unknown): Promise<Ack<T>> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket || !socket.connected) {
        resolve({ ok: false, error: 'DISCONNECTED' });
        return;
      }
      let settled = false;
      const settle = (response: Ack<T>) => {
        if (settled) return;
        settled = true;
        if (mountedRef.current) resolve(response);
      };
      const timer = window.setTimeout(() => {
        settle({ ok: false, error: 'DISCONNECTED' });
      }, ACK_TIMEOUT_MS);
      socket.emit(event, payload, (response: Ack<T>) => {
        window.clearTimeout(timer);
        settle(response);
      });
    });
  }, []);

  const createRoom = useCallback(
    (mode: ModeId, selectedPacks: PackId[] = ['basic']) =>
      emitAck<{ room: RoomView }>('room:create', { mode, selectedPacks }),
    [emitAck],
  );
  const joinRoom = useCallback(
    (code: string) => emitAck<{ room: RoomView }>('room:join', { code }),
    [emitAck],
  );
  const leaveRoom = useCallback(
    () => emitAck<Record<string, never>>('room:leave', {}),
    [emitAck],
  );
  const setReady = useCallback(
    (ready: boolean) => emitAck<{ room: RoomView }>('room:ready', { ready }),
    [emitAck],
  );
  const kick = useCallback(
    (userId: string) => emitAck<{ room: RoomView }>('room:kick', { userId }),
    [emitAck],
  );
  const startMatch = useCallback(
    () => emitAck<{ room: RoomView }>('room:start', {}),
    [emitAck],
  );
  const rematch = useCallback(
    () => emitAck<{ room: RoomView }>('room:rematch', {}),
    [emitAck],
  );
  const gameAction = useCallback(
    (action: GameAction) => emitAck<{}>('game:action', action),
    [emitAck],
  );

  const value = useMemo(
    () => ({
      connected,
      lobbyLoaded,
      rooms,
      room,
      game,
      createRoom,
      joinRoom,
      leaveRoom,
      setReady,
      kick,
      startMatch,
      rematch,
      gameAction,
    }),
    [
      connected,
      lobbyLoaded,
      rooms,
      room,
      game,
      createRoom,
      joinRoom,
      leaveRoom,
      setReady,
      kick,
      startMatch,
      rematch,
      gameAction,
    ],
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket(): SocketContextValue {
  const context = useContext(SocketContext);
  if (!context) throw new Error('useSocket must be used inside SocketProvider');
  return context;
}
