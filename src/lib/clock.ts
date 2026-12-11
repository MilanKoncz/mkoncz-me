/**
 * Live clocks, the visitor's time beside Seoul's, the sun arcs and the part of the day in words.
 * Updates on the minute boundary and when the tab becomes visible again.
 * No aria-live: the time is there to read, not to announce.
 *
 * The place beside Seoul is the visitor's city (from the browser's time zone, src/lib/here.ts); for a
 * visitor in Seoul, or one without a named zone, it is Germany. The coordinates of the visitor's city
 * arrive a moment later; until then the second sun arc waits, unseen, and the sentences name Germany.
 */
import { SEOUL, clockText, seoulAhead, utcLabel } from './zones';
import { difference, secondPlace } from './visitor';
import { greatCircleKm } from './distance';
import { kmMono } from './geo';
import { PHASE_WORD } from './sun';
import { arcNow, arcPath } from './arcs';
import {
  GERMANY_PLACE,
  SEOUL_PLACE,
  sunPlace,
  visitorCity,
  zone,
  type SunPlace,
} from './here';
import type { Located } from './visitor';

const capital = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);

function each<T extends HTMLElement>(
  selector: string,
  fn: (el: T) => void,
): void {
  document.querySelectorAll<T>(selector).forEach(fn);
}

const timeHtml = (text: string): string => {
  const [h, m] = text.split(':');
  return `${h}<span class="sep">:</span>${m}`;
};

/** The visitor's city with coordinates, once loaded; null while loading. */
let city: Located | undefined | null = null;

function arc(el: HTMLElement, where: SunPlace, now: Date): void {
  const path = el.querySelector<SVGPathElement>('[data-arc-path]');
  const body = el.querySelector<SVGGElement>('[data-arc-body]');
  const name = el.querySelector<HTMLElement>('[data-arc-name]');
  const time = el.querySelector<HTMLTimeElement>('[data-arc-time]');
  const phase = el.querySelector<HTMLElement>('[data-arc-phase]');
  const state = arcNow(now, where, where.timeZone);
  const key = `${where.timeZone} ${where.lat} ${now.toDateString()}`;
  if (path && path.dataset.key !== key) {
    path.setAttribute('d', arcPath(now, where, where.timeZone));
    path.dataset.key = key;
  }
  if (body) {
    body.style.transform = `translate(${state.x}px, ${state.y}px)`;
    body.dataset.body = state.body;
  }
  if (name) name.textContent = where.name;
  if (time) {
    const text = clockText(where.timeZone, now);
    time.innerHTML = timeHtml(text);
    time.dateTime = text;
  }
  if (phase) phase.textContent = capital(PHASE_WORD[state.phase]);
}

function tick(): void {
  const now = new Date();
  const ahead = seoulAhead(now);
  const second = secondPlace(zone, now);
  // The sun needs coordinates: Germany until the visitor's city is known.
  const sunSecond =
    city === null ? GERMANY_PLACE : sunPlace(city ?? undefined, now);

  each<HTMLTimeElement>('time[data-clock]', (el) => {
    const text = clockText(el.dataset.clock ?? SEOUL, now);
    el.innerHTML = timeHtml(text);
    el.dateTime = text;
  });

  // The clock beside Seoul: the visitor's time, how far behind or ahead.
  const diff = difference(second.timeZone, now);
  each('[data-visitor-name]', (el) => {
    el.textContent = second.name;
  });
  each<HTMLTimeElement>('[data-visitor-clock]', (el) => {
    const text = clockText(second.timeZone, now);
    el.innerHTML = timeHtml(text);
    el.dateTime = text;
    el.hidden = false;
  });
  each('[data-visitor-short]', (el) => {
    el.textContent = diff.short;
  });
  each('[data-visitor-spoken]', (el) => {
    el.textContent = diff.spoken;
  });
  each('[data-visitor-word]', (el) => {
    el.textContent = diff.word;
  });

  // Seoul and the place beside it, each with its own sun.
  each('[data-arc="seoul"]', (el) => arc(el, SEOUL_PLACE, now));
  each('[data-arc="second"]', (el) => {
    arc(el, sunSecond, now);
    if (city !== null) el.removeAttribute('data-pending');
  });

  const seoulPhase = arcNow(now, SEOUL_PLACE, SEOUL).phase;
  const secondPhase = arcNow(now, sunSecond, sunSecond.timeZone).phase;
  each('[data-daypart-label]', (el) => {
    el.textContent = `${capital(PHASE_WORD[seoulPhase])} in Seoul, ${PHASE_WORD[secondPhase]} in ${sunSecond.name}`;
  });

  // The leg from Mannheim to Seoul: the route's own difference, Germany to Seoul.
  each('[data-ahead]', (el) => {
    el.textContent = String(ahead);
  });

  each('[data-utc]', (el) => {
    el.textContent = utcLabel(el.dataset.utc ?? SEOUL, now);
  });
}

function schedule(): void {
  const wait = 60_000 - (Date.now() % 60_000) + 50;
  window.setTimeout(() => {
    tick();
    schedule();
  }, wait);
}

tick();
schedule();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') tick();
});

/**
 * The "You are here" sign: HereSign.astro shows it with the city before first paint; here the distance
 * from Korea University joins the line once the city's coordinates are known.
 */
function you(found: Located | undefined): void {
  const km = document.querySelector<HTMLElement>('[data-you-km]');
  if (!km || !found) return;
  const value = km.querySelector('.value');
  if (!value) return;
  value.innerHTML = `${kmMono(Math.round(greatCircleKm(SEOUL_PLACE, found)))} km`;
  km.dataset.ready = '';
}

// Only where something shows the visitor's place: the home page.
if (document.querySelector('[data-arc="second"], [data-you]')) {
  void visitorCity().then((found) => {
    city = found;
    tick();
    you(found);
  });
} else city = undefined;
