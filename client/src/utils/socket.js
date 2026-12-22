import { Capacitor } from '@capacitor/core';
import { io } from 'socket.io-client';

const SESSION_KEY = 'uno_session_id';
const ROOM_KEY = 'uno_active_room';
const SERVER_URL_KEY = 'uno_server_url';
export const LAN_SERVER_URL = 'http://192.168.227.50:3001';
export const ANDROID_EMU_SERVER_URL = 'http://10.0.2.2:3001';
export const IOS_SIM_SERVER_URL = 'http://localhost:3001';

export function isNativeMobile() {
  return Capacitor.isNativePlatform();
}

export function getPlatformName() {
  return Capacitor.getPlatform(); // 'android' | 'ios' | 'web'
}

export function getServerUrl() {
  const saved = localStorage.getItem(SERVER_URL_KEY);
  if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');

  const envUrl = import.meta.env.VITE_SERVER_URL;
  if (envUrl && envUrl.trim()) return envUrl.trim().replace(/\/+$/, '');

  if (isNativeMobile()) {
    return LAN_SERVER_URL;
  }

  return window.location.origin;
}

export function setServerUrl(url) {
  const cleaned = String(url || '').trim().replace(/\/+$/, '');
  if (!cleaned) {
    localStorage.removeItem(SERVER_URL_KEY);
  } else {
    localStorage.setItem(SERVER_URL_KEY, cleaned);
  }
  const target = getServerUrl();
  if (socket.io.uri !== target) {
    socket.disconnect();
    socket.io.uri = target;
    socket.connect();
  }
  return target;
}

export function getOrCreateSessionId() {
  let id = sessionStorage.getItem(SESSION_KEY);
  if (!id) {
    id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export function saveActiveRoom(roomCode) {
  if (roomCode) {
    sessionStorage.setItem(ROOM_KEY, roomCode.toUpperCase());
  }
}

export function getActiveRoom() {
  return sessionStorage.getItem(ROOM_KEY);
}

export function clearActiveRoom() {
  sessionStorage.removeItem(ROOM_KEY);
}

export const socket = io(getServerUrl(), {
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 600,
  reconnectionDelayMax: 3000,
});
