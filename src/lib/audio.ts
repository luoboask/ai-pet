'use client';

let audioCtx: AudioContext | null = null;
let muted = false;

export function isMuted(): boolean { return muted; }
export function setMuted(m: boolean) {
  muted = m;
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('sfx_muted', m ? '1' : '0');
  }
}
export function initMuteState() {
  if (typeof localStorage !== 'undefined') {
    muted = localStorage.getItem('sfx_muted') === '1';
  }
}

function getCtx(): AudioContext {
  if (!audioCtx) audioCtx = new AudioContext();
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.15) {
  if (muted) return;
  try {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  } catch { /* audio not available */ }
}

function playSequence(notes: [number, number][], type: OscillatorType = 'sine', volume = 0.12) {
  if (muted) return;
  try {
    const ctx = getCtx();
    let time = ctx.currentTime;
    for (const [freq, dur] of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);
      gain.gain.setValueAtTime(volume, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(time);
      osc.stop(time + dur);
      time += dur * 0.7;
    }
  } catch { /* audio not available */ }
}

export const SFX = {
  feed: () => playSequence([[523, 0.1], [659, 0.1], [784, 0.15]], 'sine', 0.1),

  play: () => playSequence([[784, 0.08], [988, 0.08], [1175, 0.12]], 'triangle', 0.1),

  happy: () => playSequence([[659, 0.12], [784, 0.12], [1047, 0.18]], 'sine', 0.08),

  sad: () => playSequence([[392, 0.2], [330, 0.25]], 'sine', 0.08),

  heal: () => playSequence([[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.2]], 'sine', 0.12),

  sick: () => playSequence([[330, 0.2], [294, 0.3]], 'triangle', 0.06),

  notify: () => {
    playTone(880, 0.08, 'sine', 0.1);
    setTimeout(() => playTone(1100, 0.12, 'sine', 0.1), 100);
  },

  evolution: () => playSequence(
    [[523, 0.15], [659, 0.15], [784, 0.15], [1047, 0.15], [1319, 0.25]],
    'sine', 0.12,
  ),

  tap: () => playTone(800, 0.05, 'sine', 0.06),

  departure: () => playSequence([[523, 0.3], [440, 0.3], [392, 0.4]], 'sine', 0.08),

  gameWin: () => playSequence([[784, 0.1], [988, 0.1], [1175, 0.1], [1568, 0.2]], 'triangle', 0.1),

  gameLose: () => playSequence([[392, 0.15], [330, 0.15], [262, 0.25]], 'triangle', 0.08),

  poop: () => playSequence([[220, 0.12], [196, 0.15], [175, 0.2]], 'sine', 0.06),

  bath: () => playSequence([[659, 0.08], [784, 0.08], [880, 0.1], [1047, 0.12]], 'sine', 0.08),
};
