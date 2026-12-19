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
import type { Ack, ModeId, RoomSummaryView, RoomView } from '@bang/game';

interface SocketContextValue {
  connected: boolean;
  rooms: RoomSummaryView[];
  room: RoomView | null;
  createRoom(mode: ModeId): Promise<Ack<{ room: RoomView }>>;
  joinRoom(code: string): Promise<Ack<{ room: RoomView }>>;
  leaveRoom(): Promise<Ack<Record<string, never>>>;
  setReady(ready: boolean): Promise<Ack<{ room: RoomView }>>;
  kick(userId: string): Promise<Ack<{ room: RoomView }>>;
  startMatch(): Promise<Ack<{ room: RoomView }>>;
}

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [rooms, setRooms] = useState<RoomSummaryView[]>([]);
  const [room, setRoom] = useState<RoomView | null>(null);

  useEffect(() => {
    const socket = io({ withCredentials: true });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => setConnected(false));
    socket.on('lobby:update', (payload: { rooms: RoomSummaryView[] }) => {
      setRooms(payload.rooms);
    });
    socket.on('room:update', (payload: { room: RoomView | null }) => {
      setRoom(payload.room);
    });

    return () => {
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
      socket.emit(event, payload, (response: Ack<T>) => resolve(response));
    });
  }, []);

  const createRoom = useCallback(
    (mode: ModeId) => emitAck<{ room: RoomView }>('room:create', { mode }),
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

  const value = useMemo(
    () => ({
      connected,
      rooms,
      room,
      createRoom,
      joinRoom,
      leaveRoom,
      setReady,
      kick,
      startMatch,
    }),
    [connected, rooms, room, createRoom, joinRoom, leaveRoom, setReady, kick, startMatch],
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket(): SocketContextValue {
  const context = useContext(SocketContext);
  if (!context) throw new Error('useSocket must be used inside SocketProvider');
  return context;
}
