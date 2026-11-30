import {
  deepStrictEqual,
  notStrictEqual,
  ok,
  strictEqual,
  throws,
} from 'node:assert';
import { test } from 'node:test';
import {
  aabbsOverlap,
  add,
  advanceFixedClock,
  circleOverlapsAabb,
  circlesOverlap,
  createFixedClock,
  createRng,
  dot,
  endPower,
  expirePowers,
  normalize,
  pointInPolygon,
  polygonsOverlap,
  random,
  rotate,
  segmentOverlapsCircle,
  segmentsIntersect,
  startPower,
  TICK_MS,
  wrapPoint,
} from '../index.ts';
import type { PowerTimers } from '../index.ts';

test('shared: RNG sequences can be reproduced and resumed from serialised state', () => {
  const a = createRng(47);
  const b = createRng(47);
  notStrictEqual(random(a), random(createRng(48)));
  random(b);
  const saved = JSON.parse(JSON.stringify(b)) as typeof b;
  for (let i = 0; i < 600; i++) strictEqual(random(a), random(saved));
});

test('shared: fixed clock yields sixty ticks per second at uneven frame rates', () => {
  for (const fps of [24, 30, 59, 60, 144]) {
    const clock = createFixedClock();
    let emitted = 0;
    for (let frame = 0; frame < fps * 10; frame++)
      emitted += advanceFixedClock(clock, 1000 / fps);
    strictEqual(emitted, 600);
    strictEqual(clock.ticks, 600);
  }
  const clock = createFixedClock();
  strictEqual(advanceFixedClock(clock, TICK_MS / 2), 0);
  strictEqual(advanceFixedClock(clock, TICK_MS / 2), 1);
  strictEqual(advanceFixedClock(clock, TICK_MS * 4.25), 4);
  throws(() => advanceFixedClock(clock, -1), RangeError);
  throws(() => advanceFixedClock(clock, Number.MAX_VALUE), RangeError);
  strictEqual(clock.ticks, 5);
});

test('shared: vectors, wrapping and intersection boundaries', () => {
  const origin = { x: 0, y: 0 };
  const right = { x: 2, y: 0 };
  const down = { x: 0, y: 2 };
  deepStrictEqual(add(right, down), { x: 2, y: 2 });
  deepStrictEqual(normalize(origin), origin);
  strictEqual(dot(right, down), 0);
  ok(Math.abs(rotate(right, Math.PI / 2).y - 2) < 1e-9);
  deepStrictEqual(wrapPoint({ x: -1, y: 6 }, { width: 8, height: 6 }), {
    x: 7,
    y: 0,
  });
  const a = { position: origin, radius: 1 };
  const b = { position: right, radius: 1 };
  const first = { ...origin, width: 2, height: 2 };
  const second = { ...right, width: 2, height: 2 };
  ok(circlesOverlap(a, b));
  ok(aabbsOverlap(first, second));
  strictEqual(circleOverlapsAabb(a, second), false);
  ok(segmentOverlapsCircle({ from: origin, to: down }, a));
  ok(segmentsIntersect({ from: origin, to: right }, { from: right, to: down }));
  strictEqual(
    segmentsIntersect({ from: origin, to: origin }, { from: right, to: down }),
    false,
  );
  const triangle = [origin, right, down];
  ok(pointInPolygon({ x: 1, y: 1 }, triangle));
  strictEqual(pointInPolygon({ x: 2, y: 2 }, triangle), false);
  ok(
    polygonsOverlap(triangle, [
      { x: 1, y: -2 },
      { x: 1, y: 3 },
      { x: 1.5, y: 3 },
    ]),
  );
});

test('shared: powers coexist, refresh and expire at their absolute tick', () => {
  const powers: PowerTimers<'one' | 'two'> = {};
  startPower(powers, 'one', 3, 10);
  startPower(powers, 'two', 4, 10);
  startPower(powers, 'one', 8, 10);
  deepStrictEqual(expirePowers(powers, 13), []);
  deepStrictEqual(expirePowers(powers, 14), ['two']);
  strictEqual(endPower(powers, 'two'), false);
  deepStrictEqual(expirePowers(powers, 17), []);
  deepStrictEqual(expirePowers(powers, 18), ['one']);
  deepStrictEqual(powers, {});
  const named: PowerTimers<'__proto__' | 'constructor'> = {};
  strictEqual(endPower(named, 'constructor'), false);
  startPower(named, '__proto__', 10, 3);
  strictEqual(named.__proto__, 13);
  deepStrictEqual(expirePowers(named, 13), ['__proto__']);
});
