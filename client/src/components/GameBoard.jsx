import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  LogOut,
  RotateCw,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { Card, CardBack } from './Card';
import { ColorPickerModal } from './ColorPickerModal';
import { PlayerHand } from './PlayerHand';
import { WinScreen } from './WinScreen';
import { sound, triggerHaptic } from '../utils/sound';

const ACTIVE_COLOR_THEME = {
  red: {
    pill: 'bg-rose-500/20 text-rose-300 border-rose-400/50',
    dot: 'bg-rose-500',
    glow: 'rgba(244, 63, 94, 0.28)',
    label: 'Red',
  },
  yellow: {
    pill: 'bg-amber-400/20 text-amber-200 border-amber-300/50',
    dot: 'bg-amber-400',
    glow: 'rgba(250, 204, 21, 0.24)',
    label: 'Yellow',
  },
  green: {
    pill: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50',
    dot: 'bg-emerald-500',
    glow: 'rgba(16, 185, 129, 0.26)',
    label: 'Green',
  },
  blue: {
    pill: 'bg-sky-500/20 text-sky-300 border-sky-400/50',
    dot: 'bg-sky-500',
    glow: 'rgba(56, 189, 248, 0.28)',
    label: 'Blue',
  },
};

function AvatarTimerRing({ progress, isActive, color }) {
  const radius = 25;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(1, progress)));
  const ringColor = progress < 0.25 ? '#f43f5e' : progress < 0.5 ? '#f59e0b' : color || '#38bdf8';

  return (
    <svg className="absolute -inset-1.5 w-[calc(100%+12px)] h-[calc(100%+12px)] -rotate-90 pointer-events-none" viewBox="0 0 58 58">
      <circle
        cx="29"
        cy="29"
        r={radius}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="3.5"
      />
      {isActive && (
        <circle
          cx="29"
          cy="29"
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-200 linear"
        />
      )}
    </svg>
  );
}

