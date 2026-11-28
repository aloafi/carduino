// ومضة — نظام صوت واحد للموقع كله (مؤثرات + طنّان مستمر)
import { store } from './store';

export type Buzz = { freq: number; level: number } | null;
export type SfxName = 'pop' | 'click' | 'ding' | 'win' | 'err' | 'sizzle' | 'pump' | 'snip' | 'flip' | 'zap' | 'burn';

let ctx: AudioContext | null = null;
let gain: GainNode | null = null;
let osc: OscillatorNode | null = null;
let on = store.get('sound', true);
let lastBuzz = '';

function ensure(): AudioContext | null {
  if (!on) return null;
  if (!ctx) {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
      gain = ctx.createGain(); gain.gain.value = 0; gain.connect(ctx.destination);
      osc = ctx.createOscillator(); osc.type = 'square'; osc.frequency.value = 2400; osc.connect(gain); osc.start();
    } catch { ctx = null; return null; }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function noise(dur = 0.4, freq = 3000, vol = 0.12): void {
  const c = ensure(); if (!c) return;
  const buf = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination); src.start();
}

export function tone(freqs: number[], dur = 0.12, type: OscillatorType = 'sine', vol = 0.12): void {
  const c = ensure(); if (!c) return;
  freqs.forEach((fr, i) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = fr;
    const t0 = c.currentTime + i * dur * 0.8;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  });
}

const SFX: Record<SfxName, () => void> = {
  pop: () => tone([620], 0.06, 'square', 0.035),
  click: () => tone([900, 620], 0.045, 'square', 0.045),
  ding: () => tone([880, 1320], 0.15),
  win: () => tone([523, 659, 784, 1047], 0.17, 'triangle', 0.13),
  err: () => tone([220, 180], 0.09, 'sawtooth', 0.05),
  sizzle: () => noise(0.55, 5200, 0.12),
  pump: () => noise(0.15, 600, 0.3),
  snip: () => { noise(0.06, 7000, 0.25); tone([2200], 0.04, 'square', 0.03); },
  flip: () => noise(0.35, 400, 0.12),
  zap: () => noise(0.8, 300, 0.35),
  burn: () => noise(0.5, 900, 0.25),
};

export function sfx(name: SfxName | string): void { (SFX as Record<string, () => void>)[name]?.(); }

/** طنّان مستمر: null = صمت */
export function buzz(b: Buzz): void {
  const key = b && on ? `${Math.round(b.freq)}:${b.level.toFixed(2)}` : '';
  if (key === lastBuzz) return; lastBuzz = key;
  if (!ctx) { if (!b) return; ensure(); if (!ctx) return; }
  const t = ctx.currentTime;
  gain!.gain.setTargetAtTime(b && on ? 0.035 * Math.max(0.3, b.level) : 0, t, 0.01);
  if (b) osc!.frequency.setTargetAtTime(b.freq, t, 0.005);
}

/** يفتح الصوت بعد أول تفاعل من المستخدم (سياسة المتصفحات) */
export function unlockAudio(): void { ensure(); }

export function soundOn(): boolean { return on; }
export function setSound(v: boolean): void { on = v; store.set('sound', v); if (!v) buzz(null); }
