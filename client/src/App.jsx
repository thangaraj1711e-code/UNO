import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { GameBoard } from './components/GameBoard';
import { Lobby } from './components/Lobby';
import {
  clearActiveRoom,
  getActiveRoom,
  getOrCreateSessionId,
  saveActiveRoom,
  socket,
} from './utils/socket';

export function App() {
  const [gameState, setGameState] = useState(null);
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(socket.connected);
  const sessionId = useMemo(() => getOrCreateSessionId(), []);

  const urlRoomCode = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().slice(0, 4);
  }, []);

  const showError = useCallback((msg) => {
    if (!msg) return;
    setError(msg);
    setTimeout(() => {
      setError((prev) => (prev === msg ? '' : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    const onConnect = () => {
      setConnected(true);
      const savedRoom = getActiveRoom();
      if (savedRoom) {
        socket.emit('rejoin_room', { roomCode: savedRoom, sessionId }, (res) => {
          if (res?.error) {
            clearActiveRoom();
          }
        });
      }
    };

    const onDisconnect = () => setConnected(false);

    const onGameState = (state) => {
      setGameState(state);
      if (state?.roomCode) {
        saveActiveRoom(state.roomCode);
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('game_state', onGameState);

    if (socket.connected) {
      onConnect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('game_state', onGameState);
    };
  }, [sessionId]);

  const emitAction = useCallback(
    (event, payload = {}) =>
      new Promise((resolve) => {
        socket.emit(event, payload, (res) => {
          if (res?.error) showError(res.error);
          resolve(res);
        });
      }),
    [showError]
  );

  const handleCreateRoom = async ({ name, avatar, color }) => {
    const res = await emitAction('create_room', { sessionId, name, avatar, color });
    if (res?.roomCode) saveActiveRoom(res.roomCode);
  };

  const handleJoinRoom = async ({ roomCode, name, avatar, color }) => {
    const res = await emitAction('join_room', { roomCode, sessionId, name, avatar, color });
    if (res?.roomCode) saveActiveRoom(res.roomCode);
  };

  const handleLeaveRoom = async () => {
    await emitAction('leave_room');
    clearActiveRoom();
    setGameState(null);
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden safe-area-inset">
      {!connected && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-50 px-3 py-1 rounded-full bg-amber-500 text-slate-950 font-bold text-xs shadow-lg">
          Reconnecting to server...
        </div>
      )}

      {!gameState || gameState.phase === 'lobby' ? (
        <Lobby
          gameState={gameState}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onToggleReady={() => emitAction('toggle_ready')}
          onToggleAutoDraw={() => emitAction('toggle_auto_draw')}
          onStartGame={() => emitAction('start_game')}
          onLeaveRoom={handleLeaveRoom}
          error={error}
          initialRoomCode={urlRoomCode}
        />
      ) : (
        <GameBoard
          gameState={gameState}
          onPlayCard={(cardId, chosenColor) => emitAction('play_card', { cardId, chosenColor })}
          onDrawCard={() => emitAction('draw_card')}
          onPassTurn={() => emitAction('pass_turn')}
          onCallUno={() => emitAction('call_uno')}
          onCatchUno={(targetId) => emitAction('catch_uno', { targetId })}
          onToggleAutoDraw={() => emitAction('toggle_auto_draw')}
          onPlayAgain={() => emitAction('play_again')}
          onLeaveRoom={handleLeaveRoom}
          error={error}
        />
      )}
    </div>
  );
}

export default App;
