/**
 * Optional sound: short tones from one oscillator per cue, off until the player turns it on.
 * Known cues get their own pitch and shape; any other cue gets a pitch from its name.
 */
interface Tone {
  from: number;
  to: number;
  ms: number;
  wave: OscillatorType;
}

const TONES: Record<string, Tone> = {
  eat: { from: 520, to: 780, ms: 70, wave: 'square' },
  pickup: { from: 440, to: 1320, ms: 160, wave: 'triangle' },
  crash: { from: 220, to: 55, ms: 320, wave: 'sawtooth' },
  fire: { from: 880, to: 440, ms: 60, wave: 'square' },
  shot: { from: 880, to: 440, ms: 60, wave: 'square' },
  laser: { from: 1200, to: 600, ms: 60, wave: 'square' },
  hit: { from: 300, to: 120, ms: 120, wave: 'triangle' },
  explode: { from: 180, to: 40, ms: 360, wave: 'sawtooth' },
  explosion: { from: 180, to: 40, ms: 360, wave: 'sawtooth' },
  bounce: { from: 440, to: 440, ms: 40, wave: 'square' },
  paddle: { from: 330, to: 330, ms: 50, wave: 'square' },
  brick: { from: 660, to: 660, ms: 50, wave: 'square' },
  place: { from: 600, to: 600, ms: 50, wave: 'triangle' },
  board: { from: 500, to: 900, ms: 180, wave: 'triangle' },
  roundWin: { from: 400, to: 1200, ms: 400, wave: 'triangle' },
  roundLoss: { from: 400, to: 120, ms: 400, wave: 'triangle' },
  roundDraw: { from: 400, to: 400, ms: 200, wave: 'triangle' },
  dot: { from: 700, to: 760, ms: 30, wave: 'square' },
  energy: { from: 300, to: 900, ms: 200, wave: 'triangle' },
  thrust: { from: 90, to: 70, ms: 50, wave: 'sawtooth' },
  hyperspace: { from: 1400, to: 200, ms: 260, wave: 'sine' },
};

function toneOf(cue: string): Tone {
  const known = TONES[cue];
  if (known) return known;
  let hash = 0;
  for (let i = 0; i < cue.length; i += 1)
    hash = (hash * 31 + cue.charCodeAt(i)) >>> 0;
  const from = 260 + (hash % 600);
  return { from, to: from * 0.8, ms: 90, wave: 'triangle' };
}

let context: AudioContext | undefined;
let on = false;
/** Rapid repeats of one cue are merged, so a burst of hits stays a tone and not a buzz. */
const last = new Map<string, number>();

export const soundOn = (): boolean => on;

export function setSound(value: boolean): void {
  on = value;
  if (on) {
    context ??= new AudioContext();
    void context.resume();
  } else {
    void context?.suspend();
  }
}

/** Pauses the sound while the game is paused or closed, without changing the setting. */
export function hush(): void {
  void context?.suspend();
}

export function wake(): void {
  if (on) void context?.resume();
}

export function play(cue: string): void {
  if (!on || !context) return;
  const now = context.currentTime;
  if (now - (last.get(cue) ?? -1) < 0.05) return;
  last.set(cue, now);
  const tone = toneOf(cue);
  const end = now + tone.ms / 1000;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = tone.wave;
  osc.frequency.setValueAtTime(tone.from, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, tone.to), end);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.05, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(gain).connect(context.destination);
  osc.start(now);
  osc.stop(end + 0.02);
}
