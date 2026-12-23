import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dashProgress } from './route-dashes.ts';

test('the open route reveals only whole dashes on both sides of the ring', () => {
  const dash = 8;
  const step = dash * 2;
  for (const afterRing of [0, 58, 74]) {
    const length = afterRing + step * 12;
    let previous = 0;
    for (let distance = -1; distance <= length + 1; distance += 0.25) {
      const visible = dashProgress(distance, length, dash, afterRing) * length;
      assert.ok(previous <= visible && visible <= length);
      previous = visible;
      for (const start of [0, afterRing]) {
        const end = start === 0 && afterRing ? afterRing - 18 : length;
        let count = 0;
        for (let edge = start + step; edge <= end; edge += step) {
          assert.ok(visible <= edge - dash || visible >= edge);
          if (visible >= edge) count++;
        }
        assert.notEqual(count, 1);
      }
    }
    assert.equal(previous, length);
    assert.equal(dashProgress(0, length, dash, afterRing), 0);
  }
});
