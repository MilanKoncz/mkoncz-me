import { strictEqual } from 'node:assert';
import { test } from 'node:test';
import { best, record } from './scores.ts';

test('scores: a failed write keeps the higher record for the visit', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  let writes = 0;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => '10',
      setItem() {
        writes++;
        throw new Error('Storage is full');
      },
    },
  });
  strictEqual(best('rocks'), 10);
  strictEqual(record('rocks', 50), true);
  strictEqual(best('rocks'), 50);
  strictEqual(record('rocks', 30), false);
  for (const score of [NaN, Infinity, 50.5, -1, 0, 2 ** 53])
    strictEqual(record('rocks', score), false);
  strictEqual(writes, 1);
  strictEqual(best('rocks'), 50);
});
