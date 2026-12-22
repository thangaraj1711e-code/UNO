import crypto from 'node:crypto';
import { AUTO_DRAW_DELAY_MS, ROOM_TTL_MS } from './constants.js';
import { isCardPlayable } from './deck.js';
import {
  addPlayerToRoom,
  callUno,
  catchUno,
  createRoom,
  drawForTurn,
  handleTurnTimeout,
  makePlayer,
  passTurn,
  playCard,
  recordAction,
  resetToLobby,
  sanitizeStateForPlayer,
  startGame,
} from './engine.js';

const ROOM_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function createRoomManager(io) {
  const rooms = new Map();
  const socketToSession = new Map();
  const turnTimers = new Map();
  const autoDrawTimers = new Map();

  function generateRoomCode() {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      let code = '';
      for (let i = 0; i < 4; i += 1) {
        code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
      }
      if (!rooms.has(code)) return code;
    }
    return crypto.randomBytes(2).toString('hex').toUpperCase();
  }

  function clearTimers(roomCode) {
    if (turnTimers.has(roomCode)) {
      clearTimeout(turnTimers.get(roomCode));
      turnTimers.delete(roomCode);
    }
    if (autoDrawTimers.has(roomCode)) {
      clearTimeout(autoDrawTimers.get(roomCode));
      autoDrawTimers.delete(roomCode);
    }
  }

  function broadcastRoom(room) {
    for (const player of room.players) {
      if (player.socketId) {
        io.to(player.socketId).emit('game_state', sanitizeStateForPlayer(room, player.id));
      }
    }
    scheduleTimers(room);
  }

  function scheduleTimers(room) {
    clearTimers(room.roomCode);
    if (room.phase !== 'playing' || !room.turnExpiresAt) return;

    const msLeft = Math.max(250, room.turnExpiresAt - Date.now());
    const timer = setTimeout(() => {
      if (!rooms.has(room.roomCode)) return;
      const res = handleTurnTimeout(room);
      if (res.ok) {
        broadcastRoom(room);
      }
    }, msLeft);
    turnTimers.set(room.roomCode, timer);

    const currentPlayer = room.players[room.currentTurnIndex];
    const topCard = room.discardPile[room.discardPile.length - 1];
    if (currentPlayer && currentPlayer.autoDraw && !room.pendingDrawnCardId) {
      const hasPlayable = currentPlayer.hand.some((c) =>
        isCardPlayable(c, topCard, room.activeColor)
      );
      if (!hasPlayable) {
        const autoTimer = setTimeout(() => {
          if (!rooms.has(room.roomCode)) return;
          if (room.phase !== 'playing') return;
          const active = room.players[room.currentTurnIndex];
          if (!active || active.id !== currentPlayer.id || room.pendingDrawnCardId) return;
          const res = drawForTurn(room, currentPlayer.id, { isAuto: true });
          if (res.ok) {
            broadcastRoom(room);
          }
        }, AUTO_DRAW_DELAY_MS);
        autoDrawTimers.set(room.roomCode, autoTimer);
      }
    }
  }

  function findMembership(socketId) {
    const ref = socketToSession.get(socketId);
    if (!ref) return null;
    const room = rooms.get(ref.roomCode);
    if (!room) return null;
    const player = room.players.find((p) => p.id === ref.playerId);
    if (!player) return null;
    return { room, player };
  }

  function removePlayerFromRoom(room, playerId) {
    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return;
    const [removed] = room.players.splice(idx, 1);

    if (room.players.length === 0) {
      clearTimers(room.roomCode);
      rooms.delete(room.roomCode);
      return;
    }

    if (room.hostId === removed.id) {
      room.hostId = room.players[0].id;
      room.players[0].ready = true;
    }

    if (room.phase === 'playing') {
      if (room.players.length < 2) {
        room.phase = 'finished';
        room.winnerId = room.players[0].id;
        room.standings = [
          {
            id: room.players[0].id,
            name: room.players[0].name,
            avatar: room.players[0].avatar,
            color: room.players[0].color,
            cardsLeft: room.players[0].hand.length,
            handPoints: 0,
            totalScore: room.players[0].totalScore,
            isWinner: true,
          },
        ];
        recordAction(room, {
          type: 'win',
          playerId: room.players[0].id,
          playerName: room.players[0].name,
          message: `${removed.name} left — ${room.players[0].name} wins!`,
        });
      } else {
        if (room.currentTurnIndex >= room.players.length) {
          room.currentTurnIndex = 0;
        }
        recordAction(room, {
          type: 'leave',
          playerName: removed.name,
          message: `${removed.name} left the table.`,
        });
      }
    }

    broadcastRoom(room);
  }

  const cleanupInterval = setInterval(() => {
    const cutoff = Date.now() - ROOM_TTL_MS;
    for (const [code, room] of rooms.entries()) {
      const anyConnected = room.players.some((p) => p.connected);
      if (!anyConnected && room.updatedAt < cutoff) {
        clearTimers(code);
        rooms.delete(code);
      }
    }
  }, 1000 * 60 * 10);
  cleanupInterval.unref();

  function attachSocketHandlers(socket) {
    socket.on('create_room', (payload = {}, ack = () => {}) => {
      const { sessionId, name, avatar, color } = payload;
      if (!sessionId || !name || !name.trim()) {
        return ack({ error: 'Please enter a display name.' });
      }

      const roomCode = generateRoomCode();
      const playerId = crypto.randomUUID();
      const hostPlayer = makePlayer({
        id: playerId,
        sessionId,
        socketId: socket.id,
        name,
        avatar,
        color,
        isHost: true,
      });

      const room = createRoom({ roomCode, hostPlayer });
      rooms.set(roomCode, room);
      socketToSession.set(socket.id, { roomCode, playerId });
      socket.join(roomCode);

      ack({ ok: true, roomCode, playerId });
      broadcastRoom(room);
    });

    socket.on('join_room', (payload = {}, ack = () => {}) => {
      const { roomCode: rawCode, sessionId, name, avatar, color } = payload;
      const roomCode = String(rawCode || '').trim().toUpperCase();
      const room = rooms.get(roomCode);
      if (!room) {
        return ack({ error: `Room "${roomCode}" not found.` });
      }

      const existing = room.players.find((p) => p.sessionId === sessionId);
      if (existing) {
        existing.socketId = socket.id;
        existing.connected = true;
        if (room.phase === 'lobby') {
          if (name?.trim()) existing.name = name.trim().slice(0, 16);
          if (avatar) existing.avatar = avatar;
          if (color) existing.color = color;
        }
        socketToSession.set(socket.id, { roomCode, playerId: existing.id });
        socket.join(roomCode);
        ack({ ok: true, roomCode, playerId: existing.id, rejoined: true });
        broadcastRoom(room);
        return;
      }

      if (!name || !name.trim()) {
        return ack({ error: 'Please enter a display name.' });
      }

      const playerId = crypto.randomUUID();
      const player = makePlayer({
        id: playerId,
        sessionId,
        socketId: socket.id,
        name,
        avatar,
        color,
        isHost: false,
      });

      const res = addPlayerToRoom(room, player);
      if (res.error) return ack({ error: res.error });

      socketToSession.set(socket.id, { roomCode, playerId });
      socket.join(roomCode);
      ack({ ok: true, roomCode, playerId });
      broadcastRoom(room);
    });

    socket.on('rejoin_room', (payload = {}, ack = () => {}) => {
      const roomCode = String(payload?.roomCode || '').trim().toUpperCase();
      const sessionId = payload?.sessionId;
      const room = rooms.get(roomCode);
      if (!room || !sessionId) {
        return ack({ error: 'Session expired or room closed.' });
      }

      const player = room.players.find((p) => p.sessionId === sessionId);
      if (!player) {
        return ack({ error: 'Player session not found in this room.' });
      }

      player.socketId = socket.id;
      player.connected = true;
      socketToSession.set(socket.id, { roomCode, playerId: player.id });
      socket.join(roomCode);

      ack({ ok: true, roomCode, playerId: player.id });
      broadcastRoom(room);
    });

    socket.on('toggle_ready', (_, ack = () => {}) => {
      const ctx = findMembership(socket.id);
      if (!ctx) return ack({ error: 'Not in a room.' });
      const { room, player } = ctx;
      if (room.phase !== 'lobby') return ack({ error: 'Game already started.' });
      if (room.hostId === player.id) return ack({ ok: true });

      player.ready = !player.ready;
      room.updatedAt = Date.now();
      ack({ ok: true, ready: player.ready });
      broadcastRoom(room);
    });

    socket.on('toggle_auto_draw', (_, ack = () => {}) => {
      const ctx = findMembership(socket.id);
      if (!ctx) return ack({ error: 'Not in a room.' });
      const { room, player } = ctx;

      player.autoDraw = !player.autoDraw;
      room.updatedAt = Date.now();
      ack({ ok: true, autoDraw: player.autoDraw });
      broadcastRoom(room);
    });

    socket.on('start_game', (_, ack = () => {}) => {
      const ctx = findMembership(socket.id);
      if (!ctx) return ack({ error: 'Not in a room.' });
      const res = startGame(ctx.room, ctx.player.id);
      if (res.error) return ack({ error: res.error });
      ack({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('play_card', (payload = {}, ack = () => {}) => {
      const ctx = findMembership(socket.id);
      if (!ctx) return ack({ error: 'Not in a room.' });
      const res = playCard(ctx.room, ctx.player.id, payload.cardId, payload.chosenColor);
      if (res.error) return ack({ error: res.error });
      ack({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('draw_card', (_, ack = () => {}) => {
      const ctx = findMembership(socket.id);
      if (!ctx) return ack({ error: 'Not in a room.' });
      const res = drawForTurn(ctx.room, ctx.player.id);
      if (res.error) return ack({ error: res.error });
      ack({ ok: true, drawnPlayable: res.drawnPlayable });
      broadcastRoom(ctx.room);
    });

    socket.on('pass_turn', (_, ack = () => {}) => {
      const ctx = findMembership(socket.id);
      if (!ctx) return ack({ error: 'Not in a room.' });
      const res = passTurn(ctx.room, ctx.player.id);
      if (res.error) return ack({ error: res.error });
      ack({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('call_uno', (_, ack = () => {}) => {
      const ctx = findMembership(socket.id);
      if (!ctx) return ack({ error: 'Not in a room.' });
      const res = callUno(ctx.room, ctx.player.id);
      if (res.error) return ack({ error: res.error });
      ack({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('catch_uno', (payload = {}, ack = () => {}) => {
      const ctx = findMembership(socket.id);
      if (!ctx) return ack({ error: 'Not in a room.' });
      const res = catchUno(ctx.room, ctx.player.id, payload.targetId);
      if (res.error) return ack({ error: res.error });
      ack({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('play_again', (_, ack = () => {}) => {
      const ctx = findMembership(socket.id);
      if (!ctx) return ack({ error: 'Not in a room.' });
      const res = resetToLobby(ctx.room, ctx.player.id);
      if (res.error) return ack({ error: res.error });
      ack({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('leave_room', (_, ack = () => {}) => {
      const ctx = findMembership(socket.id);
      if (!ctx) return ack({ ok: true });
      socketToSession.delete(socket.id);
      socket.leave(ctx.room.roomCode);
      removePlayerFromRoom(ctx.room, ctx.player.id);
      ack({ ok: true });
    });

    socket.on('disconnect', () => {
      const ctx = findMembership(socket.id);
      socketToSession.delete(socket.id);
      if (!ctx) return;

      if (ctx.player.socketId === socket.id) {
        ctx.player.connected = false;
        ctx.player.socketId = null;
        ctx.room.updatedAt = Date.now();
        broadcastRoom(ctx.room);
      }
    });
  }

  return {
    attachSocketHandlers,
    getRoomCount: () => rooms.size,
  };
}
