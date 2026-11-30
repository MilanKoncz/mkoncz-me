/** Small parts every game adapter uses: booster clocks, debris, and the input on the engine's terms. */
import type { Pen, Ink } from '../shell/pen';
import type { Booster, Input, Signal } from '../shell/types';

/** Up, down, left and right as the engines want them. */
export const directions = (input: Input) => ({
  up: input.held.has('up'),
  down: input.held.has('down'),
  left: input.held.has('left'),
  right: input.held.has('right'),
});

/**
 * Turns the engine's power timers into HUD boosters. The engine keeps only the tick at which a power ends,
 * so the start is taken from the powerUpStarted event; a refresh restarts the meter.
 */
export class BoosterClock {
  private readonly starts = new Map<string, number>();
  private readonly names: Readonly<Record<string, string>>;

  constructor(names: Readonly<Record<string, string>>) {
    this.names = names;
  }

  observe(signals: readonly Signal[], tick: number): void {
    for (const s of signals) {
      if (s.type === 'powerUpStarted') this.starts.set(s.power, tick);
    }
  }

  list(powers: Partial<Record<string, number>>, tick: number): Booster[] {
    const out: Booster[] = [];
    for (const [power, end] of Object.entries(powers)) {
      if (end === undefined) continue;
      const start = this.starts.get(power) ?? tick;
      const total = Math.max(1, end - start);
      out.push({
        name: this.names[power] ?? power,
        left: (end - tick) / total,
      });
    }
    return out;
  }
}

interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  angle: number;
  life: number;
  ink: Ink;
}

/**
 * Debris from a hit: short lines that fly apart, shorten and are gone in about two thirds of a second.
 * No fill and no flash, only lines getting smaller.
 */
export class Debris {
  private shards: Shard[] = [];
  private seed = 1;

  private rand(): number {
    // A little generator of its own: debris is decoration and must not touch the engine's random stream.
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  burst(x: number, y: number, size: number, ink: Ink = 'fg', count = 8): void {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + this.rand() * 0.6;
      const speed = size * (0.03 + this.rand() * 0.04);
      this.shards.push({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        length: size * (0.25 + this.rand() * 0.3),
        angle: this.rand() * Math.PI,
        life: 40,
        ink,
      });
    }
  }

  step(): void {
    for (const s of this.shards) {
      s.x += s.vx;
      s.y += s.vy;
      s.angle += 0.08;
      s.life -= 1;
    }
    this.shards = this.shards.filter((s) => s.life > 0);
  }

  draw(pen: Pen): void {
    for (const s of this.shards) {
      const half = (s.length * s.life) / 80;
      const dx = Math.cos(s.angle) * half;
      const dy = Math.sin(s.angle) * half;
      pen.line(s.x - dx, s.y - dy, s.x + dx, s.y + dy, s.ink);
    }
  }
}

/** Objects that were in the list before a step and are gone after it. */
export function removed<T extends object>(
  before: readonly T[],
  after: readonly T[],
): T[] {
  const still = new Set(after);
  return before.filter((item) => !still.has(item));
}
