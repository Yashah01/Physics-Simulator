import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import type { SimulationParams } from '../../frontend/src/types/experiment.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

interface RoomJoinPayload {
  roomId: string;
  experimentId: string;
  userName?: string;
}

interface StateSyncPayload {
  roomId: string;
  experimentId: string;
  params: SimulationParams;
  isPlaying: boolean;
}

interface ParticleInjectPayload {
  roomId: string;
  x: number;
  y: number;
  z: number;
  charge: number;
}

// Stateful WebSocket gateway (Socket.io) enabling collaborative multi-user experiment rooms
// and real-time parameter/particle broadcast at low latency.
export function attachSocketGateway(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.NODE_ENV === 'production' ? env.CLIENT_ORIGIN : true,
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    logger.debug({ socketId: socket.id }, 'WebSocket lab client connected');

    socket.on('join-experiment', (payload: RoomJoinPayload) => {
      if (!payload?.roomId) return;
      void socket.join(payload.roomId);
      const roomSize = io.sockets.adapter.rooms.get(payload.roomId)?.size ?? 1;
      io.to(payload.roomId).emit('room-presence', {
        roomId: payload.roomId,
        peers: roomSize,
        latestUser: payload.userName ?? 'Lab Peer',
      });
    });

    socket.on('leave-experiment', (roomId: string) => {
      if (!roomId) return;
      void socket.leave(roomId);
      const roomSize = io.sockets.adapter.rooms.get(roomId)?.size ?? 0;
      io.to(roomId).emit('room-presence', { roomId, peers: roomSize });
    });

    socket.on('sync-state', (payload: StateSyncPayload) => {
      if (!payload?.roomId) return;
      socket.to(payload.roomId).emit('remote-state-update', {
        experimentId: payload.experimentId,
        params: payload.params,
        isPlaying: payload.isPlaying,
        senderId: socket.id,
        serverTimestamp: Date.now(),
      });
    });

    socket.on('inject-particle', (payload: ParticleInjectPayload) => {
      if (!payload?.roomId) return;
      // Broadcast server-authoritative spawn coordinates across room peers
      io.to(payload.roomId).emit('particle-spawned', {
        ...payload,
        serverTimestamp: Date.now(),
      });
    });

    socket.on('disconnect', () => {
      logger.debug({ socketId: socket.id }, 'WebSocket lab client disconnected');
    });
  });

  return io;
}
