import React from 'react';
import { LogOut, RotateCcw, Trophy } from 'lucide-react';

export function WinScreen({ gameState, onPlayAgain, onLeaveRoom }) {
  if (!gameState || gameState.phase !== 'finished') return null;

  const isHost = gameState.hostId === gameState.me?.id;
  const winner = gameState.players.find((p) => p.id === gameState.winnerId);
  const iWon = winner?.id === gameState.me?.id;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-gradient-to-b from-slate-900 to-slate-950 border border-amber-400/30 p-6 shadow-2xl flex flex-col items-center gap-5">
        <div className="relative flex flex-col items-center text-center">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 flex items-center justify-center text-4xl shadow-2xl shadow-amber-500/30 border-4 border-white/80 mb-3">
            {winner?.avatar || '🏆'}
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 text-amber-300 text-xs font-bold uppercase tracking-wider mb-1">
            <Trophy className="w-3.5 h-3.5" />
            {iWon ? 'Victory!' : 'Round Complete'}
          </div>
          <h2 className="font-display font-bold text-3xl text-white">
            {iWon ? 'You Won!' : `${winner?.name || 'Player'} Wins!`}
          </h2>
          {gameState.lastAction?.roundPoints > 0 && (
            <p className="text-sm text-emerald-300 font-semibold mt-1">
              +{gameState.lastAction.roundPoints} points scored from remaining hands
            </p>
          )}
        </div>

        <div className="w-full rounded-2xl bg-slate-800/60 border border-white/10 p-3 flex flex-col gap-2 max-h-56 overflow-y-auto">
          {(gameState.standings || []).map((row, idx) => (
            <div
              key={row.id}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl ${
                row.isWinner ? 'bg-amber-400/15 border border-amber-400/30' : 'bg-slate-900/60'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-display font-bold text-sm text-slate-400 w-5">
                  #{idx + 1}
                </span>
                <span className="text-xl">{row.avatar}</span>
                <div className="min-w-0">
                  <div className="font-bold text-sm truncate">{row.name}</div>
                  <div className="text-[11px] text-slate-400">
                    {row.isWinner ? 'Empty hand!' : `${row.cardsLeft} cards left (${row.handPoints} pts)`}
                  </div>
                </div>
              </div>
              <span className="font-display font-bold text-sm text-amber-300 shrink-0">
                {row.totalScore} pts
              </span>
            </div>
          ))}
        </div>

        <div className="w-full flex flex-col gap-2.5">
          {isHost ? (
            <button
              type="button"
              onClick={onPlayAgain}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-display font-bold text-lg flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/25 active:scale-[0.98] transition"
            >
              <RotateCcw className="w-5 h-5" />
              Play Again (Back to Lobby)
            </button>
          ) : (
            <div className="text-center py-3 rounded-2xl bg-slate-800/70 text-slate-300 text-sm font-semibold">
              Waiting for host to start next round...
            </div>
          )}

          <button
            type="button"
            onClick={onLeaveRoom}
            className="w-full py-3 rounded-2xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 font-semibold text-sm flex items-center justify-center gap-1.5 transition"
          >
            <LogOut className="w-4 h-4" />
            Leave Room
          </button>
        </div>
      </div>
    </div>
  );
}
