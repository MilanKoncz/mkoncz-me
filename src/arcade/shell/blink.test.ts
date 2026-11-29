import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blink } from './blink.ts';

test('blinking stays below three flashes a second', () => {
  // Count off-to-on changes in every one-second window of a minute at 60 ticks a second.
  const states = Array.from({ length: 3600 }, (_, tick) => blink(tick));
  for (let start = 0; start + 60 <= states.length; start += 1) {
    let flashes = 0;
    for (let i = start + 1; i < start + 60; i += 1) {
      if (states[i] && !states[i - 1]) flashes += 1;
    }
    assert.ok(flashes < 3, `window at ${start} has ${flashes} flashes`);
  }
});

test('blinking actually blinks', () => {
  const states = Array.from({ length: 60 }, (_, tick) => blink(tick));
  assert.ok(states.includes(true) && states.includes(false));
});
