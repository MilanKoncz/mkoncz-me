// Runs on profile.ts directly. Once a stop gets a photo (an image import), this check needs the places as plain data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { profile } from './profile.ts';
import { greatCircleKm } from '../lib/distance.ts';

test('every leg is the great-circle distance of its stops', () => {
  for (const leg of profile.legs) {
    const from = profile.places.find((p) => p.id === leg.from);
    const to = profile.places.find((p) => p.id === leg.to);
    assert.ok(from && to, `${leg.from} to ${leg.to}: unknown stop`);
    const km = greatCircleKm(from, to);
    assert.ok(
      Math.abs(km - leg.km) <= 1,
      `${leg.from} to ${leg.to}: ${leg.km} km, the coordinates give ${km.toFixed(1)}`,
    );
  }
});

test('the legs run through the stops in order', () => {
  profile.legs.forEach((leg, i) => {
    assert.equal(leg.from, profile.places[i]?.id);
    assert.equal(leg.to, profile.places[i + 1]?.id);
  });
});
