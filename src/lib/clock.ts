/**
 * Live clock, time difference and the phase of day in Seoul.
 * Updates on the minute boundary and when the tab becomes visible again.
 * No aria-live: the time is there to read, not to announce.
 */
import { PHASE_WORD, phaseAt, type Phase } from './phases';
import {
  GERMANY,
  SEOUL,
  clockText,
  minutesIn,
  seoulAhead,
  utcLabel,
} from './zones';

const root = document.documentElement;
const fixedPhase = root.dataset.phaseFixed === 'true';

/** In a phase preview the clocks show a matching time of day, labelled as a preview. */
const PREVIEW_MINUTES: Record<Phase, number> = {
  dawn: 7 * 60 + 30,
  day: 13 * 60,
  dusk: 18 * 60 + 30,
  night: 23 * 60,
};

function currentTime(): Date {
  const real = new Date();
  if (!fixedPhase) return real;
  const phase = (root.dataset.phase as Phase | undefined) ?? 'day';
  const shift = PREVIEW_MINUTES[phase] - minutesIn(SEOUL, real);
  return new Date(real.getTime() + shift * 60_000);
}

const capital = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);

function each<T extends HTMLElement>(
  selector: string,
  fn: (el: T) => void,
): void {
  document.querySelectorAll<T>(selector).forEach(fn);
}

function tick(): void {
  const now = currentTime();
  const seoulMinutes = minutesIn(SEOUL, now);
  const germanyMinutes = minutesIn(GERMANY, now);
  const ahead = seoulAhead(now);

  each<HTMLTimeElement>('time[data-clock]', (el) => {
    const text = clockText(el.dataset.clock ?? SEOUL, now);
    const [h, m] = text.split(':');
    el.innerHTML = `${h}<span class="sep">:</span>${m}`;
    el.dateTime = text;
  });

  const seoulPhase = phaseAt(Math.floor(seoulMinutes / 60));
  const phase = fixedPhase
    ? ((root.dataset.phase as Phase | undefined) ?? 'day')
    : seoulPhase;
  if (!fixedPhase && root.dataset.phase !== phase) root.dataset.phase = phase;

  const germanyPhase = phaseAt(Math.floor(germanyMinutes / 60));
  each('[data-phase-label]', (el) => {
    const sentence = `${capital(PHASE_WORD[phase])} in Seoul, ${PHASE_WORD[germanyPhase]} in Germany`;
    el.textContent = fixedPhase ? `${sentence} (preview)` : sentence;
  });

  each('[data-now-marker]', (el) => {
    el.style.setProperty('--at', String(seoulMinutes / 1440));
    el.hidden = false;
  });

  each('[data-band-germany]', (row) => {
    row.querySelectorAll<HTMLElement>('[data-hour]').forEach((cell) => {
      const h = Number(cell.dataset.hour);
      cell.dataset.phase = phaseAt((((h - ahead) % 24) + 24) % 24);
    });
  });

  each('[data-ahead]', (el) => {
    el.textContent = String(ahead);
  });

  each('[data-ahead-sentence]', (el) => {
    el.textContent = `Seoul hours. Germany is ${ahead} hours behind right now.`;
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
