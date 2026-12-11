import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayNow, dayRuns } from './daylight.ts';

const SEOUL = { lat: 37.5892, lon: 127.0322 };
const MANNHEIM = { lat: 49.4828, lon: 8.4617 };

test('a December day in Seoul: twilight, daylight, twilight', () => {
  const runs = dayRuns(
    new Date('2026-12-21T12:00:00+09:00'),
    SEOUL,
    'Asia/Seoul',
  );
  assert.deepEqual(
    runs.map((r) => r.light),
    ['twilight', 'day', 'twilight'],
  );
  const day = runs[1];
  assert.ok(day);
  // Sunrise about 07:42, sunset about 17:16 (within the sampling step).
  assert.ok(Math.abs(day.from - (7 * 60 + 42)) <= 3, `sunrise at ${day.from}`);
  assert.ok(Math.abs(day.to - (17 * 60 + 16)) <= 3, `sunset at ${day.to}`);
});

test('now in Mannheim on a December morning', () => {
  const now = dayNow(
    new Date('2026-12-21T10:00:00+01:00'),
    MANNHEIM,
    'Europe/Berlin',
  );
  assert.equal(now.phase, 'morning');
  assert.equal(now.body, 'sun');
  assert.equal(now.at, 600);
  assert.equal(now.sunrise?.slice(0, 4), '08:1');
  assert.equal(now.sunset?.slice(0, 4), '16:2');
});

test('night in Seoul shows the moon', () => {
  const now = dayNow(
    new Date('2026-12-21T23:00:00+09:00'),
    SEOUL,
    'Asia/Seoul',
  );
  assert.equal(now.body, 'moon');
  assert.equal(now.phase, 'night');
});

test('midnight sun: one stretch of daylight, no sunset', () => {
  const tromso = { lat: 69.65, lon: 18.96 };
  const runs = dayRuns(
    new Date('2026-06-21T12:00:00+02:00'),
    tromso,
    'Europe/Oslo',
  );
  assert.deepEqual(runs, [{ from: 0, to: 1440, light: 'day' }]);
  const now = dayNow(
    new Date('2026-06-21T12:00:00+02:00'),
    tromso,
    'Europe/Oslo',
  );
  assert.equal(now.sunset, undefined);
});
