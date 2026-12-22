import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import {
  Check,
  Copy,
  Crown,
  Download,
  LogOut,
  Play,
  Server,
  Share2,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import {
  ANDROID_EMU_SERVER_URL,
  IOS_SIM_SERVER_URL,
  LAN_SERVER_URL,
  getServerUrl,
  isNativeMobile,
  setServerUrl,
} from '../utils/socket';

const AVATARS = ['🦊', '🐼', '🦁', '🐸', '🐙', '🦄', '👾', '🤖', '🐲', '🔥'];
const COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#a855f7', '#ec4899'];

export function Lobby({
  gameState,
  onCreateRoom,
  onJoinRoom,
  onToggleReady,
  onToggleAutoDraw,
  onStartGame,
  onLeaveRoom,
  error,
  initialRoomCode = '',
}) {
  const [mode, setMode] = useState(initialRoomCode ? 'join' : 'create');
  const [name, setName] = useState(() => localStorage.getItem('uno_name') || '');
  const [avatar, setAvatar] = useState(() => localStorage.getItem('uno_avatar') || AVATARS[0]);
  const [color, setColor] = useState(() => localStorage.getItem('uno_color') || COLORS[0]);
  const [roomCodeInput, setRoomCodeInput] = useState(initialRoomCode);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(() =>
    window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
  );
  const [showIosTip, setShowIosTip] = useState(false);
  const [showServerBox, setShowServerBox] = useState(() => isNativeMobile());
  const [serverInput, setServerInput] = useState(() => getServerUrl());
  const [serverSaved, setServerSaved] = useState(false);

  const isIosSafari =
    /iphone|ipad|ipod/i.test(navigator.userAgent) && !isStandalone && !isNativeMobile();

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  useEffect(() => {
    if (initialRoomCode) {
      setMode('join');
      setRoomCodeInput(initialRoomCode.toUpperCase());
    }
  }, [initialRoomCode]);

  const handleInstallClick = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === 'accepted') setInstallPrompt(null);
    } else if (isIosSafari) {
      setShowIosTip((v) => !v);
    }
  };

  const persistProfile = () => {
    localStorage.setItem('uno_name', name.trim());
    localStorage.setItem('uno_avatar', avatar);
    localStorage.setItem('uno_color', color);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    persistProfile();
    setBusy(true);
    try {
      if (mode === 'create') {
        await onCreateRoom({ name: name.trim(), avatar, color });
      } else {
        await onJoinRoom({ roomCode: roomCodeInput.trim().toUpperCase(), name: name.trim(), avatar, color });
      }
    } finally {
      setBusy(false);
    }
  };

  if (gameState && gameState.phase === 'lobby') {
    const isHost = gameState.hostId === gameState.me?.id;
    const allGuestsReady = gameState.players
      .filter((p) => p.id !== gameState.hostId)
      .every((p) => p.ready);
    const canStart = isHost && gameState.players.length >= 2 && allGuestsReady;

    const shareBase = isNativeMobile() ? getServerUrl() : window.location.origin;
    const shareUrl = `${shareBase}/?room=${gameState.roomCode}`;

    const handleCopyCode = async () => {
      try {
        await navigator.clipboard.writeText(gameState.roomCode);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch {
        // Fallback ignored
      }
    };

    const handleShare = async () => {
      if (Capacitor.isNativePlatform()) {
        try {
          await Share.share({
            title: 'Join my UNO Party!',
            text: `Join my UNO room with code: ${gameState.roomCode}`,
            url: shareUrl,
            dialogTitle: 'Invite friends to UNO Party',
          });
          return;
        } catch {
          // User cancelled
        }
      }
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'Join my UNO Party!',
            text: `Join my UNO room with code: ${gameState.roomCode}`,
            url: shareUrl,
          });
          return;
        } catch {
          // User cancelled
        }
      }
      await navigator.clipboard.writeText(shareUrl).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    };

    return (
      <div className="h-[100dvh] w-full felt-table felt-texture flex flex-col justify-between px-4 py-5 overflow-y-auto">
        <div className="max-w-md w-full mx-auto flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-amber-500 flex items-center justify-center font-display font-bold text-white shadow-lg shadow-rose-500/25">
                U
              </div>
              <div>
                <h1 className="font-display font-bold text-lg leading-tight">Room Lobby</h1>
                <p className="text-xs text-slate-400">Up to 6 players</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-white/10 active:scale-95 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              Leave
            </button>
          </div>

          <div className="rounded-3xl bg-slate-900/85 border border-white/10 p-4 shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] uppercase tracking-widest text-slate-400 font-bold">
                  Room Code
                </span>
                <div className="font-display font-bold text-4xl tracking-[0.22em] text-amber-300 drop-shadow">
                  {gameState.roomCode}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="p-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 active:scale-95 transition"
                  title="Copy Room Code"
                >
                  {copied ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />}
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-bold text-sm shadow-lg shadow-sky-500/25 active:scale-95 transition"
                >
                  <Share2 className="w-4 h-4" />
                  Invite
                </button>
              </div>
            </div>
            {copied && (
              <p className="mt-2 text-xs text-emerald-400 font-medium">
                Copied to clipboard — send it to your friends!
              </p>
            )}
          </div>

          <div className="rounded-3xl bg-slate-900/80 border border-white/10 p-4 shadow-xl backdrop-blur-md">
            <div className="flex items-center justify-between mb-3">
              <span className="flex items-center gap-2 text-sm font-bold text-slate-200">
                <Users className="w-4 h-4 text-sky-400" />
                Players ({gameState.players.length}/6)
              </span>
              <span className="text-xs text-slate-400">
                {gameState.players.length < 2 ? 'Need 1 more player' : 'Ready to deal'}
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              {gameState.players.map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between p-3 rounded-2xl border transition ${
                    p.id === gameState.me?.id
                      ? 'bg-slate-800/90 border-sky-400/40'
                      : 'bg-slate-800/45 border-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center text-2xl shadow-md shrink-0"
                      style={{ backgroundColor: `${p.color}28`, border: `2px solid ${p.color}` }}
                    >
                      {p.avatar}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm truncate">{p.name}</span>
                        {p.id === gameState.me?.id && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 font-bold">
                            YOU
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        {p.isHost ? (
                          <>
                            <Crown className="w-3 h-3 text-amber-400" /> Host
                          </>
                        ) : p.connected ? (
                          'Connected'
                        ) : (
                          'Reconnecting...'
                        )}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
                      p.ready
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                        : 'bg-slate-700/70 text-slate-400 border border-white/5'
                    }`}
                  >
                    {p.ready ? 'Ready' : 'Waiting'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleAutoDraw}
            className="flex items-center justify-between px-4 py-3 rounded-2xl bg-slate-900/75 border border-white/10 text-left active:scale-[0.99] transition"
          >
            <div className="flex items-center gap-3">
              <Zap className={`w-5 h-5 ${gameState.me?.autoDraw ? 'text-amber-400' : 'text-slate-500'}`} />
              <div>
                <div className="text-sm font-bold">Auto-Draw When Stuck</div>
                <div className="text-xs text-slate-400">
                  Automatically draw 1 card if you have no playable card
                </div>
              </div>
            </div>
            <div
              className={`w-11 h-6 rounded-full p-0.5 transition ${
                gameState.me?.autoDraw ? 'bg-emerald-500' : 'bg-slate-700'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  gameState.me?.autoDraw ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </div>
          </button>

          {error && (
            <div className="px-4 py-2.5 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-semibold text-center">
              {error}
            </div>
          )}
        </div>

        <div className="max-w-md w-full mx-auto pt-4 pb-2">
          {isHost ? (
            <button
              type="button"
              disabled={!canStart}
              onClick={onStartGame}
              className={`w-full py-4 rounded-2xl font-display font-bold text-lg flex items-center justify-center gap-2 shadow-xl transition active:scale-[0.98] ${
                canStart
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-emerald-500/30'
                  : 'bg-slate-800 text-slate-500 border border-white/5 cursor-not-allowed'
              }`}
            >
              <Play className="w-5 h-5 fill-current" />
              {gameState.players.length < 2
                ? 'Waiting for Players...'
                : !allGuestsReady
                  ? 'Waiting for Ready...'
                  : 'Deal Cards & Start'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleReady}
              className={`w-full py-4 rounded-2xl font-display font-bold text-lg flex items-center justify-center gap-2 shadow-xl transition active:scale-[0.98] ${
                gameState.me?.ready
                  ? 'bg-slate-800 text-emerald-300 border border-emerald-400/40'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-emerald-500/30'
              }`}
            >
              <Check className="w-5 h-5" />
              {gameState.me?.ready ? 'Ready! (Tap to Cancel)' : 'Tap When Ready'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] w-full felt-table felt-texture flex flex-col justify-center px-4 py-6 overflow-y-auto">
      <div className="max-w-md w-full mx-auto flex flex-col gap-5">
        <div className="text-center flex flex-col items-center">
          <div className="relative mb-2">
            <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-rose-500 via-red-600 to-amber-500 rotate-6 flex items-center justify-center shadow-2xl shadow-rose-500/35 border-2 border-white/80">
              <span className="font-display font-bold text-2xl text-amber-200 -rotate-6 drop-shadow">
                UNO
              </span>
            </div>
            <Sparkles className="w-5 h-5 text-amber-300 absolute -top-1.5 -right-2 animate-pulse" />
          </div>
          <h1 className="font-display font-bold text-3xl tracking-tight text-white">
            UNO Party
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Fast mobile multiplayer with friends via room code
          </p>

          {(installPrompt || isIosSafari) && !isStandalone && (
            <div className="mt-3 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={handleInstallClick}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-bold shadow-lg active:scale-95 transition"
              >
                <Download className="w-4 h-4" />
                Install UNO Party on Phone
              </button>
              {showIosTip && (
                <div className="px-3.5 py-2 rounded-xl bg-slate-900/95 border border-white/15 text-xs text-slate-300 max-w-xs text-center">
                  In Safari, tap the <span className="font-bold text-white">Share</span> button at the bottom and choose{' '}
                  <span className="font-bold text-emerald-300">Add to Home Screen</span>.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-900/90 border border-white/10">
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`py-2.5 rounded-xl text-sm font-bold transition ${
              mode === 'create'
                ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Create Room
          </button>
          <button
            type="button"
            onClick={() => setMode('join')}
            className={`py-2.5 rounded-xl text-sm font-bold transition ${
              mode === 'join'
                ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Join Room
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-slate-900/85 border border-white/10 p-5 shadow-2xl backdrop-blur-md flex flex-col gap-4"
        >
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Your Nickname
            </label>
            <input
              type="text"
              maxLength={16}
              required
              placeholder="e.g. Alex"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-slate-800/90 border border-white/10 text-white placeholder-slate-500 font-semibold focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>

          {mode === 'join' && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                4-Letter Room Code
              </label>
              <input
                type="text"
                maxLength={4}
                required
                placeholder="ABCD"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                className="w-full px-4 py-3 rounded-2xl bg-slate-800/90 border border-white/10 text-amber-300 font-display font-bold text-2xl tracking-[0.35em] text-center uppercase placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Choose Avatar
            </label>
            <div className="grid grid-cols-5 gap-2">
              {AVATARS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setAvatar(item)}
                  className={`h-11 rounded-xl text-2xl flex items-center justify-center transition active:scale-90 ${
                    avatar === item
                      ? 'bg-white/15 ring-2 ring-amber-400 scale-105'
                      : 'bg-slate-800/60 hover:bg-slate-800'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Player Glow Color
            </label>
            <div className="flex items-center justify-between gap-2">
              {COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Color ${hex}`}
                  className={`w-10 h-10 rounded-full transition active:scale-90 ${
                    color === hex ? 'ring-4 ring-white scale-110 shadow-lg' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-semibold text-center">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !name.trim() || (mode === 'join' && roomCodeInput.trim().length < 4)}
            className="mt-1 w-full py-4 rounded-2xl font-display font-bold text-lg text-white shadow-xl bg-gradient-to-r from-rose-500 via-red-500 to-amber-500 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition"
          >
            {busy ? 'Connecting...' : mode === 'create' ? 'Create Game Room' : 'Join Game Room'}
          </button>
        </form>

        {/* Server URL Config (Connects mobile APK / IPA to localhost, Wi-Fi IP, emulator, or public tunnel) */}
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setShowServerBox((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-slate-200 transition"
          >
            <Server className="w-3.5 h-3.5" />
            <span>Server: {getServerUrl()}</span>
          </button>

          {showServerBox && (
            <div className="w-full rounded-2xl bg-slate-900/85 border border-white/10 p-3 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={serverInput}
                  onChange={(e) => setServerInput(e.target.value)}
                  placeholder={LAN_SERVER_URL}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    const applied = setServerUrl(serverInput);
                    setServerInput(applied);
                    setServerSaved(true);
                    setTimeout(() => setServerSaved(false), 1600);
                  }}
                  className="px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold shrink-0 active:scale-95 transition"
                >
                  {serverSaved ? 'Saved!' : 'Connect'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Wi-Fi LAN', url: LAN_SERVER_URL },
                  { label: 'Android Emulator', url: ANDROID_EMU_SERVER_URL },
                  { label: 'iOS Simulator', url: IOS_SIM_SERVER_URL },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      const applied = setServerUrl(preset.url);
                      setServerInput(applied);
                      setServerSaved(true);
                      setTimeout(() => setServerSaved(false), 1600);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-[11px] font-semibold text-slate-300 active:scale-95 transition"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
