/** A short note in the browser console for whoever opens it. */
import { profile } from '../data/profile';
import { km } from '../lib/geo';

const ACCENT = '#4c8dff';
const FG = '#e7eaf0';
const FG2 = '#a3acbc';
const SANS = "'Overpass Variable', 'Segoe UI', Arial, sans-serif";
const MONO = "'Azeret Mono Variable', ui-monospace, Consolas, monospace";

/** "Budapest ━ 934 ━ Siegburg ━ 171 ━ Mannheim ━ 8,610 ━ Seoul ┄ next" */
function route(): string {
  const parts: string[] = [];
  profile.places.forEach((place, i) => {
    if (i > 0) {
      const leg = profile.legs[i - 1];
      parts.push(leg ? `━━ ${km(leg.km)} ━━` : '━━');
    }
    parts.push(place.name);
  });
  return `${parts.join(' ')} ┄┄ next`;
}

export function greet(): void {
  const name = `font: 800 28px/1.1 ${SANS}; color: ${FG}; letter-spacing: -0.02em;`;
  const line = `font: 600 12px/1.8 ${MONO}; color: ${ACCENT};`;
  const text = `font: 400 13px/1.6 ${SANS}; color: ${FG2};`;
  const key = `font: 600 12px/1.6 ${MONO}; color: ${FG};`;
  console.log(
    `%c${profile.name}\n%c${route()}\n%cYou found the console. Press %c\`%c for the terminal, or try %c↑ ↑ ↓ ↓ ← → ← → B A%c.\nSay hello: %c${profile.contact.email.display}`,
    name,
    line,
    text,
    key,
    text,
    key,
    text,
    key,
  );
}
