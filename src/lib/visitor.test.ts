import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cityOf,
  difference,
  isAnonymous,
  locate,
  secondPlace,
  seoulLike,
  type ZoneTable,
} from './visitor.ts';
import table from '../data/tz-coords.json' with { type: 'json' };

const zones = table as ZoneTable;
const winter = new Date('2026-12-11T06:00:00Z');
const summer = new Date('2026-07-01T06:00:00Z');

test('city from the zone name', () => {
  assert.equal(cityOf('America/New_York'), 'New York');
  assert.equal(cityOf('America/Argentina/Buenos_Aires'), 'Buenos Aires');
  assert.equal(cityOf('Asia/Calcutta'), 'Kolkata');
  assert.equal(cityOf('UTC'), undefined);
  assert.equal(cityOf('Etc/GMT+3'), undefined);
  assert.equal(cityOf(undefined), undefined);
  assert.ok(isAnonymous('Etc/UTC'));
});

test('a visitor in Seoul, or on its offset, gets Germany beside Seoul', () => {
  assert.ok(seoulLike('Asia/Seoul', winter));
  assert.ok(seoulLike('Asia/Tokyo', winter));
  assert.equal(secondPlace('Asia/Seoul', winter).name, 'Germany');
  assert.equal(secondPlace('Asia/Tokyo', winter).timeZone, 'Europe/Berlin');
  assert.equal(secondPlace(undefined, winter).name, 'Germany');
  assert.equal(secondPlace('Europe/Berlin', winter).name, 'Berlin');
  assert.equal(secondPlace('Etc/UTC', winter).name, 'Your time');
  assert.equal(secondPlace('Not/A_Zone', winter).name, 'Germany');
});

test('difference to Seoul, with direction and half hours', () => {
  assert.deepEqual(difference('Europe/Berlin', winter), {
    short: '8 h',
    spoken: '8 hours',
    word: 'behind',
  });
  assert.deepEqual(difference('Europe/Berlin', summer), {
    short: '7 h',
    spoken: '7 hours',
    word: 'behind',
  });
  assert.deepEqual(difference('Asia/Kolkata', winter), {
    short: '3 h 30 min',
    spoken: '3 hours 30 minutes',
    word: 'behind',
  });
  assert.deepEqual(difference('Asia/Kathmandu', winter), {
    short: '3 h 15 min',
    spoken: '3 hours 15 minutes',
    word: 'behind',
  });
  assert.deepEqual(difference('Australia/Sydney', winter), {
    short: '2 h',
    spoken: '2 hours',
    word: 'ahead',
  });
  assert.deepEqual(difference('Pacific/Auckland', winter), {
    short: '4 h',
    spoken: '4 hours',
    word: 'ahead',
  });
  assert.deepEqual(difference('Pacific/Kiritimati', winter), {
    short: '5 h',
    spoken: '5 hours',
    word: 'ahead',
  });
  assert.deepEqual(difference('America/St_Johns', winter), {
    short: '12 h 30 min',
    spoken: '12 hours 30 minutes',
    word: 'behind',
  });
  assert.deepEqual(difference('Pacific/Chatham', winter), {
    short: '4 h 45 min',
    spoken: '4 hours 45 minutes',
    word: 'ahead',
  });
  assert.deepEqual(difference('Asia/Tokyo', winter), {
    short: '',
    spoken: '',
    word: 'same time',
  });
});

test('coordinates from tzdata, old names followed', () => {
  assert.match(zones.v, /^20\d\d[a-z]$/);
  assert.equal(locate('Europe/Berlin', zones)?.city, 'Berlin');
  assert.equal(locate('Europe/Amsterdam', zones)?.city, 'Amsterdam');
  const calcutta = locate('Asia/Calcutta', zones);
  assert.equal(calcutta?.city, 'Kolkata');
  assert.equal(calcutta?.lat, zones.z['Asia/Kolkata']?.[0]);
  assert.equal(locate('America/Buenos_Aires', zones)?.city, 'Buenos Aires');
  // Merged into another city's zone, or no city at all: no coordinates.
  assert.equal(locate('Asia/Chongqing', zones), undefined);
  assert.equal(locate('US/Eastern', zones), undefined);
  assert.equal(locate('Etc/UTC', zones), undefined);
  assert.equal(locate('Mars/Olympus_Mons', zones), undefined);
});