export function GameBoard({
  gameState,
  onPlayCard,
  onDrawCard,
  onPassTurn,
  onCallUno,
  onCatchUno,
  onToggleAutoDraw,
  onPlayAgain,
  onLeaveRoom,
  error,
}) {
  const [selectedCardId, setSelectedCardId] = useState(null);
  const [pendingWildCard, setPendingWildCard] = useState(null);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [shaking, setShaking] = useState(false);
  const [toast, setToast] = useState(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const lastActionSeqRef = useRef(0);

  const meId = gameState.me?.id;
  const isMyTurn = gameState.currentTurnPlayerId === meId;
  const topCard = gameState.topCard;
  const activeTheme = ACTIVE_COLOR_THEME[gameState.activeColor] || ACTIVE_COLOR_THEME.red;

  const clockOffset = useMemo(() => {
    if (!gameState.serverNow) return 0;
    return gameState.serverNow - Date.now();
  }, [gameState.serverNow]);

  useEffect(() => {
    if (gameState.phase !== 'playing') return undefined;
    const interval = setInterval(() => setNowTick(Date.now()), 200);
    return () => clearInterval(interval);
  }, [gameState.phase]);

  const turnProgress = useMemo(() => {
    if (!gameState.turnStartedAt || !gameState.turnExpiresAt) return 0;
    const total = gameState.turnExpiresAt - gameState.turnStartedAt;
    const remaining = gameState.turnExpiresAt - (nowTick + clockOffset);
    return total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;
  }, [gameState.turnStartedAt, gameState.turnExpiresAt, nowTick, clockOffset]);

  const secondsLeft = useMemo(() => {
    if (!gameState.turnExpiresAt) return 0;
    return Math.max(0, Math.ceil((gameState.turnExpiresAt - (nowTick + clockOffset)) / 1000));
  }, [gameState.turnExpiresAt, nowTick, clockOffset]);

  useEffect(() => {
    if (!isMyTurn) {
      setSelectedCardId(null);
      setPendingWildCard(null);
    } else if (selectedCardId && !gameState.myHand.some((c) => c.id === selectedCardId)) {
      setSelectedCardId(null);
    }
  }, [isMyTurn, gameState.myHand, selectedCardId]);

  useEffect(() => {
    const action = gameState.lastAction;
    if (!action || action.seq <= lastActionSeqRef.current) return;
    lastActionSeqRef.current = action.seq;

    if (action.message) {
      setToast({ id: action.seq, text: action.message, type: action.type });
    }

    switch (action.type) {
      case 'skip':
      case 'draw2':
      case 'wild4':
        sound.playActionHit();
        triggerHaptic([60, 40, 90]);
        setShaking(true);
        setTimeout(() => setShaking(false), 480);
        break;
      case 'wild':
        sound.playWild();
        triggerHaptic([35]);
        break;
      case 'uno':
        sound.playUno();
        triggerHaptic([40, 30, 60]);
        break;
      case 'catch':
        sound.playCatch();
        triggerHaptic([80, 40, 80]);
        setShaking(true);
        setTimeout(() => setShaking(false), 480);
        break;
      case 'win':
        sound.playWin();
        triggerHaptic([50, 40, 50, 40, 120]);
        break;
      case 'draw_playable':
      case 'draw_pass':
      case 'timeout':
        sound.playDraw();
        break;
      case 'play':
      case 'reverse':
        sound.playCardSnap();
        triggerHaptic([25]);
        break;
      default:
        break;
    }
  }, [gameState.lastAction]);

  const opponents = useMemo(() => {
    const players = gameState.players || [];
    const myIdx = players.findIndex((p) => p.id === meId);
    if (myIdx === -1) return players;
    return [...players.slice(myIdx + 1), ...players.slice(0, myIdx)];
  }, [gameState.players, meId]);

  const playableCount = useMemo(
    () => gameState.myHand.filter((c) => c.playable).length,
    [gameState.myHand]
  );

  const selectedCard = useMemo(
    () => gameState.myHand.find((c) => c.id === selectedCardId) || null,
    [gameState.myHand, selectedCardId]
  );

  const pendingDrawnCard = useMemo(
    () => gameState.myHand.find((c) => c.id === gameState.pendingDrawnCardId) || null,
    [gameState.myHand, gameState.pendingDrawnCardId]
  );

  const canCallUno =
    (isMyTurn && gameState.myHand.length === 2 && !gameState.me?.unoSafe) ||
    (gameState.myHand.length === 1 && gameState.me?.unoVulnerable);

  const vulnerableOpponents = opponents.filter((o) => o.unoVulnerable && o.cardCount === 1);

  const toggleMute = () => {
    const next = !muted;
    sound.setMuted(next);
    setMuted(next);
  };

  const executePlay = (card) => {
    if (!card) return;
    if (card.color === 'wild') {
      setPendingWildCard(card);
      return;
    }
    setSelectedCardId(null);
    onPlayCard(card.id);
  };

  const handleCardTap = (card) => {
    if (!isMyTurn || !card.playable) return;
    triggerHaptic([15]);
    if (selectedCardId === card.id) {
      executePlay(card);
    } else {
      setSelectedCardId(card.id);
    }
  };

  const currentTurnPlayer = gameState.players.find((p) => p.id === gameState.currentTurnPlayerId);

  return (
    <div
      className={`h-[100dvh] w-full felt-table felt-texture flex flex-col justify-between overflow-hidden relative ${
        shaking ? 'animate-shake' : ''
      }`}
    >
      <div
        className="pointer-events-none absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full blur-3xl transition-colors duration-500"
        style={{ backgroundColor: activeTheme.glow }}
      />

      <header className="relative z-20 flex items-center justify-between px-3 pt-3 pb-1.5">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-xl bg-slate-900/80 border border-white/10 font-display font-bold text-xs tracking-widest text-amber-300">
            {gameState.roomCode}
          </span>
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900/75 border border-white/10 text-[11px] font-semibold text-slate-300">
            <RotateCw
              className={`w-3.5 h-3.5 text-sky-400 transition-transform duration-300 ${
                gameState.direction === -1 ? '-scale-x-100' : ''
              }`}
            />
            <span>{gameState.direction === 1 ? 'CW' : 'CCW'}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleAutoDraw}
            title="Toggle Auto-Draw"
            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition active:scale-95 ${
              gameState.me?.autoDraw
                ? 'bg-amber-400/20 border-amber-400/40 text-amber-200'
                : 'bg-slate-900/75 border-white/10 text-slate-400'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Auto
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
            className="p-2 rounded-xl bg-slate-900/75 border border-white/10 text-slate-300 active:scale-95 transition"
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
          <button
            type="button"
            onClick={onLeaveRoom}
            aria-label="Leave Room"
            className="p-2 rounded-xl bg-slate-900/75 border border-white/10 text-slate-300 active:scale-95 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <section className="relative z-20 px-3 pt-1">
        <div className="flex items-start justify-center gap-2.5 sm:gap-4 flex-wrap">
          {opponents.map((opp) => {
            const active = opp.id === gameState.currentTurnPlayerId;
            return (
              <div
                key={opp.id}
                className={`relative flex flex-col items-center px-2.5 py-2 rounded-2xl border transition-all duration-300 min-w-[74px] ${
                  active
                    ? 'bg-slate-800/90 border-white/30 shadow-lg scale-105'
                    : 'bg-slate-900/60 border-white/5 opacity-85'
                }`}
              >
                <div className="relative w-11 h-11 rounded-full flex items-center justify-center text-xl bg-slate-800 shadow-inner">
                  <AvatarTimerRing progress={turnProgress} isActive={active} color={opp.color} />
                  <span>{opp.avatar}</span>
                  <span
                    className={`absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-full text-[10px] font-display font-bold border border-slate-900 shadow ${
                      opp.cardCount === 1
                        ? 'bg-rose-500 text-white animate-pulse'
                        : 'bg-slate-950 text-slate-200'
                    }`}
                  >
                    {opp.cardCount}
                  </span>
                </div>

                <span className="mt-1.5 text-[11px] font-bold truncate max-w-[68px]">
                  {opp.name}
                </span>

                {!opp.connected && (
                  <span className="text-[9px] text-amber-400 font-semibold">Offline</span>
                )}

                {opp.unoSafe && opp.cardCount === 1 && (
                  <span className="mt-0.5 px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 font-display font-bold text-[9px]">
                    UNO!
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <main className="relative z-20 flex-1 flex flex-col items-center justify-center px-4 gap-3">
        {toast && (
          <div
            key={toast.id}
            className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-30 animate-float-toast"
          >
            <div className="px-4 py-1.5 rounded-full bg-slate-950/90 border border-white/15 text-xs font-bold text-white shadow-xl whitespace-nowrap">
              {toast.text}
            </div>
          </div>
        )}

        <div
          className={`flex items-center gap-2 px-3.5 py-1 rounded-full border text-xs font-bold backdrop-blur-md transition-colors duration-300 ${activeTheme.pill}`}
        >
          <span className={`w-2.5 h-2.5 rounded-full ${activeTheme.dot} shadow`} />
          <span>Active: {activeTheme.label}</span>
          {currentTurnPlayer && (
            <span className="text-white/60">
              • {isMyTurn ? `${secondsLeft}s` : `${currentTurnPlayer.name} (${secondsLeft}s)`}
            </span>
          )}
        </div>

        <div className="flex items-center justify-center gap-6 sm:gap-10">
          <div className="relative flex flex-col items-center gap-1.5">
            <div className="relative">
              <div className="absolute top-1.5 left-1.5 w-full h-full rounded-2xl bg-slate-800 border border-white/15 pointer-events-none" />
              <CardBack
                size="md"
                onClick={isMyTurn && !gameState.pendingDrawnCardId ? onDrawCard : undefined}
                className={
                  isMyTurn && !gameState.pendingDrawnCardId && playableCount === 0
                    ? 'ring-4 ring-amber-400 animate-pulse'
                    : ''
                }
              />
            </div>
            <span className="text-[11px] font-bold text-slate-400">
              {isMyTurn && !gameState.pendingDrawnCardId
                ? playableCount === 0
                  ? 'Tap to Draw'
                  : `Draw (${gameState.drawPileCount})`
                : `Deck (${gameState.drawPileCount})`}
            </span>
          </div>

          <div className="relative flex flex-col items-center gap-1.5">
            <div key={topCard?.id || 'discard'} className="animate-card-slam">
              <Card card={topCard} size="md" />
            </div>
            <span className="text-[11px] font-bold text-slate-400">Discard</span>
          </div>
        </div>

        {vulnerableOpponents.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {vulnerableOpponents.map((opp) => (
              <button
                key={opp.id}
                type="button"
                onClick={() => onCatchUno(opp.id)}
                className="px-4 py-2 rounded-full bg-gradient-to-r from-rose-500 to-orange-500 text-white font-display font-bold text-sm shadow-lg shadow-rose-500/40 flex items-center gap-1.5 animate-bounce active:scale-95"
              >
                <AlertTriangle className="w-4 h-4" />
                CATCH {opp.name}! (+2)
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="px-3.5 py-1.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-semibold">
            {error}
          </div>
        )}
      </main>

      <footer className="relative z-20 flex flex-col items-center pb-2">
        <div className="w-full max-w-md px-4 flex items-center justify-between gap-2 min-h-[44px]">
          <div
            className={`relative flex items-center gap-2 px-3 py-1.5 rounded-2xl border transition ${
              isMyTurn
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 shadow-lg shadow-emerald-500/15'
                : 'bg-slate-900/75 border-white/10 text-slate-400'
            }`}
          >
            <span className="text-base">{gameState.me?.avatar}</span>
            <span className="font-display font-bold text-xs sm:text-sm">
              {isMyTurn ? `YOUR TURN • ${secondsLeft}s` : `Waiting: ${currentTurnPlayer?.name || '...'}`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {selectedCard && (
              <button
                type="button"
                onClick={() => executePlay(selectedCard)}
                className="px-4 py-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-display font-bold text-sm shadow-lg shadow-emerald-500/30 flex items-center gap-1.5 active:scale-95 transition"
              >
                <Check className="w-4 h-4" />
                Play
              </button>
            )}

            {isMyTurn && pendingDrawnCard && !selectedCard && (
              <>
                <button
                  type="button"
                  onClick={() => executePlay(pendingDrawnCard)}
                  className="px-3.5 py-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-display font-bold text-xs sm:text-sm shadow-lg flex items-center gap-1 active:scale-95 transition"
                >
                  <Check className="w-4 h-4" />
                  Play Drawn
                </button>
                <button
                  type="button"
                  onClick={onPassTurn}
                  className="px-3.5 py-2 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-200 font-display font-bold text-xs sm:text-sm flex items-center gap-1 active:scale-95 transition"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  Pass
                </button>
              </>
            )}

            {canCallUno && (
              <button
                type="button"
                onClick={onCallUno}
                className="px-4 py-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-slate-950 font-display font-bold text-sm shadow-lg shadow-amber-500/40 animate-pulse active:scale-95 transition"
              >
                UNO!
              </button>
            )}
          </div>
        </div>

        <PlayerHand
          hand={gameState.myHand}
          isMyTurn={isMyTurn}
          selectedCardId={selectedCardId}
          pendingDrawnCardId={gameState.pendingDrawnCardId}
          onCardTap={handleCardTap}
        />
      </footer>

      <ColorPickerModal
        isOpen={Boolean(pendingWildCard)}
        card={pendingWildCard}
        onSelectColor={(chosenColor) => {
          const card = pendingWildCard;
          setPendingWildCard(null);
          setSelectedCardId(null);
          if (card) onPlayCard(card.id, chosenColor);
        }}
        onCancel={() => setPendingWildCard(null)}
      />

      <WinScreen
        gameState={gameState}
        onPlayAgain={onPlayAgain}
        onLeaveRoom={onLeaveRoom}
      />
    </div>
  );
}
