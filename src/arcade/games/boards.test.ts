import { strictEqual } from 'node:assert';
import { test } from 'node:test';
import { cartridge } from './boards.ts';
import type { Button } from '../shell/types.ts';

for (const source of ['pointer', 'keyboard']) {
  test(`boards: a ${source} placement during the computer turn expires`, () => {
    const session = cartridge.start(14, 'easy');
    const tick = (...buttons: Button[]) => {
      const pressed = new Set(buttons);
      session.step({ pressed, held: pressed });
    };
    session.point?.(38, 38);
    tick();
    strictEqual(session.caption?.(false), 'The computer is thinking.');
    for (let i = 0; i < 4; i++) tick('right', 'down');
    if (source === 'pointer') {
      session.point?.(270, 270);
      tick();
    } else tick('select');
    for (let i = 5; i < 32; i++) tick();
    const prompt = 'Your move, on the framed centre board.';
    strictEqual(session.caption?.(false), prompt);
    tick();
    strictEqual(session.caption?.(false), prompt);
    session.point?.(270, 270);
    tick();
    strictEqual(session.caption?.(false), 'The computer is thinking.');
  });
}
