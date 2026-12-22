import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import { createRoomManager } from './game/roomManager.js';

const CLIENT_DIST = fileURLToPath(new URL('../client/dist', import.meta.url));

export function createUnoServer({ serveClientDist = true } = {}) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
    pingInterval: 10000,
    pingTimeout: 5000,
  });

  const roomManager = createRoomManager(io);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      activeRooms: roomManager.getRoomCount(),
      uptimeSeconds: Math.floor(process.uptime()),
    });
  });

  if (serveClientDist && fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/socket.io') || req.path.startsWith('/api')) {
        return next();
      }
      res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }

  io.on('connection', (socket) => {
    roomManager.attachSocketHandlers(socket);
  });

  return { app, httpServer, io, roomManager };
}
