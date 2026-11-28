/**
 * Direction C, Coordinates: live clock, time difference and the phase of day in Seoul.
 * Updates on the minute boundary only. No aria-live: the time is there to read, not to announce.
 */
import { PHASE_LABEL, phaseAt, type Phase } from './phases';

const SEOUL = 'Asia/Seoul';
const GERMANY = 'Europe/Berlin';

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

/** Minutes since midnight in a time zone. */
function minutesIn(timeZone: string, date: Date): number {
  const parts = formatter(timeZone).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return hour * 60 + minute;
}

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

function tick(): void {
  const now = currentTime();

  document
    .querySelectorAll<HTMLTimeElement>('time[data-clock]')
    .forEach((el) => {
      const zone = el.dataset.clock ?? SEOUL;
      el.textContent = formatter(zone).format(now);
    });

  const seoulMinutes = minutesIn(SEOUL, now);
  const phase = fixedPhase
    ? ((root.dataset.phase as Phase | undefined) ?? 'day')
    : phaseAt(Math.floor(seoulMinutes / 60));
  if (!fixedPhase) root.dataset.phase = phase;
  document.querySelectorAll<HTMLElement>('[data-phase-label]').forEach((el) => {
    el.textContent = fixedPhase
      ? `${PHASE_LABEL[phase]} (preview, not the real time)`
      : PHASE_LABEL[phase];
  });

  const germanyMinutes = minutesIn(GERMANY, now);
  document.querySelectorAll<HTMLElement>('[data-now-marker]').forEach((el) => {
    const minutes =
      el.dataset.nowMarker === GERMANY ? germanyMinutes : seoulMinutes;
    el.style.setProperty('--at', String(minutes / 1440));
    el.hidden = false;
  });

  const diff = ((seoulMinutes - germanyMinutes + 1440) % 1440) / 60;
  document.querySelectorAll<HTMLElement>('[data-offset]').forEach((el) => {
    el.textContent = `Seoul is ${diff} hours ahead of Germany.`;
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
