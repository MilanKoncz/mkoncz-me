import { test } from 'node:test';
import assert from 'node:assert/strict';
import { altitude, phaseAt, sunTimes, type Spot } from './sun.ts';

/** Reference: timeanddate.com, retrieved 2026-12-11, for the coordinates it uses for each city. */
const SEOUL: Spot = { lat: 37.5665, lon: 126.978 };
const MANNHEIM: Spot = { lat: 49.4891, lon: 8.4669 };

interface Case {
  name: string;
  spot: Spot;
  zone: string;
  day: string;
  offset: string;
  dawn: string;
  rise: string;
  set: string;
  dusk: string;
  noon: number;
}

const cases: Case[] = [
  {
    name: 'Seoul, December',
    spot: SEOUL,
    zone: 'Asia/Seoul',
    day: '2026-12-21',
    offset: '+09:00',
    dawn: '07:13',
    rise: '07:42',
    set: '17:17',
    dusk: '17:46',
    noon: 29.0,
  },
  {
    name: 'Seoul, June',
    spot: SEOUL,
    zone: 'Asia/Seoul',
    day: '2026-06-21',
    offset: '+09:00',
    dawn: '04:39',
    rise: '05:11',
    set: '19:56',
    dusk: '20:27',
    noon: 75.9,
  },
  {
    name: 'Mannheim, December',
    spot: MANNHEIM,
    zone: 'Europe/Berlin',
    day: '2026-12-21',
    offset: '+01:00',
    dawn: '07:41',
    rise: '08:19',
    set: '16:28',
    dusk: '17:06',
    noon: 17.1,
  },
  {
    name: 'Mannheim, June',
    spot: MANNHEIM,
    zone: 'Europe/Berlin',
    day: '2026-06-21',
    offset: '+02:00',
    dawn: '04:35',
    rise: '05:19',
    set: '21:36',
    dusk: '22:20',
    noon: 64.0,
  },
];

function near(
  actual: Date | undefined,
  c: Case,
  time: string,
  label: string,
): void {
  assert.ok(actual, `${label} missing`);
  const expected = new Date(`${c.day}T${time}:00${c.offset}`).getTime();
  const minutes = Math.abs(actual.getTime() - expected) / 60_000;
  assert.ok(minutes <= 3, `${label}: off by ${minutes.toFixed(1)} min`);
}

for (const c of cases) {
  test(`sun times: ${c.name}`, () => {
    const t = sunTimes(
      new Date(`${c.day}T12:00:00${c.offset}`),
      c.spot,
      c.zone,
    );
    near(t.dawn, c, c.dawn, 'dawn');
    near(t.sunrise, c, c.rise, 'sunrise');
    near(t.sunset, c, c.set, 'sunset');
    near(t.dusk, c, c.dusk, 'dusk');
    assert.ok(
      Math.abs(altitude(t.noon, c.spot) - c.noon) <= 0.5,
      'noon altitude',
    );
  });
}

test('phases in Seoul on a December day', () => {
  const at = (time: string): string =>
    phaseAt(new Date(`2026-12-21T${time}:00+09:00`), SEOUL, 'Asia/Seoul');
  assert.equal(at('03:00'), 'night');
  assert.equal(at('07:30'), 'dawn');
  assert.equal(at('10:00'), 'morning');
  assert.equal(at('13:00'), 'afternoon');
  assert.equal(at('16:00'), 'evening');
  assert.equal(at('17:30'), 'dusk');
  assert.equal(at('19:00'), 'night');
});

test('midnight sun: no sunset, afternoon instead of evening', () => {
  const tromso: Spot = { lat: 69.65, lon: 18.96 };
  const t = sunTimes(
    new Date('2026-06-21T12:00:00+02:00'),
    tromso,
    'Europe/Oslo',
  );
  assert.equal(t.sunset, undefined);
  assert.equal(
    phaseAt(new Date('2026-06-21T23:00:00+02:00'), tromso, 'Europe/Oslo'),
    'afternoon',
  );
});

test('a zone a day ahead of its longitude keeps its own date', () => {
  // Kiritimati: UTC+14 at 157° W.
  const spot: Spot = { lat: 1.87, lon: -157.33 };
  const t = sunTimes(
    new Date('2026-12-21T12:00:00+14:00'),
    spot,
    'Pacific/Kiritimati',
  );
  const local = t.noon.toLocaleDateString('en-CA', {
    timeZone: 'Pacific/Kiritimati',
  });
  assert.equal(local, '2026-12-21');
});
