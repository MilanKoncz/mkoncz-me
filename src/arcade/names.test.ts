import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ORIGINALS, letters, tracks } from './names.ts';

test('no track name ever spells its original', () => {
  for (const track of tracks) {
    assert.ok(track.names.length >= 2, `${track.id} needs variants to flicker`);
    for (const name of track.names) {
      for (const original of ORIGINALS[track.id]) {
        assert.notEqual(letters(name), original, `${name} spells ${original}`);
      }
    }
  }
});

test('no visible text on a track spells an original', () => {
  for (const track of tracks) {
    const visible = letters(`${track.kind} ${track.note}`);
    for (const originals of Object.values(ORIGINALS)) {
      for (const original of originals) {
        assert.ok(
          !visible.includes(original),
          `${track.id}: "${track.kind}. ${track.note}" contains ${original}`,
        );
      }
    }
  }
});

test('every name differs from the other variants', () => {
  for (const track of tracks) {
    assert.equal(new Set(track.names).size, track.names.length, track.id);
  }
});
