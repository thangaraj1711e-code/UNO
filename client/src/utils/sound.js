import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('uno_muted') === '1';
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    localStorage.setItem('uno_muted', muted ? '1' : '0');
  }

  isMuted() {
    return this.muted;
  }

  _tone(freq, duration, type = 'sine', volume = 0.14, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCardSnap() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this._tone(420, 0.07, 'triangle', 0.16, 0);
    this._tone(640, 0.06, 'sine', 0.1, 0.02);
  }

  playDraw() {
    this._tone(260, 0.09, 'sine', 0.1, 0);
    this._tone(340, 0.08, 'triangle', 0.08, 0.04);
  }

  playActionHit() {
    this._tone(160, 0.18, 'sawtooth', 0.14, 0);
    this._tone(110, 0.22, 'triangle', 0.18, 0.06);
  }

  playWild() {
    this._tone(523.25, 0.1, 'sine', 0.12, 0);
    this._tone(659.25, 0.1, 'sine', 0.12, 0.05);
    this._tone(783.99, 0.14, 'sine', 0.12, 0.1);
  }

  playUno() {
    this._tone(587.33, 0.12, 'triangle', 0.18, 0);
    this._tone(880, 0.22, 'triangle', 0.2, 0.09);
  }

  playCatch() {
    this._tone(220, 0.14, 'square', 0.11, 0);
    this._tone(185, 0.22, 'square', 0.11, 0.12);
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone(n, 0.26, 'triangle', 0.16, idx * 0.1);
    });
  }
}

export const sound = new SoundEngine();

export function triggerHaptic(pattern = [45]) {
  if (Capacitor.isNativePlatform()) {
    const totalMs = Array.isArray(pattern) ? pattern.reduce((a, b) => a + b, 0) : Number(pattern) || 35;
    if (totalMs >= 100) {
      Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
    } else if (totalMs >= 40) {
      Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    } else {
      Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    }
    return;
  }

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore on unsupported browsers
    }
  }
}
