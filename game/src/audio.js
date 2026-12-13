// audio.js — tiny WebAudio bleeps, no audio files. Sounds are synthesized
// with oscillators, so the game loads nothing over the network.

let audioCtx = null;
let muted = false;

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

function ctx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function beep(freq, dur, type, vol) {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol || 0.08, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  } catch (e) { /* audio is cosmetic; never break the game */ }
}

export const sfx = {
  select() { beep(520, 0.07, 'triangle', 0.06); },
  move() { beep(330, 0.09, 'sine', 0.07); beep(440, 0.09, 'sine', 0.05); },
  hit() { beep(180, 0.14, 'square', 0.09); },
  miss() { beep(140, 0.2, 'sawtooth', 0.05); },
  ability() { beep(660, 0.1, 'triangle', 0.08); beep(880, 0.16, 'triangle', 0.07); },
  death() { beep(90, 0.35, 'sawtooth', 0.08); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.18, 'triangle', 0.08), i * 120)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, 0.22, 'sawtooth', 0.06), i * 140)); },
};
